import { Callbacks, Room } from "@colyseus/sdk";
import { Cameras, GameObjects, Scene, Scenes, Textures } from "phaser";
import type { MyRoomState } from "../../schemas/MyRoomState";
import { StateCode, type PlayerState } from "../../schemas/PlayerState";
import type { ClientPrediction } from "../ClientPrediction/ClientPrediction";
import type { PlayerMap } from "../gamedata/PlayerMap";
import { ItemCode, ItemLogicRegistery } from "../items/ItemLogicRegistery";

export type OverheadItemIconKind = "medkit" | "armor";

export interface OverheadItemConfig {
  /** Kiểu icon vector vẽ trên thanh (không phụ thuộc emoji hệ thống). */
  icon: OverheadItemIconKind;
  /** Màu icon + dấu ✓ khi hoàn tất. */
  accentColor: string;
  /** Màu đầu / cuối gradient của thanh tiến trình. */
  fillStart: string;
  fillEnd: string;
  /** Thời gian mặc định (giây) nếu không lấy được từ ItemLogicRegistery / stateTimer. */
  fallbackDurationSec: number;
}

export interface ItemUseProgressBarOptions {
  /** Room Colyseus để tự lắng nghe state & thông báo lỗi từ backend. */
  room?: Room<MyRoomState> | null;
  /** Bản đồ thực thể player để bám chính xác tọa độ đầu của localPlayer. */
  playerMap: PlayerMap;
  /** Camera thế giới (zoom 3x) dùng để chiếu tọa độ nhân vật sang lớp UI nét 1x. */
  worldCamera?: Cameras.Scene2D.Camera;
  /** Layer/Container UI (ví dụ: gamelayers.getUiRoot()). */
  parent?: GameObjects.Layer | GameObjects.Container;
  /** ClientPrediction (tuỳ chọn) để thanh đếm phản hồi tức thì 0ms khi bấm J / hủy K. */
  clientPredict?: ClientPrediction;
  /** Depth trên UI layer (mặc định: 840, dưới MatchHudAlerts 850 / CombatScreenEffects 860). */
  depth?: number;
  /** Độ cao từ tâm sprite tới đỉnh đầu nhân vật trong world px (goblin: 9px). */
  headOffsetWorldY?: number;
  /** Khoảng hở (screen px) giữa đỉnh đầu nhân vật và đáy thanh đếm (mặc định: 7px). */
  headGapScreenPx?: number;
  /** Danh sách item được phép hiện thanh đếm (mặc định: chỉ Hộp y tế & Giáp, bỏ qua vũ khí). */
  allowedItems?: Partial<Record<number, OverheadItemConfig>>;
}

type BarMode = "idle" | "casting" | "completed" | "cancelled";

const DEFAULT_ALLOWED_ITEMS: Readonly<Record<number, OverheadItemConfig>> = {
  [ItemCode.medkit]: {
    icon: "medkit",
    accentColor: "#7ee8a2",
    fillStart: "#359e5a",
    fillEnd: "#7ee8a2",
    fallbackDurationSec: 3.0,
  },
  [ItemCode.armor]: {
    icon: "armor",
    accentColor: "#8cd0fa",
    fillStart: "#357ab8",
    fillEnd: "#8cd0fa",
    fallbackDurationSec: 1.0,
  },
};

const LOGICAL_WIDTH = 96;
const LOGICAL_HEIGHT = 30;
const CANVAS_SCALE = 2; // Render 2x + FilterMode.LINEAR để nét mượt dù game bật pixelArt: true
const BAR_WIDTH = 76;
const BAR_HEIGHT = 5;
const BAR_X = (LOGICAL_WIDTH - BAR_WIDTH) / 2;
const BAR_Y = 20;

const COMPLETE_HOLD_SEC = 0.22;
const CANCEL_HOLD_SEC = 0.3;
const FADE_OUT_SEC = 0.15;
const REJECT_GRACE_SEC = 0.24;

let itemUseBarTextureSeq = 0;

/**
 * Thanh đếm thời gian sử dụng item nhỏ gọn bám ngay trên đầu nhân vật local.
 * - Chỉ kích hoạt cho các vật phẩm tiêu thụ / trang bị (Hộp y tế 3.0s, Giáp 1.0s),
 *   bỏ qua toàn bộ vũ khí (Kiếm, Rìu, Búa).
 * - Render mượt độ phân giải 2x trên lớp UI (1x scale) và tự chiếu theo `worldCamera`,
 *   không bị vỡ pixel, tự hủy gọn khi người chơi Dash (K) hoặc chết.
 * - Tự quản lý listener Colyseus trong chính file này, không cần chỉnh backend.
 */
export class ItemUseProgressBar {
  public readonly image: GameObjects.Image;

  private readonly scene: Scene;
  private readonly playerMap: PlayerMap;
  private readonly worldCamera: Cameras.Scene2D.Camera;
  private readonly clientPredict?: ClientPrediction;
  private readonly headOffsetWorldY: number;
  private readonly headGapScreenPx: number;
  private readonly allowedItems: Record<number, OverheadItemConfig>;

  private readonly textureKey: string;
  private readonly canvasTexture: Textures.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;

  private room: Room<MyRoomState> | null = null;
  private readonly roomUnsubs: Array<() => void> = [];
  private localPlayerUnsubs: Array<() => void> = [];
  private trackedLocalId: string | null = null;
  private serverLocalPlayer: PlayerState | null = null;

  private mode: BarMode = "idle";
  private activeItemCode: number = ItemCode.none;
  private activeConfig: OverheadItemConfig | null = null;
  private durationSec = 1;
  private elapsedSec = 0;
  private statusTimerSec = 0;
  private fadeAlpha = 0;
  private lastDrawSignature = "";
  private isDestroyed = false;

  constructor(scene: Scene, options: ItemUseProgressBarOptions) {
    this.scene = scene;
    this.playerMap = options.playerMap;
    this.worldCamera = options.worldCamera ?? scene.cameras.main;
    this.clientPredict = options.clientPredict;
    this.headOffsetWorldY = options.headOffsetWorldY ?? 9;
    this.headGapScreenPx = options.headGapScreenPx ?? 3;

    this.allowedItems = { ...DEFAULT_ALLOWED_ITEMS };
    if (options.allowedItems) {
      for (const [rawCode, cfg] of Object.entries(options.allowedItems)) {
        const code = Number(rawCode);
        if (cfg) {
          this.allowedItems[code] = cfg;
        } else {
          delete this.allowedItems[code];
        }
      }
    }

    this.textureKey = `__kma_item_use_bar_${++itemUseBarTextureSeq}`;
    if (scene.textures.exists(this.textureKey)) {
      scene.textures.remove(this.textureKey);
    }

    const created = scene.textures.createCanvas(
      this.textureKey,
      LOGICAL_WIDTH * CANVAS_SCALE,
      LOGICAL_HEIGHT * CANVAS_SCALE
    );
    if (!created) {
      throw new Error(`[ItemUseProgressBar] Could not allocate CanvasTexture "${this.textureKey}".`);
    }
    this.canvasTexture = created;
    this.canvasTexture.setFilter(Textures.FilterMode.LINEAR);
    this.ctx = this.canvasTexture.getContext();

    this.image = scene.add
      .image(0, 0, this.textureKey)
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(options.depth ?? 840)
      .setDisplaySize(LOGICAL_WIDTH, LOGICAL_HEIGHT)
      .setVisible(false);

    if (options.parent) {
      options.parent.add(this.image);
    }

    scene.events.on(Scenes.Events.PRE_RENDER, this.syncPosition, this);
    scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);

    if (options.room) {
      this.setRoom(options.room);
    }
  }

  public setRoom(room: Room<MyRoomState> | null): void {
    if (this.isDestroyed || this.room === room) return;

    this.unbindRoom();
    this.room = room;
    this.hideImmediate();

    if (!room) return;
    this.bindRoom(room);
  }

  /** Ẩn ngay thanh đếm (ví dụ khi trận đấu kết thúc). */
  public hideImmediate(): void {
    this.mode = "idle";
    this.activeItemCode = ItemCode.none;
    this.activeConfig = null;
    this.elapsedSec = 0;
    this.statusTimerSec = 0;
    this.fadeAlpha = 0;
    this.lastDrawSignature = "";
    if (!this.isDestroyed) {
      this.image.setVisible(false);
    }
  }

  public update(deltaMs: number): void {
    if (this.isDestroyed) return;

    const dtSec = Math.min(0.05, Math.max(0, deltaMs / 1000));
    this.reconcileUseState(dtSec);

    if (this.mode === "idle") {
      if (this.image.visible) {
        this.image.setVisible(false);
      }
      return;
    }

    this.syncPosition();
    this.redrawIfNeeded();
    this.image.setAlpha(this.fadeAlpha);
    if (!this.image.visible) {
      this.image.setVisible(true);
    }
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.unbindRoom();
    this.scene.events.off(Scenes.Events.PRE_RENDER, this.syncPosition, this);
    this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);

    this.image.destroy();
    if (this.scene.textures.exists(this.textureKey)) {
      this.scene.textures.remove(this.textureKey);
    }
  }

  private bindRoom(room: Room<MyRoomState>): void {
    // Nếu backend báo lỗi invalid item trong lúc client vừa dự đoán bấm J → hủy êm ngay
    const unsubError = room.onMessage("error", (payload: unknown) => {
      if (this.isDestroyed || this.mode !== "casting") return;
      const msg =
        payload && typeof payload === "object" && "message" in payload
          ? String((payload as { message?: unknown }).message ?? "")
          : "";
      if (this.elapsedSec <= REJECT_GRACE_SEC && (!msg || msg.toLowerCase().includes("item"))) {
        this.hideImmediate();
      }
    });
    if (typeof unsubError === "function") {
      this.roomUnsubs.push(unsubError);
    }

    try {
      const callbacks = Callbacks.get(room);
      const offAdd = callbacks.onAdd("players", (player: PlayerState, key: string | number) => {
        if (this.isDestroyed) return;
        const playerId = player.sessionId || String(key);
        if (playerId !== room.sessionId) return;
        this.bindLocalPlayer(player, playerId);
      });
      const offRemove = callbacks.onRemove("players", (player: PlayerState, key: string | number) => {
        if (this.isDestroyed) return;
        const playerId = player?.sessionId || String(key);
        if (playerId === this.trackedLocalId) {
          this.unbindLocalPlayer();
          this.hideImmediate();
        }
      });

      if (typeof offAdd === "function") this.roomUnsubs.push(offAdd);
      if (typeof offRemove === "function") this.roomUnsubs.push(offRemove);
    } catch {
      // Fallback sang đọc trực tiếp room.state.players trong update()
    }

    const existingLocal = this.lookupServerLocalPlayer();
    if (existingLocal) {
      this.bindLocalPlayer(existingLocal, existingLocal.sessionId || room.sessionId);
    }
  }

  private bindLocalPlayer(player: PlayerState, playerId: string): void {
    if (this.trackedLocalId === playerId && this.serverLocalPlayer === player) return;
    this.unbindLocalPlayer();

    this.trackedLocalId = playerId;
    this.serverLocalPlayer = player;

    if (!this.room) return;
    try {
      const callbacks = Callbacks.get(this.room);
      const offState = callbacks.listen(player, "state", (curState: number) => {
        if (this.isDestroyed) return;
        if (curState === StateCode.death) {
          this.hideImmediate();
        }
      });
      if (typeof offState === "function") {
        this.localPlayerUnsubs.push(offState);
      }
    } catch {
      // Đọc trực tiếp trong update() đã đủ làm fallback
    }
  }

  private unbindLocalPlayer(): void {
    for (const unsub of this.localPlayerUnsubs) {
      try {
        unsub();
      } catch {
        // Bỏ qua lỗi cleanup
      }
    }
    this.localPlayerUnsubs = [];
    this.trackedLocalId = null;
    this.serverLocalPlayer = null;
  }

  private unbindRoom(): void {
    this.unbindLocalPlayer();
    for (const unsub of this.roomUnsubs) {
      try {
        unsub();
      } catch {
        // Bỏ qua lỗi cleanup
      }
    }
    this.roomUnsubs.length = 0;
  }

  private lookupServerLocalPlayer(): PlayerState | null {
    if (this.serverLocalPlayer) return this.serverLocalPlayer;
    const room = this.room;
    const players = room?.state?.players as
      | {
          get?: (id: string) => PlayerState | undefined;
          forEach?: (cb: (p: PlayerState) => void) => void;
          [key: string]: unknown;
        }
      | undefined;
    if (!room || !players) return null;

    if (typeof players.get === "function") {
      const direct = players.get(room.sessionId);
      if (direct) return direct;
    }
    if (typeof players.forEach === "function") {
      let found: PlayerState | null = null;
      players.forEach((p: PlayerState) => {
        if (!found && p?.sessionId === room.sessionId) {
          found = p;
        }
      });
      if (found) return found;
    }
    const candidate = players[room.sessionId];
    return candidate && typeof candidate === "object" ? (candidate as PlayerState) : null;
  }

  private readEffectivePlayerState(): { state: number; itemcode: number; stateTimer: number } | null {
    const serverPlayer = this.lookupServerLocalPlayer();
    if (serverPlayer && serverPlayer.state === StateCode.death) {
      return {
        state: StateCode.death,
        itemcode: ItemCode.none,
        stateTimer: 0,
      };
    }

    const reconciled = this.clientPredict?.getReconciler()?.state;
    const src = reconciled ?? serverPlayer;
    if (!src) return null;

    return {
      state: src.state,
      itemcode: src.itemcode,
      stateTimer: src.stateTimer,
    };
  }

  private resolveItemDuration(itemCode: number, stateTimer: number, cfg: OverheadItemConfig): number {
    if (Number.isFinite(stateTimer) && stateTimer > 0.05) {
      return stateTimer;
    }
    const logic = ItemLogicRegistery.getItemLogic(itemCode);
    if (logic?.timeline?.end && logic.timeline.end > 0.05) {
      return logic.timeline.end;
    }
    return cfg.fallbackDurationSec;
  }

  private reconcileUseState(dtSec: number): void {
    const effective = this.readEffectivePlayerState();
    const localEntity = this.playerMap.localPlayer;

    if (!effective || !localEntity || !localEntity.active) {
      if (this.mode !== "idle") {
        this.hideImmediate();
      }
      return;
    }

    if (effective.state === StateCode.death) {
      this.hideImmediate();
      return;
    }

    const allowedCfg =
      effective.state === StateCode.useItem ? this.allowedItems[effective.itemcode] ?? null : null;

    if (allowedCfg) {
      if (this.mode !== "casting" || this.activeItemCode !== effective.itemcode) {
        this.mode = "casting";
        this.activeItemCode = effective.itemcode;
        this.activeConfig = allowedCfg;
        this.durationSec = this.resolveItemDuration(effective.itemcode, effective.stateTimer, allowedCfg);
        this.elapsedSec = 0;
        this.statusTimerSec = 0;
        this.fadeAlpha = 1;
        this.lastDrawSignature = "";
      } else {
        this.elapsedSec = Math.min(this.durationSec, this.elapsedSec + dtSec);
        this.fadeAlpha = 1;
      }
      return;
    }

    // Không còn trong StateCode.useItem của item hợp lệ
    if (this.mode === "casting") {
      const progress = this.durationSec > 0 ? this.elapsedSec / this.durationSec : 1;
      const reachedCompletionWindow =
        this.elapsedSec >= Math.min(this.durationSec * 0.78, Math.max(0, this.durationSec - 0.32));

      if (effective.state === StateCode.dash && progress < 0.96) {
        this.mode = "cancelled";
        this.statusTimerSec = CANCEL_HOLD_SEC + FADE_OUT_SEC;
        this.fadeAlpha = 1;
        this.lastDrawSignature = "";
      } else if (reachedCompletionWindow) {
        this.mode = "completed";
        this.elapsedSec = this.durationSec;
        this.statusTimerSec = COMPLETE_HOLD_SEC + FADE_OUT_SEC;
        this.fadeAlpha = 1;
        this.lastDrawSignature = "";
      } else if (this.elapsedSec <= REJECT_GRACE_SEC) {
        // Dự đoán bấm J nhưng server từ chối (hết độ bền / thiếu stamina / ô rỗng) -> tắt gọn
        this.hideImmediate();
      } else {
        this.mode = "cancelled";
        this.statusTimerSec = CANCEL_HOLD_SEC + FADE_OUT_SEC;
        this.fadeAlpha = 1;
        this.lastDrawSignature = "";
      }
      return;
    }

    if (this.mode === "completed" || this.mode === "cancelled") {
      this.statusTimerSec -= dtSec;
      if (this.statusTimerSec <= 0) {
        this.hideImmediate();
        return;
      }
      this.fadeAlpha = this.statusTimerSec < FADE_OUT_SEC ? this.statusTimerSec / FADE_OUT_SEC : 1;
    }
  }

  private syncPosition(): void {
    if (this.isDestroyed || this.mode === "idle") return;
    const localPlayer = this.playerMap.localPlayer;
    if (!localPlayer || !localPlayer.active) return;

    const cam = this.worldCamera;
    const halfW = cam.width * cam.originX;
    const halfH = cam.height * cam.originY;

    const screenX = (localPlayer.x - cam.scrollX - halfW) * cam.zoomX + halfW + cam.x;
    const headScreenY =
      (localPlayer.y - this.headOffsetWorldY - cam.scrollY - halfH) * cam.zoomY + halfH + cam.y;

    const marginX = LOGICAL_WIDTH * 0.5 + 4;
    const clampedX = Math.max(marginX, Math.min(Math.max(marginX, this.scene.scale.width - marginX), screenX));
    const targetY = Math.max(LOGICAL_HEIGHT + 4, headScreenY - this.headGapScreenPx);

    this.image.setPosition(Math.round(clampedX * 2) / 2, Math.round(targetY * 2) / 2);
  }

  private redrawIfNeeded(): void {
    const cfg = this.activeConfig;
    if (!cfg) return;

    const progress =
      this.mode === "completed"
        ? 1
        : this.durationSec > 0
          ? Math.max(0, Math.min(1, this.elapsedSec / this.durationSec))
          : 0;
    const remainLabel = `${Math.max(0, this.durationSec - this.elapsedSec).toFixed(1)}s`;
    const quantizedPx = Math.round(progress * BAR_WIDTH * 2);
    const sig = `${this.mode}|${this.activeItemCode}|${quantizedPx}|${this.mode === "casting" ? remainLabel : ""}`;

    if (sig === this.lastDrawSignature) return;
    this.lastDrawSignature = sig;

    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_WIDTH * CANVAS_SCALE, LOGICAL_HEIGHT * CANVAS_SCALE);
    ctx.scale(CANVAS_SCALE, CANVAS_SCALE);

    // 1. Dòng thông tin siêu gọn phía trên thanh tiến trình (icon vector + giây đếm ngược)
    this.drawOverheadLabel(ctx, cfg, remainLabel);

    // 2. Thanh progress mảnh bo tròn mềm (76x5px) có viền tóc và bóng nhẹ
    this.drawProgressTrack(ctx, cfg, progress);

    ctx.restore();
    this.canvasTexture.refresh();
  }

  private drawOverheadLabel(
    ctx: CanvasRenderingContext2D,
    cfg: OverheadItemConfig,
    remainLabel: string
  ): void {
    const centerX = LOGICAL_WIDTH * 0.5;
    const labelCenterY = 10.5;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.92)";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;

    if (this.mode === "completed") {
      // Dấu ✓ gọn ở chính giữa
      ctx.strokeStyle = cfg.accentColor;
      ctx.lineWidth = 1.9;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(centerX - 4, labelCenterY + 0.3);
      ctx.lineTo(centerX - 1.1, labelCenterY + 3.1);
      ctx.lineTo(centerX + 4.3, labelCenterY - 2.9);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const text = this.mode === "cancelled" ? "Hủy" : remainLabel;
    ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const iconW = 8;
    const gap = 3.5;
    const textW = ctx.measureText(text).width;
    const totalW = iconW + gap + textW;
    const startX = centerX - totalW * 0.5;
    const iconCenterX = startX + iconW * 0.5;

    if (this.mode === "cancelled") {
      this.drawCancelCross(ctx, iconCenterX, labelCenterY);
      ctx.fillStyle = "#fecdd3";
    } else {
      if (cfg.icon === "medkit") {
        this.drawMedkitCross(ctx, iconCenterX, labelCenterY, cfg.accentColor);
      } else {
        this.drawArmorShield(ctx, iconCenterX, labelCenterY, cfg.accentColor);
      }
      ctx.fillStyle = "#f8fafc";
    }

    ctx.fillText(text, startX + iconW + gap, labelCenterY + 0.5);
    ctx.restore();
  }

  private drawMedkitCross(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string): void {
    ctx.fillStyle = color;
    const armLen = 6.6;
    const armThick = 2.1;
    ctx.fillRect(cx - armLen * 0.5, cy - armThick * 0.5, armLen, armThick);
    ctx.fillRect(cx - armThick * 0.5, cy - armLen * 0.5, armThick, armLen);
  }

  private drawArmorShield(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 3.8);
    ctx.lineTo(cx + 3.4, cy - 2.3);
    ctx.lineTo(cx + 2.9, cy + 1.1);
    ctx.lineTo(cx, cy + 3.8);
    ctx.lineTo(cx - 2.9, cy + 1.1);
    ctx.lineTo(cx - 3.4, cy - 2.3);
    ctx.closePath();
    ctx.fill();
  }

  private drawCancelCross(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    ctx.strokeStyle = "#fca5a5";
    ctx.lineWidth = 1.75;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 2.6, cy - 2.6);
    ctx.lineTo(cx + 2.6, cy + 2.6);
    ctx.moveTo(cx + 2.6, cy - 2.6);
    ctx.lineTo(cx - 2.6, cy + 2.6);
    ctx.stroke();
  }

  private drawProgressTrack(
    ctx: CanvasRenderingContext2D,
    cfg: OverheadItemConfig,
    progress: number
  ): void {
    const r = BAR_HEIGHT * 0.5;

    // Nền tối bo tròn + bóng nhẹ tách khỏi cỏ/đất
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
    this.traceRoundedRect(ctx, BAR_X, BAR_Y, BAR_WIDTH, BAR_HEIGHT, r);
    ctx.fillStyle = "rgba(11, 15, 22, 0.84)";
    ctx.fill();
    ctx.restore();

    // Thanh fill mượt nằm gọn bên trong viền
    const inset = 0.75;
    const innerW = BAR_WIDTH - inset * 2;
    const innerH = BAR_HEIGHT - inset * 2;
    const fillW = innerW * progress;
    if (fillW > 0.35) {
      ctx.save();
      this.traceRoundedRect(ctx, BAR_X + inset, BAR_Y + inset, innerW, innerH, innerH * 0.5);
      ctx.clip();

      if (this.mode === "cancelled") {
        ctx.fillStyle = "#c94a57";
      } else {
        const grad = ctx.createLinearGradient(BAR_X + inset, 0, BAR_X + inset + innerW, 0);
        grad.addColorStop(0, cfg.fillStart);
        grad.addColorStop(1, cfg.fillEnd);
        ctx.fillStyle = grad;
      }
      ctx.fillRect(BAR_X + inset, BAR_Y + inset, fillW, innerH);
      ctx.restore();
    }

    // Viền hairline nhẹ sắc nét
    ctx.save();
    this.traceRoundedRect(ctx, BAR_X + 0.25, BAR_Y + 0.25, BAR_WIDTH - 0.5, BAR_HEIGHT - 0.5, r);
    ctx.strokeStyle =
      this.mode === "cancelled" ? "rgba(252, 165, 165, 0.4)" : "rgba(255, 255, 255, 0.24)";
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.restore();
  }

  private traceRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number
  ): void {
    const r = Math.min(radius, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
}
