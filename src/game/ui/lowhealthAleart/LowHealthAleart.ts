import { GameObjects, Scale, Scene, Scenes, Structs } from "phaser";

export class LowHealthAlert {
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: GameObjects.Image;
  private readonly heart: GameObjects.Text;

  private isVisible = false;
  private isDestroyed = false;
  private beatPhase = 0;

  constructor(
    private readonly scene: Scene,
    parent?: GameObjects.Layer | GameObjects.Container
  ) {
    this.texture = scene.textures.createCanvas(
      `low-health-${scene.sys.settings.key}-${Date.now()}`,
      scene.scale.width,
      scene.scale.height
    )!;

    this.ctx = this.texture.getContext();

    this.image = scene.add.image(0, 0, this.texture.key)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(850)
      .setVisible(false);

    this.heart = scene.add.text(246, 25, "♥", {
      fontFamily: "monospace",
      fontSize: "14px",
      fontStyle: "bold",
      color: "#ff6b78",
      stroke: "#26060a",
      strokeThickness: 3,
    })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(851)
      .setVisible(false);

    if (parent) {
      parent.add([this.image, this.heart]);
    }

    this.redraw(scene.scale.width, scene.scale.height);

    scene.scale.on(Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  public show(): void {
    if (this.isDestroyed || this.isVisible) return;

    this.isVisible = true;
    this.beatPhase = 0;

    this.image.setVisible(true);
    this.heart.setVisible(true);
  }

  public hide(): void {
    if (this.isDestroyed || !this.isVisible) return;

    this.isVisible = false;

    this.image.setVisible(false);
    this.heart.setVisible(false);
  }

  public update(deltaMs: number): void {
    if (this.isDestroyed || !this.isVisible) return;

    this.beatPhase = (
      this.beatPhase + Math.max(0, deltaMs) / 1000 * 1.8
    ) % 1;

    const pulse = (Math.sin(this.beatPhase * Math.PI * 2) + 1) / 2;

    this.image.setAlpha(0.25 + pulse * 0.55);

    this.heart
      .setScale(0.9 + pulse * 0.3)
      .setAlpha(0.65 + pulse * 0.35);
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.scene.scale.off(Scale.Events.RESIZE, this.handleResize, this);
    this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);

    this.image.destroy();
    this.heart.destroy();

    this.scene.textures.remove(this.texture.key);
  }

  private readonly handleResize = (size: Structs.Size): void => {
    this.redraw(size.width, size.height);
  };

  private redraw(width: number, height: number): void {
    this.texture.setSize(width, height);

    this.ctx.clearRect(0, 0, width, height);

    this.ctx.strokeStyle = "#d63a48";
    this.ctx.lineWidth = 12;
    this.ctx.globalAlpha = 0.8;

    this.ctx.strokeRect(6, 6, width - 12, height - 12);

    this.ctx.globalAlpha = 1;

    this.texture.refresh();
  }
}