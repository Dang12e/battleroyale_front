import { Callbacks, Room } from "@colyseus/sdk";
import { GameObjects, Scale, Scene, Scenes, Structs, Time, Tweens } from "phaser";
import type { MyRoomState } from "../../schemas/MyRoomState";
import {
  DefaultPlayerStats,
  StaminaSettings,
  StateCode,
  StatsEnum,
  type PlayerState,
} from "../../schemas/PlayerState";
import { ItemCode } from "../items/ItemLogicRegistery";

export interface MatchHudAlertsOptions {
  /** Room Colyseus để lắng nghe message backend & trạng thái hp/stamina của local player. */
  room?: Room<MyRoomState> | null;
  /** Layer/Container UI (ví dụ: gamelayers.getUiRoot()). */
  parent?: GameObjects.Layer | GameObjects.Container;
  /** Depth hiển thị (mặc định: 850, trên HUD và dưới EliminationEffect 900 / LoadingOverlay 1000). */
  depth?: number;
  /** Ngưỡng % máu kích hoạt cảnh báo & hiệu ứng nhịp tim (mặc định: 0.30 = 30%). */
  lowHealthRatio?: number;
  /** Ngưỡng % stamina kích hoạt cảnh báo Low Stamina (mặc định: 0.20 = 20%). */
  lowStaminaRatio?: number;
  /** Thời gian hiển thị mỗi popup (ms, mặc định: 2600ms). */
  toastDurationMs?: number;
}

type ToastKind = "pickup" | "drop" | "broken" | "low_stamina" | "low_health";

interface BoxToastTheme {
  textOnly: false;
  bgColor: number;
  bgAlpha: number;
  borderColor: number;
  accentColor: number;
  textColor: string;
  badgeText: string;
  badgeBgColor: number;
}

interface TextOnlyToastTheme {
  textOnly: true;
  textColor: string;
  strokeColor: string;
}

type ToastTheme = BoxToastTheme | TextOnlyToastTheme;

interface ActiveToast {
  container: GameObjects.Container;
  height: number;
  enterTween?: Tweens.Tween;
  moveTween?: Tweens.Tween;
  exitTween?: Tweens.Tween;
  hideTimer?: Time.TimerEvent;
}

interface SlotItemSnapshot {
  itemId: string;
  code: number;
  durability: number;
}

interface InventoryChangePayload {
  index?: number;
  item?: {
    itemId?: string;
    code?: number;
    durability?: number;
  } | null;
}

interface CustomItemMessagePayload {
  name?: string;
  code?: number;
}

interface CustomLowStatPayload {
  hp?: number;
  maxHp?: number;
  percent?: number;
  stamina?: number;
}

const MAX_VISIBLE_TOASTS = 3;
const DEFAULT_TOAST_DURATION_MS = 2600;
const TOAST_TOP_Y = 16;
const TOAST_GAP = 6;
const BOX_HEIGHT = 28;
const BOX_MIN_WIDTH = 216;
const TEXT_ONLY_HEIGHT = 18;
const FADE_IN_MS = 180;
const FADE_OUT_MS = 220;

const ITEM_DISPLAY_NAMES: Record<number, string> = {
  [ItemCode.sword]: "Kiếm",
  [ItemCode.armor]: "Giáp",
  [ItemCode.medkit]: "Hộp y tế",
  [ItemCode.hammer]: "Búa",
  [ItemCode.axe]: "Rìu",
};

const TOAST_THEMES: Record<ToastKind, ToastTheme> = {
  pickup: {
    textOnly: false,
    bgColor: 0x0d1e1a,
    bgAlpha: 0.9,
    borderColor: 0x34d399,
    accentColor: 0x10b981,
    textColor: "#d1fae5",
    badgeText: "NHẶT",
    badgeBgColor: 0x065f46,
  },
  drop: {
    textOnly: false,
    bgColor: 0x141b24,
    bgAlpha: 0.88,
    borderColor: 0x94a3b8,
    accentColor: 0x64748b,
    textColor: "#e2e8f0",
    badgeText: "THẢ",
    badgeBgColor: 0x334155,
  },
  broken: {
    textOnly: false,
    bgColor: 0x26190c,
    bgAlpha: 0.92,
    borderColor: 0xf59e0b,
    accentColor: 0xd97706,
    textColor: "#fef3c7",
    badgeText: "HỎNG",
    badgeBgColor: 0x92400e,
  },
  low_stamina: {
    textOnly: true,
    textColor: "#5cd1ff",
    strokeColor: "#04121e",
  },
  low_health: {
    textOnly: true,
    textColor: "#ff5c6c",
    strokeColor: "#1c0408",
  },
};

const HEARTBEAT_BANDS: ReadonlyArray<{ thickness: number; alpha: number; color: number }> = [
  { thickness: 46, alpha: 0.14, color: 0x781420 },
  { thickness: 26, alpha: 0.24, color: 0xb02434 },
  { thickness: 11, alpha: 0.36, color: 0xc83040 },
  { thickness: 3, alpha: 0.86, color: 0xd63a48 },
];

/**
 * Hệ thống thông báo HUD & hiệu ứng máu thấp nhịp tim (Lub-Dub) trong trận:
 * - Gói gọn toàn bộ listener `room.onMessage` và `Callbacks.get(room)` trong 1 file duy nhất,
 *   không cần chỉnh backend:
 *   + `inventory:change`, `pickup_command_queued`, `drop_command_queued`, `unequip`
 *     → tự phân biệt **Nhặt được: X**, **Đã thả: X**, **X đã hết độ bền!**
 *   + `Callbacks.get(room)` nghe `hp`, `modifiers`, `stamina`, `state` của local player
 *     → hiện chữ nhỏ nền trong suốt (**Low Stamina** màu xanh dương, **Low Health** màu đỏ)
 *     và bật hiệu ứng viền đỏ đập theo nhịp tim sinh học (LUB-DUB) tăng tốc khi HP càng thấp.
 *   + Sẵn sàng bắt thêm các message tuỳ chọn nếu backend sau này gửi riêng
 *     (`item:pickup`, `item:drop`, `item:broken`, `low_health`, `low_stamina`, `low_mana`).
 */
export class MatchHudAlerts {
  public readonly container: GameObjects.Container;

  private readonly scene: Scene;
  private readonly lowHealthRatio: number;
  private readonly lowStaminaRatio: number;
  private readonly toastDurationMs: number;

  private readonly heartbeatBorder: GameObjects.Graphics;
  private readonly heartIcon: GameObjects.Text;
  private readonly toastRoot: GameObjects.Container;

  private room: Room<MyRoomState> | null = null;
  private readonly roomUnsubs: Array<() => void> = [];
  private localPlayerUnsubs: Array<() => void> = [];
  private trackedLocalId: string | null = null;

  private readonly slotSnapshots: Array<SlotItemSnapshot | null> = [null, null, null, null, null];
  private readonly activeToasts: ActiveToast[] = [];

  private pendingDropTs = 0;
  private pendingPickupTs = 0;
  private recentUnequipTs = 0;

  private currentHp = 100;
  private currentMaxHp = 100;
  private currentStamina: number = StaminaSettings.max;
  private isLocalDead = false;

  private isLowHealth = false;
  private isLowStamina = false;
  private lastLowHealthToastAt = 0;
  private lastLowStaminaToastAt = 0;

  private beatPhase = 0;
  private isDestroyed = false;

  constructor(scene: Scene, options: MatchHudAlertsOptions = {}) {
    this.scene = scene;
    this.lowHealthRatio = options.lowHealthRatio ?? 0.3;
    this.lowStaminaRatio = options.lowStaminaRatio ?? 0.2;
    this.toastDurationMs = Math.max(FADE_IN_MS + FADE_OUT_MS, options.toastDurationMs ?? DEFAULT_TOAST_DURATION_MS);

    const { width, height } = scene.scale;

    this.container = scene.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(options.depth ?? 850);

    // Viền đỏ đập nhịp tim (không setInteractive để không chặn click/kéo thả đồ)
    this.heartbeatBorder = scene.add
      .graphics()
      .setScrollFactor(0)
      .setAlpha(0)
      .setVisible(false);

    // Icon trái tim nhỏ đập theo nhịp bên cạnh thanh HP (StatusBarsUI nằm tại x=16, y=16, width=220)
    this.heartIcon = scene.add
      .text(246, 25, "♥", {
        fontFamily: "monospace",
        fontSize: "14px",
        fontStyle: "bold",
        color: "#ff6b78",
        stroke: "#26060a",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setVisible(false);

    // Nhóm popup xếp chồng ở giữa-trên màn hình
    this.toastRoot = scene.add.container(width / 2, TOAST_TOP_Y).setScrollFactor(0);

    this.container.add([this.heartbeatBorder, this.heartIcon, this.toastRoot]);

    if (options.parent) {
      options.parent.add(this.container);
    } else {
      scene.add.existing(this.container);
    }

    this.redrawHeartbeatBorder(width, height);

    scene.scale.on(Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);

    if (options.room) {
      this.setRoom(options.room);
    }
  }

  public setRoom(room: Room<MyRoomState> | null): void {
    if (this.isDestroyed || this.room === room) return;

    this.unbindRoom();
    this.room = room;
    this.resetTracking();

    if (!room) return;
    this.bindRoom(room);
  }

  /** Gọi mỗi frame trong `BattleRoyale.update(_time, delta)` để chạy nhịp tim mượt. */
  public update(deltaMs: number): void {
    if (this.isDestroyed) return;

    if (!this.isLowHealth || this.isLocalDead) {
      if (this.heartbeatBorder.visible) {
        this.heartbeatBorder.setVisible(false).setAlpha(0);
      }
      if (this.heartIcon.visible) {
        this.heartIcon.setVisible(false);
      }
      return;
    }

    const dt = Math.min(0.05, Math.max(0, deltaMs / 1000));
    const ratio = this.currentMaxHp > 0 ? this.currentHp / this.currentMaxHp : 0;
    const severity = Math.min(1, Math.max(0, (this.lowHealthRatio - ratio) / Math.max(0.05, this.lowHealthRatio - 0.05)));

    // Máu từ 30% -> 5%: nhịp tim tăng từ 76 BPM -> 132 BPM
    const bpm = 76 + severity * 56;
    this.beatPhase = (this.beatPhase + dt * (bpm / 60)) % 1;

    const pulse = heartbeatEnvelope(this.beatPhase);
    const baseAlpha = 0.2 + severity * 0.22;
    const peakAdd = 0.45 + severity * 0.3;

    this.heartbeatBorder
      .setVisible(true)
      .setAlpha(Math.min(0.95, baseAlpha + pulse * peakAdd));

    const heartScale = 1 + pulse * (0.28 + severity * 0.16);
    this.heartIcon
      .setVisible(true)
      .setScale(heartScale)
      .setAlpha(0.65 + pulse * 0.35);
  }

  public showPickup(itemName: string): void {
    const label = itemName.trim() || "Vật phẩm";
    this.showToast("pickup", `Nhặt được: ${label}`);
  }

  public showDrop(itemName: string): void {
    const label = itemName.trim() || "Vật phẩm";
    this.showToast("drop", `Đã thả: ${label}`);
  }

  public showBroken(itemName: string): void {
    const label = itemName.trim() || "Vật phẩm";
    this.showToast("broken", `${label} đã hết độ bền!`);
  }

  public showLowStamina(): void {
    this.showToast("low_stamina", "Low Stamina");
  }

  public showLowHealth(percent?: number): void {
    const pct = percent !== undefined ? Math.max(1, Math.round(percent)) : Math.max(1, Math.round((this.currentHp / Math.max(1, this.currentMaxHp)) * 100));
    this.showToast("low_health", `Low Health (${pct}%)`);
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.unbindRoom();
    this.clearToasts();
    this.scene.scale.off(Scale.Events.RESIZE, this.handleResize, this);
    this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);
    this.container.destroy(true);
  }

  // ---------------------------------------------------------------------------
  // Lắng nghe Backend Messages & Colyseus Schema Callbacks (không sửa backend)
  // ---------------------------------------------------------------------------

  private bindRoom(room: Room<MyRoomState>): void {
    const cb = Callbacks.get(room);

    // 1. Theo dõi tín hiệu hàng đợi lệnh từ backend MyRoomMessages.ts & Gear.ts
    this.roomUnsubs.push(
      room.onMessage("pickup_command_queued", () => {
        if (this.isDestroyed || this.room !== room) return;
        this.pendingPickupTs = Date.now();
      })
    );

    this.roomUnsubs.push(
      room.onMessage("drop_command_queued", () => {
        if (this.isDestroyed || this.room !== room) return;
        this.pendingDropTs = Date.now();
      })
    );

    this.roomUnsubs.push(
      room.onMessage("unequip", () => {
        if (this.isDestroyed || this.room !== room) return;
        this.recentUnequipTs = Date.now();
      })
    );

    // 2. Xử lý trực tiếp backend Player.ts -> client.send("inventory:change", { index, item })
    this.roomUnsubs.push(
      room.onMessage<InventoryChangePayload>("inventory:change", (payload) => {
        if (this.isDestroyed || this.room !== room || !payload) return;
        this.handleInventoryChange(payload);
      })
    );

    // 3. Hỗ trợ sẵn các message riêng nếu sau này backend gửi thẳng
    this.roomUnsubs.push(
      room.onMessage<CustomItemMessagePayload>("item:pickup", (payload) => {
        if (this.isDestroyed || this.room !== room) return;
        this.showPickup(resolveItemName(payload?.code, payload?.name));
      })
    );

    this.roomUnsubs.push(
      room.onMessage<CustomItemMessagePayload>("item:drop", (payload) => {
        if (this.isDestroyed || this.room !== room) return;
        this.showDrop(resolveItemName(payload?.code, payload?.name));
      })
    );

    this.roomUnsubs.push(
      room.onMessage<CustomItemMessagePayload>("item:broken", (payload) => {
        if (this.isDestroyed || this.room !== room) return;
        this.showBroken(resolveItemName(payload?.code, payload?.name));
      })
    );

    const handleLowHealthMsg = (payload?: CustomLowStatPayload) => {
      if (this.isDestroyed || this.room !== room || this.isLocalDead) return;
      const pct =
        payload?.percent ??
        (payload?.hp !== undefined && payload?.maxHp
          ? (payload.hp / payload.maxHp) * 100
          : undefined);
      this.isLowHealth = true;
      this.showLowHealth(pct);
    };
    this.roomUnsubs.push(room.onMessage<CustomLowStatPayload>("low_health", handleLowHealthMsg));
    this.roomUnsubs.push(room.onMessage<CustomLowStatPayload>("player:low_health", handleLowHealthMsg));

    const handleLowStaminaMsg = () => {
      if (this.isDestroyed || this.room !== room || this.isLocalDead) return;
      this.showLowStamina();
    };
    this.roomUnsubs.push(room.onMessage("low_stamina", handleLowStaminaMsg));
    this.roomUnsubs.push(room.onMessage("low_mana", handleLowStaminaMsg));
    this.roomUnsubs.push(room.onMessage("player:low_mana", handleLowStaminaMsg));

    // 4. Lắng nghe trạng thái HP / Stamina / Death của local player từ schema
    this.roomUnsubs.push(
      cb.onAdd(
        "players",
        (player) => {
          if (this.isDestroyed || this.room !== room || !player) return;
          if (player.sessionId === room.sessionId) {
            this.trackLocalPlayer(cb, room, player);
          }
        },
        false
      )
    );

    this.roomUnsubs.push(
      cb.onRemove("players", (player) => {
        if (this.isDestroyed || this.room !== room || !player) return;
        if (player.sessionId === room.sessionId) {
          this.untrackLocalPlayer();
        }
      })
    );

    const onStateChange = (state: MyRoomState) => {
      if (this.isDestroyed || this.room !== room || !state?.players) return;
      if (this.trackedLocalId) return;
      for (const player of state.players) {
        if (player && player.sessionId === room.sessionId) {
          this.trackLocalPlayer(cb, room, player);
          break;
        }
      }
    };
    room.onStateChange(onStateChange);
    this.roomUnsubs.push(() => room.onStateChange.remove(onStateChange));

    if (room.state?.players) {
      for (const player of room.state.players) {
        if (player && player.sessionId === room.sessionId) {
          this.trackLocalPlayer(cb, room, player);
          break;
        }
      }
    }
  }

  private handleInventoryChange(payload: InventoryChangePayload): void {
    const slot = payload.index;
    if (slot === undefined || slot < 0 || slot >= this.slotSnapshots.length) return;

    const prev = this.slotSnapshots[slot];
    const raw = payload.item;
    const isNextValid =
      Boolean(raw) &&
      typeof raw?.code === "number" &&
      raw.code !== ItemCode.none &&
      Boolean(raw.itemId) &&
      raw.itemId !== "none";

    const next: SlotItemSnapshot | null = isNextValid
      ? {
          itemId: raw!.itemId!,
          code: raw!.code!,
          durability: raw!.durability ?? 0,
        }
      : null;

    this.slotSnapshots[slot] = next;
    const now = Date.now();

    // A. Nhặt vật phẩm mới vào ô (hoặc đổi sang itemId mới)
    if (next && (!prev || prev.itemId !== next.itemId)) {
      this.showPickup(resolveItemName(next.code));
      return;
    }

    // B. Vũ khí / Medkit cùng itemId tụt độ bền về 0
    if (next && prev && next.itemId === prev.itemId && prev.durability > 0 && next.durability <= 0) {
      this.showBroken(resolveItemName(next.code));
      return;
    }

    // C. Ô từng có đồ nay chuyển về rỗng -> phân biệt giáp vỡ (onBroken) vs thả đồ (drop / swap)
    if (!next && prev) {
      const recentCommand = now - Math.max(this.pendingDropTs, this.pendingPickupTs) < 800;
      const armorBroke =
        prev.code === ItemCode.armor &&
        !recentCommand &&
        (now - this.recentUnequipTs < 600 || prev.durability <= 1);

      if (armorBroke) {
        this.showBroken(resolveItemName(prev.code));
      } else {
        this.showDrop(resolveItemName(prev.code));
      }
    }
  }

  private trackLocalPlayer(
    cb: ReturnType<typeof Callbacks.get<MyRoomState>>,
    room: Room<MyRoomState>,
    player: PlayerState
  ): void {
    if (this.trackedLocalId === player.sessionId) return;
    this.untrackLocalPlayer();
    this.trackedLocalId = player.sessionId;

    const computeMaxHp = (): number => {
      const bonus = player.modifiers?.[StatsEnum.maxHp] ?? 0;
      return Math.max(1, DefaultPlayerStats.stats[StatsEnum.maxHp] + bonus);
    };

    const syncHealth = (hp: number, allowToast: boolean): void => {
      this.currentHp = hp;
      this.currentMaxHp = computeMaxHp();
      const ratio = this.currentHp / this.currentMaxHp;
      const lowNow = !this.isLocalDead && this.currentHp > 0 && ratio <= this.lowHealthRatio;

      if (lowNow) {
        const now = Date.now();
        const justEnteredLow = !this.isLowHealth;
        if (allowToast && (justEnteredLow || now - this.lastLowHealthToastAt >= 5000)) {
          this.lastLowHealthToastAt = now;
          this.showLowHealth(ratio * 100);
        }
      }
      this.isLowHealth = lowNow;
    };

    const syncStamina = (stamina: number, allowToast: boolean): void => {
      this.currentStamina = stamina;
      const ratio = this.currentStamina / StaminaSettings.max;
      const lowNow = !this.isLocalDead && ratio <= this.lowStaminaRatio;

      if (lowNow) {
        const now = Date.now();
        if (allowToast && !this.isLowStamina && now - this.lastLowStaminaToastAt >= 2500) {
          this.lastLowStaminaToastAt = now;
          this.showLowStamina();
        }
        this.isLowStamina = true;
      } else if (ratio > this.lowStaminaRatio + 0.05) {
        this.isLowStamina = false;
      }
    };

    this.isLocalDead = player.state === StateCode.death;
    syncHealth(player.hp, false);
    syncStamina(player.stamina, false);

    this.localPlayerUnsubs.push(
      cb.listen(
        player,
        "hp",
        (cur, prev) => {
          if (this.isDestroyed || this.room !== room) return;
          const tookDamage = prev === undefined || cur < prev;
          syncHealth(cur, tookDamage);
        },
        false
      )
    );

    this.localPlayerUnsubs.push(
      cb.listen(
        player,
        "modifiers",
        () => {
          if (this.isDestroyed || this.room !== room) return;
          syncHealth(player.hp, false);
        },
        false
      )
    );

    this.localPlayerUnsubs.push(
      cb.listen(
        player,
        "stamina",
        (cur, prev) => {
          if (this.isDestroyed || this.room !== room) return;
          const spentStamina = prev === undefined || cur < prev;
          syncStamina(cur, spentStamina);
        },
        false
      )
    );

    this.localPlayerUnsubs.push(
      cb.listen(
        player,
        "state",
        (cur) => {
          if (this.isDestroyed || this.room !== room) return;
          this.isLocalDead = cur === StateCode.death;
          if (this.isLocalDead) {
            this.isLowHealth = false;
            this.heartbeatBorder.setVisible(false).setAlpha(0);
            this.heartIcon.setVisible(false);
          }
        },
        false
      )
    );
  }

  private untrackLocalPlayer(): void {
    while (this.localPlayerUnsubs.length > 0) {
      this.localPlayerUnsubs.pop()?.();
    }
    this.trackedLocalId = null;
  }

  private unbindRoom(): void {
    this.untrackLocalPlayer();
    while (this.roomUnsubs.length > 0) {
      this.roomUnsubs.pop()?.();
    }
  }

  private resetTracking(): void {
    for (let i = 0; i < this.slotSnapshots.length; i++) {
      this.slotSnapshots[i] = null;
    }
    this.pendingDropTs = 0;
    this.pendingPickupTs = 0;
    this.recentUnequipTs = 0;
    this.currentHp = 100;
    this.currentMaxHp = 100;
    this.currentStamina = StaminaSettings.max;
    this.isLocalDead = false;
    this.isLowHealth = false;
    this.isLowStamina = false;
    this.beatPhase = 0;
    this.heartbeatBorder.setVisible(false).setAlpha(0);
    this.heartIcon.setVisible(false);
  }

  // ---------------------------------------------------------------------------
  // Dựng Toast Pop-up & Vẽ Viền Đỏ Nhịp Tim
  // ---------------------------------------------------------------------------

  private showToast(kind: ToastKind, message: string): void {
    if (this.isDestroyed) return;

    while (this.activeToasts.length >= MAX_VISIBLE_TOASTS) {
      const oldest = this.activeToasts.shift();
      if (oldest) this.destroyToast(oldest);
    }

    const theme = TOAST_THEMES[kind];
    const toastContainer = this.scene.add.container(0, 0).setScrollFactor(0).setAlpha(0);
    let toastHeight: number;

    if (theme.textOnly) {
      // Stamina (xanh) / Health (đỏ): chữ nhỏ gọn, nền trong suốt hoàn toàn
      toastHeight = TEXT_ONLY_HEIGHT;
      const label = this.scene.add
        .text(0, toastHeight / 2, message, {
          fontFamily: "monospace",
          fontSize: "11px",
          fontStyle: "bold",
          color: theme.textColor,
          stroke: theme.strokeColor,
          strokeThickness: 3,
          align: "center",
        })
        .setOrigin(0.5)
        .setScrollFactor(0);
      toastContainer.add(label);
    } else {
      // Nhặt / Thả / Hết độ bền: khung gọn có thanh màu trái + nhãn nhỏ bên phải
      toastHeight = BOX_HEIGHT;

      const label = this.scene.add
        .text(0, toastHeight / 2, message, {
          fontFamily: "monospace",
          fontSize: "12px",
          fontStyle: "bold",
          color: theme.textColor,
        })
        .setOrigin(0, 0.5)
        .setScrollFactor(0);

      const badgeLabel = this.scene.add
        .text(0, toastHeight / 2, theme.badgeText, {
          fontFamily: "monospace",
          fontSize: "10px",
          fontStyle: "bold",
          color: "#ffffff",
        })
        .setOrigin(0.5)
        .setScrollFactor(0);

      const badgeW = Math.max(38, Math.ceil(badgeLabel.width) + 10);
      const badgeH = 16;
      const boxW = Math.min(
        Math.max(BOX_MIN_WIDTH, this.scene.scale.width - 40),
        Math.max(BOX_MIN_WIDTH, Math.ceil(label.width) + badgeW + 34)
      );
      const halfW = boxW / 2;

      const bg = this.scene.add.graphics().setScrollFactor(0);
      bg.fillStyle(theme.bgColor, theme.bgAlpha);
      bg.fillRect(-halfW, 0, boxW, toastHeight);
      bg.lineStyle(1.5, theme.borderColor, 0.92);
      bg.strokeRect(-halfW, 0, boxW, toastHeight);
      bg.fillStyle(theme.accentColor, 1);
      bg.fillRect(-halfW, 0, 4, toastHeight);

      const badgeX = halfW - 8 - badgeW / 2;
      bg.fillStyle(theme.badgeBgColor, 1);
      bg.fillRect(badgeX - badgeW / 2, (toastHeight - badgeH) / 2, badgeW, badgeH);

      label.setX(-halfW + 12);
      badgeLabel.setX(badgeX);

      toastContainer.add([bg, label, badgeLabel]);
    }

    this.toastRoot.add(toastContainer);

    const entry: ActiveToast = {
      container: toastContainer,
      height: toastHeight,
    };
    this.activeToasts.push(entry);

    const targetY = this.computeTargetY(this.activeToasts.length - 1);
    toastContainer.setPosition(0, targetY - 8).setScale(0.96);

    entry.enterTween = this.scene.tweens.add({
      targets: toastContainer,
      alpha: 1,
      y: targetY,
      scaleX: 1,
      scaleY: 1,
      duration: FADE_IN_MS,
      ease: "Cubic.easeOut",
    });

    this.reflowToasts(entry);

    const holdMs = Math.max(0, this.toastDurationMs - FADE_OUT_MS);
    entry.hideTimer = this.scene.time.delayedCall(holdMs, () => {
      if (this.isDestroyed) return;
      entry.exitTween = this.scene.tweens.add({
        targets: toastContainer,
        alpha: 0,
        y: toastContainer.y - 6,
        duration: FADE_OUT_MS,
        ease: "Cubic.easeIn",
        onComplete: () => {
          const idx = this.activeToasts.indexOf(entry);
          if (idx !== -1) {
            this.activeToasts.splice(idx, 1);
          }
          this.destroyToast(entry);
          this.reflowToasts();
        },
      });
    });
  }

  private computeTargetY(index: number): number {
    let y = 0;
    for (let i = 0; i < index; i++) {
      y += this.activeToasts[i].height + TOAST_GAP;
    }
    return y;
  }

  private reflowToasts(skip?: ActiveToast): void {
    for (let i = 0; i < this.activeToasts.length; i++) {
      const item = this.activeToasts[i];
      if (item === skip) continue;
      const targetY = this.computeTargetY(i);
      item.moveTween?.stop();
      item.moveTween = this.scene.tweens.add({
        targets: item.container,
        y: targetY,
        duration: 140,
        ease: "Cubic.easeOut",
      });
    }
  }

  private destroyToast(entry: ActiveToast): void {
    entry.hideTimer?.remove(false);
    entry.enterTween?.stop();
    entry.moveTween?.stop();
    entry.exitTween?.stop();
    entry.container.destroy(true);
  }

  private clearToasts(): void {
    while (this.activeToasts.length > 0) {
      const item = this.activeToasts.pop();
      if (item) this.destroyToast(item);
    }
  }

  private redrawHeartbeatBorder(width: number, height: number): void {
    const g = this.heartbeatBorder;
    g.clear();

    for (const band of HEARTBEAT_BANDS) {
      const t = band.thickness;
      g.fillStyle(band.color, band.alpha);
      g.fillRect(0, 0, width, t);
      g.fillRect(0, height - t, width, t);
      g.fillRect(0, t, t, Math.max(0, height - t * 2));
      g.fillRect(width - t, t, t, Math.max(0, height - t * 2));
    }

    // 4 góc chữ L cảnh báo máu nguy kịch
    const len = 16;
    const thick = 2;
    const inset = 10;
    g.fillStyle(0xf498a2, 0.85);
    g.fillRect(inset, inset, len, thick);
    g.fillRect(inset, inset, thick, len);
    g.fillRect(width - inset - len, inset, len, thick);
    g.fillRect(width - inset - thick, inset, thick, len);
    g.fillRect(inset, height - inset - thick, len, thick);
    g.fillRect(inset, height - inset - len, thick, len);
    g.fillRect(width - inset - len, height - inset - thick, len, thick);
    g.fillRect(width - inset - thick, height - inset - len, thick, len);
  }

  private readonly handleResize = (size: Structs.Size): void => {
    this.redrawHeartbeatBorder(size.width, size.height);
    this.toastRoot.setX(size.width / 2);
  };
}

/** Đường bao nhịp tim sinh học (LUB - lắng nhẹ - DUB - nghỉ tâm trương). */
function heartbeatEnvelope(phase: number): number {
  if (phase < 0.07) return phase / 0.07;
  if (phase < 0.16) return 1 - ((phase - 0.07) / 0.09) * 0.72;
  if (phase < 0.24) return 0.28 + ((phase - 0.16) / 0.08) * 0.62;
  if (phase < 0.44) return 0.9 * Math.pow(1 - (phase - 0.24) / 0.2, 1.5);
  return 0;
}

function resolveItemName(code?: number, fallbackName?: string): string {
  if (fallbackName && fallbackName.trim()) return fallbackName.trim();
  if (code !== undefined && ITEM_DISPLAY_NAMES[code]) {
    return ITEM_DISPLAY_NAMES[code];
  }
  return "Vật phẩm";
}
