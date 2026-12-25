import { Callbacks, Room } from "@colyseus/sdk";
import { GameObjects, Scale, Scene, Scenes, Structs, Textures } from "phaser";
import type { MyRoomState } from "../../schemas/MyRoomState";
import { StateCode, type PlayerState } from "../../schemas/PlayerState";

export interface CombatScreenEffectsOptions {
  /** Room Colyseus để tự lắng nghe HP tăng/giảm & kiểm tra vị trí ngoài safeZone. */
  room?: Room<MyRoomState> | null;
  /** Layer/Container UI (ví dụ: gamelayers.getUiRoot()). */
  parent?: GameObjects.Layer | GameObjects.Container;
  /** Depth hiển thị (mặc định: 860, trên MatchHudAlerts 850 và dưới EliminationEffect 900). */
  depth?: number;
}

interface SmoothBolt {
  pts: Array<[number, number]>;
  rootW: number;
  tipW: number;
  alphaMul: number;
}

interface ElectricSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

interface QueuedHealCross {
  delay: number;
  x: number;
  y: number;
  vy: number;
  driftX: number;
  radius: number;
  armThick: number;
  maxLife: number;
}

interface ActiveHealCross extends Omit<QueuedHealCross, "delay"> {
  life: number;
}

let combatFxTextureSeq = 0;

/**
 * Hiệu ứng toàn màn hình mượt độ phân giải cao (không pixel, không kẻ sọc hộp cứng) cho các sự kiện HP:
 * - **Dính đòn thường**: viền đen tan mềm ôm 4 góc pha 1 chút đỏ máu trầm
 *   (đòn nhẹ rất nhạt, đòn nặng chỉ nhích lên 1 chút).
 * - **Dính vòng bo**: sương xanh bão dịu + tia sét mảnh vuốt nhọn từ gốc ra ngọn kèm tàn điện li ti.
 * - **Hồi HP (Medkit...)**: viền xanh lá tan êm + chữ thập xanh thanh mảnh bay từ dưới lên
 *   chỉ dọc 2 dải mép trái/phải (~15% mỗi bên), giữ phần giữa màn hình thoáng hoàn toàn.
 *
 * Tự động nghe `player.hp` & `room.state.safeZone` từ Colyseus — không cần chỉnh backend,
 * không chặn thao tác chuột/phím và chỉ render lên GPU khi hiệu ứng đang chạy.
 */
export class CombatScreenEffects {
  public readonly image: GameObjects.Image;

  private readonly scene: Scene;
  private readonly textureKey: string;
  private readonly canvasTexture: Textures.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;

  private width: number;
  private height: number;

  private room: Room<MyRoomState> | null = null;
  private readonly roomUnsubs: Array<() => void> = [];
  private localPlayerUnsubs: Array<() => void> = [];
  private trackedLocalId: string | null = null;
  private isLocalDead = false;

  // 1. Dính đòn thường (viền đen pha chút đỏ)
  private meleeTimer = 0;
  private meleeDuration = 0.3;
  private meleePeakAlpha = 0.3;
  private meleeSpread = 0.13;

  // 2. Dính vòng bo (sương xanh bão + sét mảnh vuốt nhọn + tàn điện)
  private zoneTimer = 0;
  private zoneDuration = 0.36;
  private zoneBolts: SmoothBolt[] = [];
  private readonly zoneSparks: ElectricSpark[] = [];
  private zoneRestrikeDone = false;

  // 3. Hồi HP (viền xanh lá dịu + chữ thập bay 2 bên mép)
  private healBorderTimer = 0;
  private healBorderDuration = 0.9;
  private readonly healQueue: QueuedHealCross[] = [];
  private readonly healCrosses: ActiveHealCross[] = [];

  private wasActiveLastFrame = false;
  private isDestroyed = false;

  constructor(scene: Scene, options: CombatScreenEffectsOptions = {}) {
    this.scene = scene;
    this.width = Math.max(2, Math.floor(scene.scale.width));
    this.height = Math.max(2, Math.floor(scene.scale.height));
    this.textureKey = `__kma_combat_fx_${++combatFxTextureSeq}`;

    if (scene.textures.exists(this.textureKey)) {
      scene.textures.remove(this.textureKey);
    }

    const created = scene.textures.createCanvas(this.textureKey, this.width, this.height);
    if (!created) {
      throw new Error(`[CombatScreenEffects] Could not allocate CanvasTexture "${this.textureKey}".`);
    }
    this.canvasTexture = created;
    this.canvasTexture.setFilter(Textures.FilterMode.LINEAR);
    this.ctx = this.canvasTexture.getContext();

    this.image = scene.add
      .image(0, 0, this.textureKey)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(options.depth ?? 860)
      .setDisplaySize(this.width, this.height)
      .setVisible(false);

    if (options.parent) {
      options.parent.add(this.image);
    }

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
    this.clearEffects();
    this.isLocalDead = false;

    if (!room) return;
    this.bindRoom(room);
  }

  /** Kích hoạt hiệu ứng dính đòn (viền đen tan mềm pha chút đỏ trầm). */
  public triggerMeleeDamage(damage = 20): void {
    if (this.isDestroyed || this.isLocalDead) return;
    const isHeavy = damage > 22;

    // Đòn nhẹ: rất nhạt (0.30). Đòn nặng: chỉ nhích lên 1 chút (0.44).
    this.meleePeakAlpha = isHeavy ? 0.44 : 0.3;
    this.meleeSpread = isHeavy ? 0.17 : 0.13;
    this.meleeDuration = isHeavy ? 0.36 : 0.28;
    this.meleeTimer = this.meleeDuration;
  }

  /** Kích hoạt hiệu ứng dính vòng bo (sương xanh bão + tia sét mảnh vuốt nhọn). */
  public triggerZoneDamage(): void {
    if (this.isDestroyed || this.isLocalDead) return;
    this.zoneDuration = 0.42;
    this.zoneTimer = this.zoneDuration;
    this.zoneRestrikeDone = false;

    const storm = this.generateSmoothStorm();
    this.zoneBolts = storm.bolts;
    this.zoneSparks.push(...storm.sparks);
    if (this.zoneSparks.length > 42) {
      this.zoneSparks.splice(0, this.zoneSparks.length - 42);
    }
  }

  /** Kích hoạt hiệu ứng hồi HP (viền xanh lá dịu + chữ thập xanh bay lên dọc 2 mép trái/phải). */
  public triggerHeal(): void {
    if (this.isDestroyed || this.isLocalDead) return;
    this.healBorderDuration = 1.05;
    this.healBorderTimer = this.healBorderDuration;

    const W = this.width;
    const H = this.height;
    const sideW = Math.max(58, Math.min(205, W * 0.15));
    const speedScale = Math.max(0.9, H / 300);

    for (let i = 0; i < 14; i++) {
      const isRight = i >= 7;
      const margin = 14 + Math.random() * Math.max(12, sideW - 22);
      this.healQueue.push({
        delay: Math.random() * 0.42,
        x: isRight ? W - margin : margin,
        y: H + 8 + Math.random() * 24,
        vy: (105 + Math.random() * 70) * speedScale,
        driftX: (Math.random() - 0.5) * 16,
        radius: 5.5 + Math.random() * 4.0,
        armThick: 2.4 + Math.random() * 1.1,
        maxLife: 1.0 + Math.random() * 0.48,
      });
    }
  }

  /** Gọi mỗi frame trong `BattleRoyale.update(_time, delta)`. */
  public update(deltaMs: number): void {
    if (this.isDestroyed) return;

    const hasPending =
      this.meleeTimer > 0 ||
      this.zoneTimer > 0 ||
      this.zoneSparks.length > 0 ||
      this.healBorderTimer > 0 ||
      this.healQueue.length > 0 ||
      this.healCrosses.length > 0;

    if (!hasPending) {
      if (this.wasActiveLastFrame) {
        this.ctx.clearRect(0, 0, this.width, this.height);
        this.canvasTexture.refresh();
        this.image.setVisible(false);
        this.wasActiveLastFrame = false;
      }
      return;
    }

    const dt = Math.min(0.05, Math.max(0, deltaMs / 1000));
    const fctx = this.ctx;
    const W = this.width;
    const H = this.height;

    fctx.clearRect(0, 0, W, H);

    // 1. Dính đòn thường: viền đen tan mềm pha chút đỏ trầm
    if (this.meleeTimer > 0) {
      this.meleeTimer = Math.max(0, this.meleeTimer - dt);
      const env = meleeEnvelope(this.meleeDuration - this.meleeTimer, this.meleeDuration);
      this.drawSoftEdgeVignette(
        this.meleePeakAlpha * env,
        this.meleeSpread,
        [12, 7, 9],
        [8, 4, 6],
        [138, 28, 40],
        0.34
      );
    }

    // 2. Dính vòng bo: sương xanh bão dịu + tia sét mảnh vuốt nhọn + tàn điện
    if (this.zoneTimer > 0) {
      this.zoneTimer = Math.max(0, this.zoneTimer - dt);
      const elapsed = this.zoneDuration - this.zoneTimer;
      if (!this.zoneRestrikeDone && elapsed >= this.zoneDuration * 0.22) {
        this.zoneRestrikeDone = true;
        const restrike = this.generateSmoothStorm();
        this.zoneBolts = restrike.bolts;
        this.zoneSparks.push(...restrike.sparks);
      }
      const env = zoneEnvelope(elapsed, this.zoneDuration);
      this.drawSoftEdgeVignette(
        0.52 * env,
        0.15,
        [28, 92, 138],
        [18, 66, 108],
        [124, 206, 246],
        0.42
      );
      this.drawSmoothLightning(this.zoneBolts, 0.86 * env);
    }

    for (let i = this.zoneSparks.length - 1; i >= 0; i--) {
      const sp = this.zoneSparks[i];
      sp.life += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= Math.pow(0.08, dt);
      sp.vy *= Math.pow(0.08, dt);
      if (sp.life >= sp.maxLife) {
        this.zoneSparks.splice(i, 1);
        continue;
      }
      const sa = (1 - sp.life / sp.maxLife) * 0.82;
      fctx.fillStyle = `rgba(224, 246, 255, ${sa.toFixed(3)})`;
      fctx.beginPath();
      fctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      fctx.fill();
    }

    // 3. Hồi HP: viền xanh lá dịu 2 bên + chữ thập xanh thanh mảnh bay từ dưới lên
    for (let i = this.healQueue.length - 1; i >= 0; i--) {
      this.healQueue[i].delay -= dt;
      if (this.healQueue[i].delay <= 0) {
        const queued = this.healQueue.splice(i, 1)[0];
        this.healCrosses.push({
          x: queued.x,
          y: queued.y,
          vy: queued.vy,
          driftX: queued.driftX,
          radius: queued.radius,
          armThick: queued.armThick,
          maxLife: queued.maxLife,
          life: 0,
        });
      }
    }

    if (this.healBorderTimer > 0) {
      this.healBorderTimer = Math.max(0, this.healBorderTimer - dt);
      const env = healEnvelope(this.healBorderDuration - this.healBorderTimer, this.healBorderDuration);
      this.drawHealSideGlow(0.96 * env);
    }

    for (let i = this.healCrosses.length - 1; i >= 0; i--) {
      const c = this.healCrosses[i];
      c.life += dt;
      const decel = Math.max(0.45, 1 - (c.life / c.maxLife) * 0.55);
      c.y -= c.vy * decel * dt;
      c.x += c.driftX * dt;

      if (c.life >= c.maxLife || c.y < -14) {
        this.healCrosses.splice(i, 1);
        continue;
      }

      const p = c.life / c.maxLife;
      let alpha = 1;
      if (p < 0.16) alpha = p / 0.16;
      else if (p > 0.58) alpha = Math.pow(Math.max(0, 1 - (p - 0.58) / 0.42), 1.5);
      if (c.y < 42) alpha *= Math.max(0, c.y / 42);

      const scale = p < 0.16 ? 0.78 + (p / 0.16) * 0.22 : 1 - p * 0.18;
      this.drawSleekCross(c.x, c.y, c.radius * scale, c.armThick * scale, alpha * 0.96);
    }

    this.image.setVisible(true);
    this.canvasTexture.refresh();
    this.wasActiveLastFrame = true;
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.unbindRoom();
    this.clearEffects();
    this.scene.scale.off(Scale.Events.RESIZE, this.handleResize, this);
    this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);
    this.image.destroy();
    if (this.scene.textures.exists(this.textureKey)) {
      this.scene.textures.remove(this.textureKey);
    }
  }

  // ---------------------------------------------------------------------------
  // Đồng bộ trực tiếp từ room.state (không chỉnh sửa backend)
  // ---------------------------------------------------------------------------

  private bindRoom(room: Room<MyRoomState>): void {
    const cb = Callbacks.get(room);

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

  private trackLocalPlayer(
    cb: ReturnType<typeof Callbacks.get<MyRoomState>>,
    room: Room<MyRoomState>,
    player: PlayerState
  ): void {
    if (this.trackedLocalId === player.sessionId) return;
    this.untrackLocalPlayer();
    this.trackedLocalId = player.sessionId;
    this.isLocalDead = player.state === StateCode.death;

    this.localPlayerUnsubs.push(
      cb.listen(
        player,
        "hp",
        (cur, prev) => {
          if (this.isDestroyed || this.room !== room) return;
          if (prev === undefined || cur === prev) return;
          if (cur <= 0 || this.isLocalDead) return;

          if (cur > prev) {
            this.triggerHeal();
            return;
          }

          const dmg = prev - cur;
          if (this.isOutsideSafeZone(room, player) && dmg <= 6) {
            this.triggerZoneDamage();
          } else {
            this.triggerMeleeDamage(dmg);
          }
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
            this.clearEffects();
          }
        },
        false
      )
    );
  }

  private isOutsideSafeZone(room: Room<MyRoomState>, player: PlayerState): boolean {
    const zone = room.state?.safeZone;
    if (!zone || zone.Radius <= 0) return false;
    const dist = Math.hypot(player.x - zone.x, player.y - zone.y);
    return dist > zone.Radius - 2;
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

  private clearEffects(): void {
    this.meleeTimer = 0;
    this.zoneTimer = 0;
    this.zoneBolts = [];
    this.zoneSparks.length = 0;
    this.healBorderTimer = 0;
    this.healQueue.length = 0;
    this.healCrosses.length = 0;
  }

  // ---------------------------------------------------------------------------
  // Vẽ Canvas mượt Hi-Res: Vignette tan mềm, Sét vuốt nhọn, Chữ thập 2 bên
  // ---------------------------------------------------------------------------

  private drawSoftEdgeVignette(
    alpha: number,
    spreadRatio: number,
    edgeRgb: [number, number, number],
    cornerRgb: [number, number, number],
    tintRgb: [number, number, number],
    tintStrength: number
  ): void {
    if (alpha <= 0.003) return;
    const fctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const edgeX = W * spreadRatio;
    const edgeY = H * spreadRatio * 1.15;

    const makeEdge = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      rgb: [number, number, number],
      a: number
    ) => {
      const grd = fctx.createLinearGradient(x0, y0, x1, y1);
      grd.addColorStop(0.0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(3)})`);
      grd.addColorStop(0.42, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(a * 0.36).toFixed(3)})`);
      grd.addColorStop(1.0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
      return grd;
    };

    const aEdge = alpha * 0.68;
    fctx.fillStyle = makeEdge(0, 0, 0, edgeY, edgeRgb, aEdge);
    fctx.fillRect(0, 0, W, edgeY);
    fctx.fillStyle = makeEdge(0, H, 0, H - edgeY, edgeRgb, aEdge);
    fctx.fillRect(0, H - edgeY, W, edgeY);
    fctx.fillStyle = makeEdge(0, 0, edgeX, 0, edgeRgb, aEdge * 1.05);
    fctx.fillRect(0, 0, edgeX, H);
    fctx.fillStyle = makeEdge(W, 0, W - edgeX, 0, edgeRgb, aEdge * 1.05);
    fctx.fillRect(W - edgeX, 0, edgeX, H);

    const cornerR = Math.min(W, H) * (0.48 + spreadRatio);
    const corners: Array<[number, number]> = [
      [0, 0],
      [W, 0],
      [0, H],
      [W, H],
    ];
    for (const [cx, cy] of corners) {
      const cg = fctx.createRadialGradient(cx, cy, 0, cx, cy, cornerR);
      cg.addColorStop(0.0, `rgba(${cornerRgb[0]},${cornerRgb[1]},${cornerRgb[2]},${(alpha * 0.78).toFixed(3)})`);
      cg.addColorStop(0.35, `rgba(${tintRgb[0]},${tintRgb[1]},${tintRgb[2]},${(alpha * tintStrength).toFixed(3)})`);
      cg.addColorStop(1.0, `rgba(${cornerRgb[0]},${cornerRgb[1]},${cornerRgb[2]},0)`);
      fctx.fillStyle = cg;
      fctx.fillRect(0, 0, W, H);
    }

    if (tintStrength > 0.05) {
      fctx.save();
      fctx.strokeStyle = `rgba(${tintRgb[0]},${tintRgb[1]},${tintRgb[2]},${(alpha * tintStrength * 0.95).toFixed(3)})`;
      fctx.lineWidth = 2;
      fctx.strokeRect(1, 1, W - 2, H - 2);
      fctx.restore();
    }
  }

  private generateSmoothStorm(): { bolts: SmoothBolt[]; sparks: ElectricSpark[] } {
    const W = this.width;
    const H = this.height;
    const bolts: SmoothBolt[] = [];
    const sparks: ElectricSpark[] = [];

    const reachX = Math.max(110, W * 0.18);
    const reachY = Math.max(70, H * 0.16);
    const dispBase = Math.max(14, Math.min(26, Math.min(W, H) * 0.04));

    const candidates = [
      { x0: 0, y0: 10 + Math.random() * 34, x1: reachX * (0.7 + Math.random() * 0.5), y1: 18 + Math.random() * 34, d: dispBase },
      { x0: W, y0: 12 + Math.random() * 34, x1: W - reachX * (0.7 + Math.random() * 0.5), y1: 18 + Math.random() * 34, d: dispBase },
      { x0: 12 + Math.random() * 44, y0: H, x1: reachX * (0.8 + Math.random() * 0.5), y1: H - 22 - Math.random() * 34, d: dispBase * 0.92 },
      { x0: W - 12 - Math.random() * 44, y0: H, x1: W - reachX * (0.8 + Math.random() * 0.5), y1: H - 22 - Math.random() * 34, d: dispBase * 0.92 },
      { x0: 0, y0: H * (0.3 + Math.random() * 0.34), x1: 30 + Math.random() * 36, y1: H * (0.42 + Math.random() * 0.3), d: dispBase * 0.8 },
      { x0: W, y0: H * (0.28 + Math.random() * 0.36), x1: W - 30 - Math.random() * 36, y1: H * (0.42 + Math.random() * 0.3), d: dispBase * 0.8 },
    ];

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    const chosen = candidates.slice(0, 5);
    for (const s of chosen) {
      const pts = subdivideBolt(s.x0, s.y0, s.x1, s.y1, s.d, 4);
      bolts.push({ pts, rootW: 2.3, tipW: 0.6, alphaMul: 1.0 });

      const branchNum = 1 + (Math.random() < 0.6 ? 1 : 0);
      for (let b = 0; b < branchNum; b++) {
        const idx = Math.floor(pts.length * (0.28 + b * 0.3 + Math.random() * 0.14));
        const p0 = pts[Math.min(pts.length - 2, Math.max(1, idx))];
        const p1 = pts[Math.min(pts.length - 1, idx + 1)];
        const ang =
          Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) +
          (Math.random() < 0.5 ? 1 : -1) * (0.42 + Math.random() * 0.5);
        const len = Math.max(24, reachY * (0.32 + Math.random() * 0.35));
        const bx = p0[0] + Math.cos(ang) * len;
        const by = p0[1] + Math.sin(ang) * len;
        const bPts = subdivideBolt(p0[0], p0[1], bx, by, dispBase * 0.48, 3);
        bolts.push({ pts: bPts, rootW: 1.35, tipW: 0.35, alphaMul: 0.74 });

        for (let k = 0; k < 2; k++) {
          sparks.push({
            x: bx + (Math.random() - 0.5) * 14,
            y: by + (Math.random() - 0.5) * 14,
            vx: Math.cos(ang) * (14 + Math.random() * 20) + (Math.random() - 0.5) * 12,
            vy: Math.sin(ang) * (14 + Math.random() * 20) + (Math.random() - 0.5) * 12,
            r: 0.9 + Math.random() * 0.8,
            life: 0,
            maxLife: 0.22 + Math.random() * 0.16,
          });
        }
      }
    }

    return { bolts, sparks };
  }

  private drawSmoothLightning(bolts: SmoothBolt[], alpha: number): void {
    if (alpha <= 0.004) return;
    const fctx = this.ctx;
    fctx.save();
    fctx.lineCap = "round";
    fctx.lineJoin = "round";

    for (const b of bolts) {
      const pts = b.pts;
      const segs = pts.length - 1;
      if (segs < 1) continue;
      const a = alpha * b.alphaMul;

      for (let i = 0; i < segs; i++) {
        const t = i / segs;
        const w = b.rootW + (b.tipW - b.rootW) * t;
        const fadeTail = 1 - t * 0.42;

        fctx.beginPath();
        fctx.moveTo(pts[i][0], pts[i][1]);
        fctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
        fctx.strokeStyle = `rgba(76, 176, 232, ${(0.38 * a * fadeTail).toFixed(3)})`;
        fctx.lineWidth = w * 3.1;
        fctx.stroke();

        fctx.beginPath();
        fctx.moveTo(pts[i][0], pts[i][1]);
        fctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
        fctx.strokeStyle = `rgba(232, 248, 255, ${(0.88 * a * fadeTail).toFixed(3)})`;
        fctx.lineWidth = w;
        fctx.stroke();
      }
    }

    fctx.restore();
  }

  private drawHealSideGlow(alpha: number): void {
    if (alpha <= 0.004) return;
    const fctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const sideW = W * 0.19;

    const leftG = fctx.createLinearGradient(0, 0, sideW, 0);
    leftG.addColorStop(0.0, `rgba(38, 162, 88, ${(0.46 * alpha).toFixed(3)})`);
    leftG.addColorStop(0.45, `rgba(68, 198, 114, ${(0.18 * alpha).toFixed(3)})`);
    leftG.addColorStop(1.0, "rgba(68, 198, 114, 0)");
    fctx.fillStyle = leftG;
    fctx.fillRect(0, 0, sideW, H);

    const rightG = fctx.createLinearGradient(W, 0, W - sideW, 0);
    rightG.addColorStop(0.0, `rgba(38, 162, 88, ${(0.46 * alpha).toFixed(3)})`);
    rightG.addColorStop(0.45, `rgba(68, 198, 114, ${(0.18 * alpha).toFixed(3)})`);
    rightG.addColorStop(1.0, "rgba(68, 198, 114, 0)");
    fctx.fillStyle = rightG;
    fctx.fillRect(W - sideW, 0, sideW, H);

    const edgeH = H * 0.1;
    const topG = fctx.createLinearGradient(0, 0, 0, edgeH);
    topG.addColorStop(0, `rgba(64, 192, 110, ${(0.26 * alpha).toFixed(3)})`);
    topG.addColorStop(1, "rgba(64, 192, 110, 0)");
    fctx.fillStyle = topG;
    fctx.fillRect(0, 0, W, edgeH);

    const botG = fctx.createLinearGradient(0, H, 0, H - edgeH * 1.4);
    botG.addColorStop(0, `rgba(64, 192, 110, ${(0.34 * alpha).toFixed(3)})`);
    botG.addColorStop(1, "rgba(64, 192, 110, 0)");
    fctx.fillStyle = botG;
    fctx.fillRect(0, H - edgeH * 1.4, W, edgeH * 1.4);

    fctx.save();
    fctx.strokeStyle = `rgba(116, 226, 152, ${(0.42 * alpha).toFixed(3)})`;
    fctx.lineWidth = 2;
    fctx.strokeRect(1, 1, W - 2, H - 2);
    fctx.restore();
  }

  private drawSleekCross(
    x: number,
    y: number,
    radius: number,
    armThick: number,
    alpha: number
  ): void {
    const fctx = this.ctx;
    fctx.save();
    fctx.translate(x, y);

    fctx.shadowColor = `rgba(34, 184, 96, ${(0.72 * alpha).toFixed(3)})`;
    fctx.shadowBlur = 6;

    fctx.fillStyle = `rgba(98, 228, 142, ${(0.95 * alpha).toFixed(3)})`;
    fctx.fillRect(-armThick / 2, -radius, armThick, radius * 2);
    fctx.fillRect(-radius, -armThick / 2, radius * 2, armThick);

    fctx.shadowBlur = 0;
    const innerR = radius * 0.68;
    const innerT = Math.max(1.2, armThick * 0.5);
    fctx.fillStyle = `rgba(236, 255, 242, ${(0.98 * alpha).toFixed(3)})`;
    fctx.fillRect(-innerT / 2, -innerR, innerT, innerR * 2);
    fctx.fillRect(-innerR, -innerT / 2, innerR * 2, innerT);

    fctx.restore();
  }

  private readonly handleResize = (size: Structs.Size): void => {
    if (this.isDestroyed) return;
    const nextW = Math.max(2, Math.floor(size.width));
    const nextH = Math.max(2, Math.floor(size.height));
    if (nextW === this.width && nextH === this.height) return;

    this.width = nextW;
    this.height = nextH;
    this.canvasTexture.setSize(nextW, nextH);
    this.canvasTexture.setFilter(Textures.FilterMode.LINEAR);
    this.image.setDisplaySize(nextW, nextH);
  };
}

function subdivideBolt(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  disp: number,
  depth: number
): Array<[number, number]> {
  if (depth <= 0) {
    return [
      [x0, y0],
      [x1, y1],
    ];
  }
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const offset = (Math.random() - 0.5) * 1.9 * disp;
  const mx = (x0 + x1) * 0.5 + nx * offset;
  const my = (y0 + y1) * 0.5 + ny * offset;

  const left = subdivideBolt(x0, y0, mx, my, disp * 0.54, depth - 1);
  const right = subdivideBolt(mx, my, x1, y1, disp * 0.54, depth - 1);
  return left.concat(right.slice(1));
}

function meleeEnvelope(elapsed: number, dur: number): number {
  if (elapsed < 0.04) return elapsed / 0.04;
  if (elapsed < 0.09) return 1;
  const t = (elapsed - 0.09) / Math.max(0.05, dur - 0.09);
  return Math.pow(Math.max(0, 1 - t), 2.0);
}

function zoneEnvelope(elapsed: number, dur: number): number {
  const p = elapsed / dur;
  if (p < 0.08) return p / 0.08;
  if (p < 0.22) return 1 - ((p - 0.08) / 0.14) * 0.62;
  if (p < 0.34) return 0.38 + ((p - 0.22) / 0.12) * 0.5;
  return 0.88 * Math.pow(Math.max(0, 1 - (p - 0.34) / 0.66), 2.1);
}

function healEnvelope(elapsed: number, dur: number): number {
  const p = elapsed / dur;
  if (p < 0.16) return p / 0.16;
  if (p < 0.44) return 1;
  return Math.pow(Math.max(0, 1 - (p - 0.44) / 0.56), 1.8);
}
