import { Callbacks, Room } from "@colyseus/sdk";
import { GameObjects, Scale, Scene, Scenes, Structs, Time, Tweens } from "phaser";
import type { MyRoomState } from "../../schemas/MyRoomState";
import { StateCode, type PlayerState } from "../../schemas/PlayerState";

export interface EliminationMessagePayload {
  victimId?: string;
  victimName?: string;
  killerName?: string;
  aliveCount?: number;
}

/** Payload backend DamageApplier.ts broadcast qua room.onMessage("eliminate"). */
interface BackendEliminatePayload {
  player?: string;
  victim?: string;
  by?: string;
}

export interface EliminationEffectOptions {
  /** Room Colyseus để tự lắng nghe player chuyển sang trạng thái bị loại (StateCode.death). */
  room?: Room<MyRoomState> | null;
  /** Layer / Container UI (ví dụ: gamelayers.getUiRoot()). Bỏ trống sẽ gắn thẳng vào scene. */
  parent?: GameObjects.Layer | GameObjects.Container;
  /** Thời gian hiển thị hiệu ứng (mặc định: 5000ms = 5 giây). */
  durationMs?: number;
  /** Depth hiển thị (mặc định: 900, nằm trên HUD và dưới LoadingOverlay). */
  depth?: number;
  /** Callback tuỳ chọn khi có 1 player bị loại. */
  onPlayerEliminated?: (info: { victimName: string; killerName?: string; isLocal: boolean }) => void;
}

export interface ShowEliminationOptions {
  isLocal?: boolean;
  killerName?: string;
  aliveCount?: number;
  durationMs?: number;
}

interface EffectVisualPreset {
  bannerY: number;
  bannerHeight: number;
  bannerMinWidth: number;
  bannerAlpha: number;
  titleFontSize: string;
  titleY: number;
  subFontSize: string;
  subY: number;
  bgAlpha: number;
  strokeColor: number;
  strokeAlpha: number;
  accentColor: number;
  accentWidth: number;
  accentAlpha: number;
  barColor: number;
  barAlpha: number;
  borderPulseFrom: number;
  borderPulseTo: number;
  borderPulseMs: number;
  showCorners: boolean;
  borderBands: ReadonlyArray<{ thickness: number; alpha: number; color: number }>;
}

const DEFAULT_DURATION_MS = 5000;
const FADE_IN_MS = 200;
const FADE_OUT_MS = 350;

/** Hiệu ứng CHÍNH khi bản thân người chơi bị loại: đỏ dịu bớt gắt, khung gọn nằm dưới UI Winner. */
const LOCAL_PRESET: EffectVisualPreset = {
  bannerY: 170,
  bannerHeight: 58,
  bannerMinWidth: 280,
  bannerAlpha: 0.96,
  titleFontSize: "17px",
  titleY: -10,
  subFontSize: "12px",
  subY: 12,
  bgAlpha: 0.88,
  strokeColor: 0xc95560,
  strokeAlpha: 0.9,
  accentColor: 0xa83844,
  accentWidth: 4,
  accentAlpha: 0.95,
  barColor: 0xc95560,
  barAlpha: 0.95,
  borderPulseFrom: 0.88,
  borderPulseTo: 0.48,
  borderPulseMs: 460,
  showCorners: true,
  borderBands: [
    { thickness: 44, alpha: 0.11, color: 0x591820 },
    { thickness: 24, alpha: 0.19, color: 0x8c2732 },
    { thickness: 11, alpha: 0.32, color: 0xb53945 },
    { thickness: 4, alpha: 0.78, color: 0xc95560 },
  ],
};

/** Hiệu ứng PHỤ khi player khác bị loại: mỏng, mờ nhạt hơn và nằm dưới UI Winner. */
const OTHER_PRESET: EffectVisualPreset = {
  bannerY: 163,
  bannerHeight: 44,
  bannerMinWidth: 220,
  bannerAlpha: 0.72,
  titleFontSize: "14px",
  titleY: -8,
  subFontSize: "11px",
  subY: 9,
  bgAlpha: 0.64,
  strokeColor: 0xc96b74,
  strokeAlpha: 0.48,
  accentColor: 0xa84650,
  accentWidth: 3,
  accentAlpha: 0.55,
  barColor: 0xc96b74,
  barAlpha: 0.6,
  borderPulseFrom: 0.48,
  borderPulseTo: 0.24,
  borderPulseMs: 680,
  showCorners: false,
  borderBands: [
    { thickness: 14, alpha: 0.07, color: 0x9e323d },
    { thickness: 2, alpha: 0.35, color: 0xc95560 },
  ],
};

/**
 * Hiệu ứng thông báo khi có 1 player bị loại trong trận (hiển thị đúng 5 giây):
 * - **Bạn bị loại (`isLocal = true`)**: đỏ trầm bớt gắt, khung gọn, hiển thị
 *   `Bạn đã bị loại bởi "<player>"` và `Còn <x> player trên bản đồ`.
 * - **Player khác bị loại (`isLocal = false`)**: viền và khung mờ nhạt, nhỏ gọn hơn.
 * - Không chặn click/điều khiển và tự gỡ toàn bộ listener `room` khi hủy.
 */
export class EliminationEffect {
  public readonly container: GameObjects.Container;

  private readonly scene: Scene;
  private readonly defaultDurationMs: number;
  private readonly onPlayerEliminated?: (info: {
    victimName: string;
    killerName?: string;
    isLocal: boolean;
  }) => void;

  private readonly borderGraphics: GameObjects.Graphics;
  private readonly bannerContainer: GameObjects.Container;
  private readonly bannerBg: GameObjects.Graphics;
  private readonly titleText: GameObjects.Text;
  private readonly subText: GameObjects.Text;
  private readonly timerBarFill: GameObjects.Rectangle;

  private room: Room<MyRoomState> | null = null;
  private readonly roomUnsubs: Array<() => void> = [];
  private readonly playerUnsubs = new Map<string, Array<() => void>>();
  private readonly eliminatedIds = new Set<string>();

  private activePreset: EffectVisualPreset = OTHER_PRESET;
  private activeIsLocal = false;
  private isShowing = false;
  private bannerWidth = OTHER_PRESET.bannerMinWidth;

  private fadeTween?: Tweens.Tween;
  private popTween?: Tweens.Tween;
  private pulseTween?: Tweens.Tween;
  private timerBarTween?: Tweens.Tween;
  private hideTimer?: Time.TimerEvent;
  private isDestroyed = false;

  constructor(scene: Scene, options: EliminationEffectOptions = {}) {
    this.scene = scene;
    this.defaultDurationMs = Math.max(FADE_IN_MS + FADE_OUT_MS, options.durationMs ?? DEFAULT_DURATION_MS);
    this.onPlayerEliminated = options.onPlayerEliminated;

    const { width, height } = scene.scale;

    this.container = scene.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(options.depth ?? 900)
      .setVisible(false)
      .setAlpha(0);

    // Viền đỏ toàn màn hình (không setInteractive để không chặn điều khiển trong trận)
    this.borderGraphics = scene.add.graphics().setScrollFactor(0);

    // Khung chữ thông báo phía trên giữa màn hình
    this.bannerContainer = scene.add.container(width / 2, OTHER_PRESET.bannerY).setScrollFactor(0);
    this.bannerBg = scene.add.graphics().setScrollFactor(0);

    this.titleText = scene.add
      .text(0, OTHER_PRESET.titleY, "", {
        fontFamily: "monospace",
        fontSize: OTHER_PRESET.titleFontSize,
        fontStyle: "bold",
        color: "#fdf2f3",
        stroke: "#2d0b10",
        strokeThickness: 3,
        align: "center",
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    this.subText = scene.add
      .text(0, OTHER_PRESET.subY, "", {
        fontFamily: "monospace",
        fontSize: OTHER_PRESET.subFontSize,
        color: "#f2c6cb",
        align: "center",
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    this.timerBarFill = scene.add
      .rectangle(0, OTHER_PRESET.bannerHeight / 2 - 4, this.bannerWidth - 12, 3, 0xc95560, 1)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0);

    this.bannerContainer.add([
      this.bannerBg,
      this.titleText,
      this.subText,
      this.timerBarFill,
    ]);

    this.container.add([this.borderGraphics, this.bannerContainer]);

    if (options.parent) {
      options.parent.add(this.container);
    } else {
      scene.add.existing(this.container);
    }

    this.redrawRedBorder(width, height, this.activePreset);
    this.redrawBanner(this.bannerWidth, this.activePreset);

    scene.scale.on(Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);

    if (options.room) {
      this.setRoom(options.room);
    }
  }

  /**
   * Gắn room Colyseus để tự động phát hiệu ứng khi có player chuyển sang `StateCode.death`
   * hoặc khi backend gửi `onMessage("player:eliminated", payload)`.
   */
  public setRoom(room: Room<MyRoomState> | null): void {
    if (this.isDestroyed || this.room === room) return;

    this.unbindRoom();
    this.room = room;
    this.eliminatedIds.clear();

    if (!room) return;
    this.bindRoomCallbacks(room);
  }

  /**
   * Hiển thị hiệu ứng viền đỏ + chữ thông báo trong đúng `durationMs` (mặc định 5000ms).
   */
  public show(playerName: string, options: ShowEliminationOptions = {}): this {
    if (this.isDestroyed) return this;

    const isLocal = Boolean(options.isLocal);
    if (this.isShowing && this.activeIsLocal && !isLocal) {
      return this;
    }

    const preset = isLocal ? LOCAL_PRESET : OTHER_PRESET;
    this.activePreset = preset;
    this.activeIsLocal = isLocal;
    this.isShowing = true;

    const durationMs = Math.max(FADE_IN_MS + FADE_OUT_MS, options.durationMs ?? this.defaultDurationMs);
    const displayName = playerName.trim() || "Player";
    const killer = options.killerName?.trim();

    const headline = isLocal
      ? killer
        ? `Bạn đã bị loại bởi "${killer}"`
        : "Bạn đã bị loại!"
      : killer
        ? `${displayName} bị loại bởi "${killer}"`
        : `${displayName} đã bị loại`;

    const subline =
      options.aliveCount !== undefined
        ? `Còn ${options.aliveCount} player trên bản đồ`
        : "Trận đấu đang tiếp diễn";

    this.stopActiveAnimations();

    this.titleText
      .setFontSize(preset.titleFontSize)
      .setStroke("#2d0b10", isLocal ? 3 : 2)
      .setColor(isLocal ? "#fdf2f3" : "#f5d7da")
      .setY(preset.titleY)
      .setText(headline);

    this.subText
      .setFontSize(preset.subFontSize)
      .setColor(isLocal ? "#efc2c7" : "#dca8ae")
      .setY(preset.subY)
      .setText(subline);

    const maxAllowedWidth = Math.max(preset.bannerMinWidth, this.scene.scale.width - 48);
    const paddingX = isLocal ? 44 : 36;
    const contentWidth = Math.max(this.titleText.width, this.subText.width) + paddingX;
    this.bannerWidth = Math.min(maxAllowedWidth, Math.max(preset.bannerMinWidth, Math.ceil(contentWidth)));

    this.redrawRedBorder(this.scene.scale.width, this.scene.scale.height, preset);
    this.redrawBanner(this.bannerWidth, preset);

    const barMaxW = Math.max(40, this.bannerWidth - 12);
    const barHeight = 3;
    this.timerBarFill
      .setPosition(0, preset.bannerHeight / 2 - 4)
      .setSize(barMaxW, barHeight)
      .setFillStyle(preset.barColor, preset.barAlpha)
      .setScale(1, 1);

    this.container.setVisible(true);
    this.container.setAlpha(0);
    this.borderGraphics.setAlpha(preset.borderPulseFrom);
    this.bannerContainer
      .setAlpha(preset.bannerAlpha)
      .setPosition(this.scene.scale.width / 2, preset.bannerY - (isLocal ? 10 : 6))
      .setScale(isLocal ? 0.95 : 0.98);

    // 1. Hiện nhanh + nảy nhẹ khung chữ
    this.fadeTween = this.scene.tweens.add({
      targets: this.container,
      alpha: 1,
      duration: FADE_IN_MS,
      ease: "Cubic.easeOut",
    });

    this.popTween = this.scene.tweens.add({
      targets: this.bannerContainer,
      y: preset.bannerY,
      scaleX: 1,
      scaleY: 1,
      duration: FADE_IN_MS,
      ease: isLocal ? "Back.easeOut" : "Cubic.easeOut",
    });

    // 2. Viền đỏ nhấp nháy dịu mắt
    this.pulseTween = this.scene.tweens.add({
      targets: this.borderGraphics,
      alpha: { from: preset.borderPulseFrom, to: preset.borderPulseTo },
      duration: preset.borderPulseMs,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    // 3. Thanh đếm ngược thu dần về 0 đúng theo tổng thời gian 5s
    this.timerBarTween = this.scene.tweens.add({
      targets: this.timerBarFill,
      scaleX: 0,
      duration: durationMs,
      ease: "Linear",
    });

    // 4. Hết đúng 5 giây thì mờ dần và ẩn hẳn
    const holdBeforeFadeOut = Math.max(0, durationMs - FADE_OUT_MS);
    this.hideTimer = this.scene.time.delayedCall(holdBeforeFadeOut, () => {
      if (this.isDestroyed) return;
      this.fadeOutAndHide();
    });

    return this;
  }

  /** Ẩn ngay hiệu ứng. */
  public hide(): this {
    if (this.isDestroyed) return this;
    this.stopActiveAnimations();
    this.isShowing = false;
    this.activeIsLocal = false;
    this.container.setVisible(false);
    this.container.setAlpha(0);
    return this;
  }

  /** Dọn toàn bộ listener room, tween, timer và đối tượng Phaser. */
  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.unbindRoom();
    this.stopActiveAnimations();
    this.scene.scale.off(Scale.Events.RESIZE, this.handleResize, this);
    this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);
    this.container.destroy(true);
  }

  // ---------------------------------------------------------------------------
  // Listener Colyseus Callbacks.get(room) & onMessage — gói gọn trong file này
  // ---------------------------------------------------------------------------

  private bindRoomCallbacks(room: Room<MyRoomState>): void {
    const cb = Callbacks.get(room);

    // 1. Khớp trực tiếp backend DamageApplier.ts -> broadcast("eliminate", { player, victim, by })
    const unsubBackendEliminate = room.onMessage<BackendEliminatePayload>(
      "eliminate",
      (payload) => {
        if (this.isDestroyed || this.room !== room || !payload) return;
        const victimNameRaw = payload.victim?.trim() || "";
        let matchedPlayer: PlayerState | undefined;
        if (victimNameRaw && room.state?.players) {
          for (const p of room.state.players) {
            if (p && p.name === victimNameRaw) {
              matchedPlayer = p;
              break;
            }
          }
        }
        const victimId = matchedPlayer?.sessionId;
        if (victimId) {
          this.eliminatedIds.add(victimId);
        }

        const isLocal = Boolean(victimId) && victimId === room.sessionId;
        const victimName = victimNameRaw || (victimId ? shortId(victimId) : "Player");
        const killerName =
          payload.by === "the zone"
            ? "Vòng bo"
            : payload.player?.trim() || payload.by?.trim() || undefined;
        const aliveCount = this.countAlivePlayers(room.state);

        this.onPlayerEliminated?.({ victimName, killerName, isLocal });
        this.show(victimName, { isLocal, killerName, aliveCount });
      }
    );
    this.roomUnsubs.push(unsubBackendEliminate);

    // 2. Hỗ trợ thêm message tuỳ chỉnh (nếu gửi qua "player:eliminated")
    const unsubEliminatedMsg = room.onMessage<EliminationMessagePayload>(
      "player:eliminated",
      (payload) => {
        if (this.isDestroyed || this.room !== room || !payload) return;
        const victimId = payload.victimId;
        if (victimId) {
          if (this.eliminatedIds.has(victimId)) return;
          this.eliminatedIds.add(victimId);
        }
        const isLocal = Boolean(victimId) && victimId === room.sessionId;
        const victimName =
          payload.victimName?.trim() || (victimId ? shortId(victimId) : "Player");
        const aliveCount = payload.aliveCount ?? this.countAlivePlayers(room.state);

        this.onPlayerEliminated?.({
          victimName,
          killerName: payload.killerName,
          isLocal,
        });
        this.show(victimName, {
          isLocal,
          killerName: payload.killerName,
          aliveCount,
        });
      }
    );
    this.roomUnsubs.push(unsubEliminatedMsg);

    this.roomUnsubs.push(
      cb.onAdd(
        "players",
        (player) => {
          if (this.isDestroyed || this.room !== room || !player) return;
          this.trackPlayer(cb, room, player);
        },
        false
      )
    );

    this.roomUnsubs.push(
      cb.onRemove("players", (player) => {
        if (this.isDestroyed || this.room !== room || !player) return;
        this.untrackPlayer(player.sessionId);
      })
    );

    const onStateChange = (state: MyRoomState) => {
      if (this.isDestroyed || this.room !== room || !state?.players) return;
      for (const player of state.players) {
        if (player && !this.playerUnsubs.has(player.sessionId)) {
          this.trackPlayer(cb, room, player);
        }
      }
    };
    room.onStateChange(onStateChange);
    this.roomUnsubs.push(() => room.onStateChange.remove(onStateChange));

    if (room.state?.players) {
      for (const player of room.state.players) {
        if (player) {
          this.trackPlayer(cb, room, player);
        }
      }
    }
  }

  private trackPlayer(
    cb: ReturnType<typeof Callbacks.get<MyRoomState>>,
    room: Room<MyRoomState>,
    player: PlayerState
  ): void {
    const id = player.sessionId;
    if (!id) return;

    this.untrackPlayer(id);

    if (player.state === StateCode.death) {
      this.eliminatedIds.add(id);
    }

    const unsubState = cb.listen(player, "state", (cur, prev) => {
      if (this.isDestroyed || this.room !== room) return;
      if (cur === StateCode.death && prev !== StateCode.death && !this.eliminatedIds.has(id)) {
        this.eliminatedIds.add(id);
        this.handleElimination(room, player);
      }
    });

    this.playerUnsubs.set(id, [unsubState]);
  }

  private untrackPlayer(sessionId: string): void {
    const unsubs = this.playerUnsubs.get(sessionId);
    if (!unsubs) return;
    for (const unsub of unsubs) {
      unsub();
    }
    this.playerUnsubs.delete(sessionId);
  }

  private handleElimination(room: Room<MyRoomState>, player: PlayerState): void {
    const isLocal = player.sessionId === room.sessionId;
    const victimName = player.name?.trim() || shortId(player.sessionId);
    const aliveCount = this.countAlivePlayers(room.state);

    this.onPlayerEliminated?.({ victimName, isLocal });
    this.show(victimName, { isLocal, aliveCount });
  }

  private countAlivePlayers(state: MyRoomState | undefined): number | undefined {
    if (!state?.players) return undefined;
    let alive = 0;
    for (const p of state.players) {
      if (p && p.state !== StateCode.death) {
        alive++;
      }
    }
    return alive;
  }

  private unbindRoom(): void {
    for (const id of Array.from(this.playerUnsubs.keys())) {
      this.untrackPlayer(id);
    }
    while (this.roomUnsubs.length > 0) {
      const unsub = this.roomUnsubs.pop();
      unsub?.();
    }
  }

  // ---------------------------------------------------------------------------
  // Vẽ viền đỏ & khung chữ + quản lý tween
  // ---------------------------------------------------------------------------

  private fadeOutAndHide(): void {
    this.fadeTween?.stop();
    this.fadeTween = this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      duration: FADE_OUT_MS,
      ease: "Cubic.easeIn",
      onComplete: () => {
        if (this.isDestroyed) return;
        this.pulseTween?.stop();
        this.pulseTween = undefined;
        this.isShowing = false;
        this.activeIsLocal = false;
        this.container.setVisible(false);
      },
    });
  }

  private stopActiveAnimations(): void {
    this.hideTimer?.remove(false);
    this.hideTimer = undefined;

    this.fadeTween?.stop();
    this.fadeTween = undefined;

    this.popTween?.stop();
    this.popTween = undefined;

    this.pulseTween?.stop();
    this.pulseTween = undefined;

    this.timerBarTween?.stop();
    this.timerBarTween = undefined;
  }

  private redrawRedBorder(width: number, height: number, preset: EffectVisualPreset): void {
    const g = this.borderGraphics;
    g.clear();

    for (const band of preset.borderBands) {
      const t = band.thickness;
      g.fillStyle(band.color, band.alpha);
      g.fillRect(0, 0, width, t);
      g.fillRect(0, height - t, width, t);
      g.fillRect(0, t, t, Math.max(0, height - t * 2));
      g.fillRect(width - t, t, t, Math.max(0, height - t * 2));
    }

    if (!preset.showCorners) return;

    const cornerLen = 20;
    const cornerThick = 2;
    const inset = 11;
    g.fillStyle(0xf0b4ba, 0.82);
    g.fillRect(inset, inset, cornerLen, cornerThick);
    g.fillRect(inset, inset, cornerThick, cornerLen);
    g.fillRect(width - inset - cornerLen, inset, cornerLen, cornerThick);
    g.fillRect(width - inset - cornerThick, inset, cornerThick, cornerLen);
    g.fillRect(inset, height - inset - cornerThick, cornerLen, cornerThick);
    g.fillRect(inset, height - inset - cornerLen, cornerThick, cornerLen);
    g.fillRect(width - inset - cornerLen, height - inset - cornerThick, cornerLen, cornerThick);
    g.fillRect(width - inset - cornerThick, height - inset - cornerLen, cornerThick, cornerLen);
  }

  private redrawBanner(width: number, preset: EffectVisualPreset): void {
    const g = this.bannerBg;
    const halfW = width / 2;
    const halfH = preset.bannerHeight / 2;

    g.clear();
    g.fillStyle(0x1c0d10, preset.bgAlpha);
    g.fillRect(-halfW, -halfH, width, preset.bannerHeight);

    g.lineStyle(1.5, preset.strokeColor, preset.strokeAlpha);
    g.strokeRect(-halfW, -halfH, width, preset.bannerHeight);

    g.fillStyle(preset.accentColor, preset.accentAlpha);
    g.fillRect(-halfW, -halfH, preset.accentWidth, preset.bannerHeight);
    g.fillRect(halfW - preset.accentWidth, -halfH, preset.accentWidth, preset.bannerHeight);

    g.fillStyle(0x3a141a, preset.bgAlpha);
    g.fillRect(-halfW + 6, halfH - 5, width - 12, 3);
  }

  private readonly handleResize = (size: Structs.Size): void => {
    this.redrawRedBorder(size.width, size.height, this.activePreset);
    this.bannerContainer.setX(size.width / 2);
  };
}

function shortId(id: string): string {
  return id.length > 10 ? `${id.slice(0, 6)}…` : id;
}
