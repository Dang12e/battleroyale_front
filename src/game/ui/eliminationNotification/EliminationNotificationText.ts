
import {
  GameObjects,
  Scene,
  Tweens,
} from "phaser";
import { NotificationPreset } from "./NotificationPreset";



const FADE_OUT_MS = 350;

export class EliminationNotificationText {
  private readonly container: GameObjects.Container;

  private readonly background: GameObjects.Rectangle;
  private readonly leftAccent: GameObjects.Rectangle;
  private readonly rightAccent: GameObjects.Rectangle;
  private readonly bottomLine: GameObjects.Rectangle;

  private readonly titleText: GameObjects.Text;
  private readonly subText: GameObjects.Text;
  private readonly timerBar: GameObjects.Rectangle;

  private fadeTween?: Tweens.Tween;
  private timerTween?: Tweens.Tween;

  private showVersion = 0;

  constructor(
    private readonly scene: Scene,
    parent?: GameObjects.Layer | GameObjects.Container,
    depth = 900
  ) {
    this.container = scene.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(depth)
      .setVisible(false);

    this.background = scene.add.rectangle(
      0, 0, 220, 44, 0x1c0d10, 1
    )
      .setOrigin(0.5)
      .setStrokeStyle(1.5, 0xc96b74, 0.48);

    this.leftAccent = scene.add.rectangle(
      0, 0, 3, 44, 0xa84650, 0.55
    ).setOrigin(0.5);

    this.rightAccent = scene.add.rectangle(
      0, 0, 3, 44, 0xa84650, 0.55
    ).setOrigin(0.5);

    this.titleText = scene.add.text(0, -8, "", {
      fontFamily: '"Be Vietnam Pro", system-ui, -apple-system, sans-serif',
      fontSize: "14px",
      fontStyle: "bold",
      color: "#fffcf5",
      stroke: "#1d1411",
      strokeThickness: 2,
      align: "center",
      resolution: 2,
    }).setOrigin(0.5);

    this.subText = scene.add.text(0, 9, "", {
      fontFamily: '"Be Vietnam Pro", system-ui, -apple-system, sans-serif',
      fontSize: "12px",
      color: "#ffd979",
      align: "center",
      resolution: 2,
    }).setOrigin(0.5);

    this.bottomLine = scene.add.rectangle(
      0, 18, 208, 3, 0x2f211b, 0.9
    ).setOrigin(0.5);

    this.timerBar = scene.add.rectangle(
      -104, 18, 208, 3, 0xffd979, 0.95
    ).setOrigin(0, 0.5);

    this.container.add([
      this.background,
      this.leftAccent,
      this.rightAccent,
      this.bottomLine,
      this.titleText,
      this.subText,
      this.timerBar,
    ]);

    if (parent) {
      parent.add(this.container);
    } else {
      scene.add.existing(this.container);
    }
  }

  public show(
    title: string,
    subtitle: string,
    preset: NotificationPreset,
    durationMs = 5000
  ): void {
    // Vô hiệu hóa callback của lần hiển thị trước.
    const version = ++this.showVersion;

    this.fadeTween?.stop();
    this.timerTween?.stop();

    durationMs = Math.max(FADE_OUT_MS, durationMs);

    this.titleText
      .setText(title)
      .setFontSize(preset.titleFontSize)
      .setY(preset.titleY)
      .setColor(preset.titleColor)
      .setStroke("#1d1411", preset.titleStrokeThickness);

    this.subText
      .setText(subtitle)
      .setFontSize(preset.subFontSize)
      .setY(preset.subY)
      .setColor(preset.subColor);

    const maxWidth = Math.max(120, this.scene.scale.width - 48);

    const width = Math.min(
      maxWidth,
      Math.max(
        preset.bannerMinWidth,
        Math.ceil(Math.max(this.titleText.width, this.subText.width) + 44)
      )
    );

    const height = preset.bannerHeight;

    this.container
      .setPosition(this.scene.scale.width / 2, preset.bannerY)
      .setVisible(true)
      .setAlpha(1);

    this.background
      .setSize(width, height)
      .setFillStyle(preset.bgColor, preset.bgAlpha)
      .setStrokeStyle(1.5, preset.strokeColor, preset.strokeAlpha);

    this.leftAccent
      .setPosition(-width / 2 + preset.accentWidth / 2, 0)
      .setSize(preset.accentWidth, height)
      .setFillStyle(preset.accentColor, preset.accentAlpha);

    this.rightAccent
      .setPosition(width / 2 - preset.accentWidth / 2, 0)
      .setSize(preset.accentWidth, height)
      .setFillStyle(preset.accentColor, preset.accentAlpha);

    this.bottomLine
      .setPosition(0, height / 2 - 5)
      .setSize(width - 12, 3);

    this.timerBar
      .setPosition(-width / 2 + 6, height / 2 - 5)
      .setSize(width - 12, 3)
      .setFillStyle(preset.barColor, preset.barAlpha)
      .setScale(1, 1);

    // Thanh thời gian chạy về 0.
    this.timerTween = this.scene.tweens.add({
      targets: this.timerBar,
      scaleX: 0,
      duration: durationMs,
      ease: "Linear",
    });

    // Tự mờ dần và ẩn sau durationMs.
    this.fadeTween = this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      delay: durationMs - FADE_OUT_MS,
      duration: FADE_OUT_MS,
      ease: "Cubic.easeIn",

      onComplete: () => {
        if (version !== this.showVersion) return;

        this.container.setVisible(false);
      },
    });
  }

  public destroy(): void {
    ++this.showVersion;

    this.fadeTween?.stop();
    this.timerTween?.stop();

    this.container.destroy(true);
  }
}
