import { Display, GameObjects, Scene, Scenes } from "phaser";
import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../schemas/MyRoomState";
import { SafeZone, SafeZoneState } from "../../schemas/SafeZone";

const PIXEL_FONT_STACK =
  '"Press Start 2P", "VT323", "Silkscreen", ui-monospace, monospace';

export class SafeZoneView {
  private static textureId = 0;

  private readonly overlayTextureKey: string;

  private readonly overlayTexture: NonNullable<
    ReturnType<Scene["textures"]["createCanvas"]>
  >;

  private readonly dangerOverlay: GameObjects.Image;
  private readonly ringGraphics: GameObjects.Graphics;
  private readonly timerText: GameObjects.Text;

  private currentX = 0;
  private currentY = 0;
  private currentRadius = 0;

  private targetX = 0;
  private targetY = 0;
  private targetRadius = 0;

  private nextX = 0;
  private nextY = 0;
  private nextTargetRadius = 0;

  private state: SafeZoneState = SafeZoneState.WAITING;
  private timer = 0;
  private dirty = true;
  private hasZoneData = false; // ← NEW: chỉ vẽ khi đã có dữ liệu thật
  private isDestroyed = false;

  constructor(
    private readonly room: Room<MyRoomState>,
    private readonly scene: Scene,
    private readonly worldWidth: number,
    private readonly worldHeight: number,
    world: GameObjects.Layer,
    ui: GameObjects.Layer,
    depth = 1000
  ) {
    this.overlayTextureKey = `safe-zone-overlay-${SafeZoneView.textureId++}`;

    const texture = scene.textures.createCanvas(
      this.overlayTextureKey,
      worldWidth,
      worldHeight
    );
    if (!texture) {
      throw new Error("Cannot create SafeZone CanvasTexture");
    }
    this.overlayTexture = texture;

    this.dangerOverlay = scene.add
      .image(0, 0, this.overlayTextureKey)
      .setOrigin(0, 0)
      .setDepth(depth);

    this.ringGraphics = scene.add.graphics().setDepth(depth + 1);

    this.timerText = scene.add
      .text(16, 50, "", {
        fontSize: "16px",
        color: "#f8fafc",
        fontFamily: PIXEL_FONT_STACK,
        backgroundColor: "#0f172acc",
        padding: { x: 8, y: 5 },
        resolution: 1,
      })
      .setScrollFactor(0)
      .setDepth(depth + 2);
    this.timerText.setShadow(2, 2, "#020617", 0, true, true);

    // Chỉ add MỘT lần (trước đây bị trùng lặp)
    world.add([this.dangerOverlay, this.ringGraphics]);
    ui.add(this.timerText);

    this.bindRoomState();
    scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  private redraw(): void {
    const ctx = this.overlayTexture.getContext();
    const r = Math.max(0, this.currentRadius);

    // 1. Xóa sạch canvas
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, this.worldWidth, this.worldHeight);

    // 2. Chưa có dữ liệu vùng an toàn → KHÔNG phủ đỏ gì cả
    if (!this.hasZoneData || r <= 0.5) {
      this.overlayTexture.refresh();
      this.ringGraphics.clear();
      return;
    }

    // 3. Phủ vùng nguy hiểm (đỏ nhạt)
    ctx.fillStyle = "rgba(38, 165, 220, 0.45)";
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);

    // 4. KHOÉT vùng an toàn — phải dùng alpha = 1 để xóa hoàn toàn!
    //    (Trước đây fillStyle vẫn là 0.22 → chỉ xóa được 22% màu đỏ)
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, 1)"; // ← FULL ALPHA = FULL ERASE
    ctx.beginPath();
    ctx.arc(this.currentX, this.currentY, r, 0, Math.PI * 2);
    ctx.fill();

    // 5. Trả composite về mặc định
    ctx.globalCompositeOperation = "source-over";

    // 6. Cập nhật texture lên GPU (bắt buộc cho WebGL)
    this.overlayTexture.refresh();

    // 7. Vẽ vòng dự báo + vòng hiện tại
    this.ringGraphics.clear();

    if (this.nextTargetRadius > 0) {
      this.ringGraphics.lineStyle(2, 0xf8fafc, 0.55);
      this.ringGraphics.strokeCircle(
        this.nextX,
        this.nextY,
        this.nextTargetRadius
      );
    }

    const ringColor =
      this.state === SafeZoneState.SHRINKING ? 0x38bdf8 : 0xe2e8f0;

    this.ringGraphics.lineStyle(6, ringColor, 0.28);
    this.ringGraphics.strokeCircle(this.currentX, this.currentY, r);

    this.ringGraphics.lineStyle(3, ringColor, 0.95);
    this.ringGraphics.strokeCircle(this.currentX, this.currentY, r);
  }

  private bindRoomState(): void {
    const callbacks = Callbacks.get(this.room);
    let boundZone: SafeZone | null = null;

    const attachZoneListeners = (zone: SafeZone) => {
      if (!zone || boundZone === zone) return;
      boundZone = zone;

      const radius =
        zone.Radius ?? (zone as unknown as { radius?: number }).radius ?? 0;

      this.initFromSnapshot(zone.x, zone.y, radius);
      this.changeNextZone(zone.nextX, zone.nextY, zone.targetRadius);
      this.changeTimer(zone.timer);

      callbacks.listen(zone, "x", (value: number) =>
        this.changePos(value, zone.y)
      );
      callbacks.listen(zone, "y", (value: number) =>
        this.changePos(zone.x, value)
      );
      callbacks.listen(zone, "Radius", (value: number) =>
        this.changeRadius(value)
      );
      callbacks.listen(zone, "nextX", (value: number) =>
        this.changeNextZone(value, zone.nextY, zone.targetRadius)
      );
      callbacks.listen(zone, "nextY", (value: number) =>
        this.changeNextZone(zone.nextX, value, zone.targetRadius)
      );
      callbacks.listen(zone, "targetRadius", (value: number) =>
        this.changeNextZone(zone.nextX, zone.nextY, value)
      );
      callbacks.listen(zone, "timer", (value: number) =>
        this.changeTimer(value)
      );
      callbacks.onChange(zone, () => {
        const r = zone.Radius ?? radius;
        const nextState =
          r > zone.targetRadius + 0.5
            ? SafeZoneState.SHRINKING
            : SafeZoneState.WAITING;
        this.changeState(nextState);
      });
    };

    if (this.room.state?.safeZone) {
      attachZoneListeners(this.room.state.safeZone);
    }
    if (this.room.state) {
      callbacks.listen(this.room.state, "safeZone", (zone: SafeZone) => {
        attachZoneListeners(zone);
      });
    }
  }

  public initFromSnapshot(x: number, y: number, radius: number): void {
    this.currentX = this.targetX = x;
    this.currentY = this.targetY = y;
    this.currentRadius = this.targetRadius = radius;

    // Chỉ đánh dấu "có dữ liệu" khi bán kính thực sự > 0
    if (radius > 0.5) {
      this.hasZoneData = true;
    }
    this.dirty = true;
  }

  public changePos(x: number, y: number): void {
    this.targetX = x;
    this.targetY = y;
    if (this.currentRadius === 0 && this.targetRadius > 0) {
      this.currentX = x;
      this.currentY = y;
    }
    this.dirty = true;
  }

  public changeRadius(radius: number): void {
    this.targetRadius = radius;
    if (this.currentRadius === 0 && radius > 0) {
      this.currentRadius = radius;
      this.hasZoneData = true;
    }
    if (radius > 0.5) {
      this.hasZoneData = true;
    }
    this.dirty = true;
  }

  public changeNextZone(
    nextX: number,
    nextY: number,
    targetRadius: number
  ): void {
    this.nextX = nextX;
    this.nextY = nextY;
    this.nextTargetRadius = targetRadius;
    this.dirty = true;
  }

  public changeState(state: SafeZoneState): void {
    this.state = state;
    this.dirty = true;
  }

  public changeTimer(timer: number): void {
    if (this.isDestroyed || !this.timerText.scene) return;
    this.timer = Math.max(0, timer);
    const sec = Math.ceil(this.timer);
    const label = this.state === SafeZoneState.SHRINKING ? "THU BO" : "CHỜ BO";
    this.timerText.setText(`${label}: ${sec}s`);
  }

  public update(deltaMs: number): void {
    if (this.isDestroyed) return;

    const factor = 1 - Math.exp(-deltaMs * 0.015);
    const prevX = this.currentX;
    const prevY = this.currentY;
    const prevR = this.currentRadius;

    this.currentX += (this.targetX - this.currentX) * factor;
    this.currentY += (this.targetY - this.currentY) * factor;
    this.currentRadius += (this.targetRadius - this.currentRadius) * factor;

    if (
      this.dirty ||
      Math.abs(this.currentX - prevX) > 0.1 ||
      Math.abs(this.currentY - prevY) > 0.1 ||
      Math.abs(this.currentRadius - prevR) > 0.1
    ) {
      this.redraw();
      this.dirty = false;
    }
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);
    this.dangerOverlay.destroy();
    this.ringGraphics.destroy();
    this.timerText.destroy();
    this.scene.textures.remove(this.overlayTextureKey);
  }
}