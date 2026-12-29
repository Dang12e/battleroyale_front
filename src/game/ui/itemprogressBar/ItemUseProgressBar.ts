
import {
  GameObjects,
  Math as PhaserMath,
  Scene
} from 'phaser';

export interface ItemProgressBarConfig {
  scene: Scene;
  layer: GameObjects.Layer | GameObjects.Container;
  textureKey?: string;

  duration?: number;
  size?: number;

  fillDirection?: 'cw' | 'ccw';
  fillColor?: number;
  fillAlpha?: number;
}

export class ItemProgressBar {
  private readonly scene: Scene;
  private readonly container: GameObjects.Container;

  private readonly icon: GameObjects.Image;
  private readonly bg: GameObjects.Graphics;
  private readonly fill: GameObjects.Graphics;

  private readonly size: number;
  private readonly fillDirection: 'cw' | 'ccw';

  private readonly fillColor: number;
  private readonly fillAlpha: number;

  private duration: number;
  private elapsed = 0;
  private isRunning = false;

  constructor(config: ItemProgressBarConfig) {
    this.scene = config.scene;

    this.size = config.size ?? 16;
    this.duration = Math.max(1, config.duration ?? 1000);

    this.fillDirection = config.fillDirection ?? 'cw';
    this.fillColor = config.fillColor ?? 0xffd979;
    this.fillAlpha = config.fillAlpha ?? 0.6;

    this.container = this.scene.add.container(0, 0);
    this.container.setVisible(false);

    const half = this.size / 2;

    // Background
    this.bg = this.scene.add.graphics();

    this.bg.fillStyle(0x1d1411, 0.88);
    this.bg.fillRect(
      -half - 4,
      -half - 4,
      this.size + 8,
      this.size + 8
    );
    this.bg.lineStyle(2, 0xd8a63c, 1);
    this.bg.strokeRect(
      -half - 4,
      -half - 4,
      this.size + 8,
      this.size + 8
    );

    // Icon
    this.icon = this.scene.add.image(
      0,
      0,
      config.textureKey ?? '__MISSING'
    );

    this.icon.setDisplaySize(this.size, this.size);

    // Progress fill
    this.fill = this.scene.add.graphics();

    this.container.add([
      this.bg,
      this.icon,
      this.fill
    ]);

    config.layer.add(this.container);
  }

  public show(textureKey: string, durationS?: number): void {
    if (this.scene.textures.exists(textureKey)) {
      this.icon.setTexture(textureKey);
      this.icon.setDisplaySize(this.size, this.size);
    }

    if (typeof durationS === 'number' && durationS > 0) {
      this.duration = durationS * 1000;
    }

    this.elapsed = 0;
    this.isRunning = true;

    this.drawProgress(0);

    this.container.setVisible(true);
  }

  public hide(): void {
    this.isRunning = false;
    this.elapsed = 0;

    this.fill.clear();
    this.container.setVisible(false);
  }

  public update(delta: number): void {
    if (!this.isRunning) return;

    this.elapsed += delta;

    const progress = PhaserMath.Clamp(
      this.elapsed / this.duration,
      0,
      1
    );

    this.drawProgress(progress);

    if (progress >= 1) {
      this.isRunning = false;
    }
  }

  public setPosition(x: number, y: number): void {
    this.container.setPosition(x, y);
  }

  public destroy(): void {
    this.container.destroy(true);
  }

  private drawProgress(progress: number): void {
    this.fill.clear();

    if (progress <= 0) return;

    const startAngle = -Math.PI / 2;
    const sweep = Math.PI * 2 * progress;

    const anticlockwise = this.fillDirection === 'ccw';

    const endAngle = anticlockwise
      ? startAngle - sweep
      : startAngle + sweep;

    const radius = this.size * 0.9;

    this.fill.fillStyle(
      this.fillColor,
      this.fillAlpha
    );

    this.fill.beginPath();

    this.fill.moveTo(0, 0);

    this.fill.arc(
      0,
      0,
      radius,
      startAngle,
      endAngle,
      anticlockwise
    );

    this.fill.closePath();
    this.fill.fillPath();
  }
}
