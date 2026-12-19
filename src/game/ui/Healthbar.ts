import { GameObjects, Math as PhaserMath } from "phaser";

export class HealthBar extends GameObjects.Container {
  private bar: Phaser.GameObjects.Graphics;
  private barWidth: number;
  private barHeight: number;
  private value: number;
  private maxValue: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    barHeight: number,
    maxValue: number
  ) {
    super(scene, x, y);
    this.barWidth = width;
    this.barHeight = barHeight;
    this.maxValue = Math.max(1, maxValue);
    this.value = this.maxValue;

    this.bar = new GameObjects.Graphics(scene);
    this.add(this.bar);
    this.draw();
  }

  public setHealth(newValue: number): void {
    this.value = PhaserMath.Clamp(newValue, 0, this.maxValue);
    this.draw();
  }

  public setMaxHealth(newMax: number): void {
    this.maxValue = Math.max(1, newMax);
    this.value = PhaserMath.Clamp(this.value, 0, this.maxValue);
    this.draw();
  }

  public getHealth(): number {
    return this.value;
  }

  public getMaxHealth(): number {
    return this.maxValue;
  }

  private draw(): void {
    this.bar.clear();

    const offsetX = -this.barWidth / 2;
    this.bar.fillStyle(0x000000, 0.8);
    this.bar.fillRect(offsetX - 1, -1, this.barWidth + 2, this.barHeight + 2);

    const percent = this.value / this.maxValue;
    const currentBarWidth = Math.floor(this.barWidth * percent);

    const color = percent > 0.5 ? 0x22c55e : percent > 0.25 ? 0xf59e0b : 0xef4444;
    this.bar.fillStyle(color, 1);
    this.bar.fillRect(offsetX, 0, currentBarWidth, this.barHeight);
  }
}
