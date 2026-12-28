import { GameObjects, Scene, Structs,Math as PhaserMath, Scenes } from "phaser";

export interface ScreenVignetteOptions {
  depth?: number;
  maxAlpha?: number;
  layer?: GameObjects.Layer;
}

export class ScreenVignette {
  private readonly scene: Scene;
  private readonly image: GameObjects.Image;
  private readonly textureKey = '__screen_vignette_white__';
  private readonly maxAlpha: number;
  private readonly onResizeBound: (gameSize: Structs.Size) => void;
  private isDestroyed = false;

  constructor(scene: Scene, options: ScreenVignetteOptions) {
    this.scene = scene;
    this.maxAlpha = options.maxAlpha ?? 0.85;

    this.ensureWhiteTexture();

    this.image = this.scene.add
    .image(0, 0, this.textureKey)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setAlpha(0)
    .setDisplaySize(this.scene.scale.width, this.scene.scale.height);
    this.image.setVisible(false);

    if (options.layer) {
        options.layer.add(this.image);
    } else {
      this.image.setDepth(options.depth ?? 1000);
    }

    this.onResizeBound = (gameSize: Structs.Size) => {
      if (this.isDestroyed || !this.image.scene) return;
      this.image.setDisplaySize(gameSize.width, gameSize.height);
    };

    this.scene.scale.on('resize', this.onResizeBound);
    this.scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);
  }
 
  public show(intensity = 1, tint = 0xff0000, duration = 80, autoHideDuration = 0): void {
    if (this.isDestroyed) return;
    this.image.setVisible(true);
    this.image.setTint(tint);
    const targetAlpha = PhaserMath.Clamp(intensity, 0, 1) * this.maxAlpha;

    this.scene.tweens.killTweensOf(this.image);
    this.scene.tweens.add({
      targets: this.image,
      alpha: targetAlpha,
      duration,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (autoHideDuration > 0 && !this.isDestroyed) {
          this.scene.time.delayedCall(autoHideDuration, () => this.hide());
        }
      },
    });
  }

  public hide(duration = 400): void {
    if (this.isDestroyed) return;
    
    this.scene.tweens.killTweensOf(this.image);
    this.scene.tweens.add({
      targets: this.image,
      alpha: 0,
      duration,
      ease: 'Quad.easeIn',
      onComplete: () => {
      if (!this.isDestroyed && this.image.alpha === 0) {
        this.image.clearTint();
        this.image.setVisible(false);
      }}
    });
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.scene.scale.off('resize', this.onResizeBound);
    this.scene.tweens.killTweensOf(this.image);
    this.image.destroy();
  }

  private ensureWhiteTexture(): void {
    if (this.scene.textures.exists(this.textureKey)) return;

    const size = 512;
    const canvasTexture = this.scene.textures.createCanvas(this.textureKey, size, size);
    if (!canvasTexture) return;

    const ctx = canvasTexture.getContext();
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.25,
      size / 2,
      size / 2,
      size * 0.72
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 1)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    canvasTexture.refresh();
  }
}