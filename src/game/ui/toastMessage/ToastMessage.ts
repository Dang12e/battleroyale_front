
import {
  GameObjects,
  Scene,
  Time,
  Tweens,
  Scale,
  Structs,
} from "phaser";

export interface ToastMessageOptions {
  parent?: GameObjects.Layer | GameObjects.Container;
  durationMs?: number;
}

export class ToastMessage {
  private readonly container: GameObjects.Container;
  private readonly background: GameObjects.Rectangle;
  private readonly label: GameObjects.Text;

  private readonly durationMs: number;

  private hideTimer?: Time.TimerEvent;
  private tween?: Tweens.Tween;

  private isShowing = false;
  private isDestroyed = false;

  private readonly handleResize = (size: Structs.Size): void => {
    this.container.setX(size.width / 2);
  };

  constructor(
    private readonly scene: Scene,
    options: ToastMessageOptions = {}
  ) {
    this.durationMs = options.durationMs ?? 2200;

    this.background = scene.add.rectangle(
      0, 0, 1, 1, 0x1d1411, 0.94
    ).setStrokeStyle(2, 0xffd979, 1);

    this.label = scene.add.text(0, 0, "", {
      fontFamily: '"Be Vietnam Pro", system-ui, -apple-system, sans-serif',
      fontSize: "14px",
      fontStyle: "bold",
      color: "#fffcf5",
      resolution: 2,
    }).setOrigin(0.5);

    this.container = scene.add.container(
      scene.scale.width / 2,
      34,
      [this.background, this.label]
    )
      .setScrollFactor(0)
      .setDepth(850)
      .setAlpha(0)
      .setScale(0.96);

    if (options.parent) {
      options.parent.add(this.container);
    }

    scene.scale.on(
      Scale.Events.RESIZE,
      this.handleResize,
      this
    );
  }

  public show(message: string): void {
    if (this.isDestroyed) return;

    this.clearAnimation();

    this.label.setText(message);

    this.background.setSize(
      this.label.width + 28,
      this.label.height + 16
    );

    this.container
      .setPosition(this.scene.scale.width / 2, 34)
      .setAlpha(0)
      .setScale(0.96);

    this.isShowing = true;

    this.tween = this.scene.tweens.add({
      targets: this.container,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      y: 42,
      duration: 140,
      ease: "Cubic.easeOut",
    });

    this.hideTimer = this.scene.time.delayedCall(
      this.durationMs,
      () => this.hide()
    );
  }

  public hide(): void {
    if (this.isDestroyed || !this.isShowing) return;

    this.hideTimer?.remove(false);
    this.hideTimer = undefined;

    this.tween?.stop();
    this.tween = undefined;

    this.tween = this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      y: this.container.y - 6,
      duration: 160,
      onComplete: () => {
        this.isShowing = false;
        this.tween = undefined;
      },
    });
  }

  public destroy(): void {
    if (this.isDestroyed) return;

    this.isDestroyed = true;
    this.clearAnimation();

    this.scene.scale.off(
      Scale.Events.RESIZE,
      this.handleResize,
      this
    );

    this.container.destroy(true);
  }

  private clearAnimation(): void {
    this.hideTimer?.remove(false);
    this.hideTimer = undefined;

    this.tween?.stop();
    this.tween = undefined;
  }
}
