import Phaser, { GameObjects } from "phaser";
import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../schemas/MyRoomState";
import { SafeZone, SafeZoneState } from "../../schemas/SafeZone";


export class SafeZoneView {
  private readonly ringGraphics: Phaser.GameObjects.Graphics;
  private readonly overlayRT: Phaser.GameObjects.RenderTexture;
  private readonly cutoutGraphics: Phaser.GameObjects.Graphics;
  private readonly timerText: Phaser.GameObjects.Text;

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

  constructor(
    private readonly room: Room<MyRoomState>,
    private readonly scene: Phaser.Scene,
    private readonly worldWidth: number,
    private readonly worldHeight: number,
    world:GameObjects.Layer,
    ui:GameObjects.Layer,
    depth = 1000
  ) {
    this.overlayRT = scene.add
      .renderTexture(0, 0, worldWidth, worldHeight)
      .setOrigin(0, 0)
      .setDepth(depth);
    

    this.cutoutGraphics = scene.make.graphics({ x: 0, y: 0 }, false);

    this.ringGraphics = scene.add
      .graphics()
      .setDepth(depth + 1);

    this.timerText = scene.add
      .text(16, 50, "", {
        fontSize: "18px",
        color: "#f8fafc",
        backgroundColor: "#0f172a99",
        padding: { x: 8, y: 4 },
      })
      .setScrollFactor(0)
      .setDepth(depth + 2);
      world.add([this.ringGraphics,this.overlayRT]);
      ui.add(this.timerText);
      this.bindRoomState();
  }

  private bindRoomState(): void {
    const callbacks = Callbacks.get(this.room);
    let boundZone: SafeZone | null = null;

    const attachZoneListeners = (zone: SafeZone) => {
      if (!zone || boundZone === zone) return;
      boundZone = zone;

      this.initFromSnapshot(zone.x, zone.y, zone.Radius);
      this.changeNextZone(zone.nextX, zone.nextY, zone.targetRadius);
      this.changeTimer(zone.timer);

      callbacks.listen(zone, "x", (value: number) => {
        this.changePos(value, zone.y);
      });
      callbacks.listen(zone, "y", (value: number) => {
        this.changePos(zone.x, value);
      });
      callbacks.listen(zone, "Radius", (value: number) => {
        this.changeRadius(value);
      });
      callbacks.listen(zone, "nextX", (value: number) => {
        this.changeNextZone(value, zone.nextY, zone.targetRadius);
      });
      callbacks.listen(zone, "nextY", (value: number) => {
        this.changeNextZone(zone.nextX, value, zone.targetRadius);
      });
      callbacks.listen(zone, "targetRadius", (value: number) => {
        this.changeNextZone(zone.nextX, zone.nextY, value);
      });
      callbacks.listen(zone, "timer", (value: number) => {
        this.changeTimer(value);
      });
      callbacks.onChange(zone, () => {
        const nextState =
          zone.Radius > zone.targetRadius + 0.5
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
    }
    this.dirty = true;
  }

  public changeNextZone(nextX: number, nextY: number, targetRadius: number): void {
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
    this.timer = Math.max(0, timer);
    const sec = Math.ceil(this.timer);
    const label = this.state === SafeZoneState.SHRINKING ? "THU BO" : "CHỜ BO";
    this.timerText.setText(`${label}: ${sec}s`);
  }

  public update(deltaMs: number): void {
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

  private redraw(): void {
    // 1. Lớp phủ vùng nguy hiểm (khoét lỗ theo vùng an toàn hiện tại)
    this.overlayRT.clear();
    if (this.currentRadius > 0) {
      this.overlayRT.fill(0xdc2626, 0.22);

      this.cutoutGraphics.clear();
      this.cutoutGraphics.fillStyle(0xffffff, 1);
      this.cutoutGraphics.fillCircle(this.currentX, this.currentY, this.currentRadius);
      this.overlayRT.erase(this.cutoutGraphics);
    }

    // 2. Viền vùng đích + viền vùng hiện tại
    this.ringGraphics.clear();

    if (this.nextTargetRadius > 0) {
      this.ringGraphics.lineStyle(2, 0xf8fafc, 0.5);
      this.ringGraphics.strokeCircle(this.nextX, this.nextY, this.nextTargetRadius);
    }

    const ringColor = this.state === SafeZoneState.SHRINKING ? 0x38bdf8 : 0xe2e8f0;
    this.ringGraphics.lineStyle(6, ringColor, 0.25);
    this.ringGraphics.strokeCircle(this.currentX, this.currentY, this.currentRadius);

    this.ringGraphics.lineStyle(2.5, ringColor, 0.95);
    this.ringGraphics.strokeCircle(this.currentX, this.currentY, this.currentRadius);
  }

  public destroy(): void {
    this.ringGraphics.destroy();
    this.overlayRT.destroy();
    this.cutoutGraphics.destroy();
    this.timerText.destroy();
  }
}