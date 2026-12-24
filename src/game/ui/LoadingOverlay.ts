import { GameObjects, Scale, Scene, Scenes, Structs, Tweens } from "phaser";

export interface LoadingOverlayOptions {
  text?: string;
  subText?: string;
  backgroundColor?: number;
  backgroundAlpha?: number;
  depth?: number;
  blockInput?: boolean;
}

export class LoadingOverlay {
  public readonly container: GameObjects.Container;

  private readonly scene: Scene;
  private readonly uiLayer: GameObjects.Layer;
  private readonly blocker: GameObjects.Rectangle;
  private readonly backdrop: GameObjects.Rectangle;
  private readonly spinner: GameObjects.Arc;
  private readonly titleText: GameObjects.Text;
  private readonly statusText: GameObjects.Text;
  private readonly blockInput: boolean;

  private spinnerTween?: Tweens.Tween;
  private isVisible = false;

  constructor(
    scene: Scene,
    uiLayer: GameObjects.Layer,
    options: LoadingOverlayOptions = {}
  ) {
    this.scene = scene;
    this.uiLayer = uiLayer;
    this.blockInput = options.blockInput ?? true;

    const { width, height } = scene.scale;
    const bgColor = options.backgroundColor ?? 0x0b0f17;
    const bgAlpha = options.backgroundAlpha ?? 0.85;

    this.container = scene.add.container(0, 0);
    this.container.setScrollFactor(0);
    this.container.setDepth(options.depth ?? 1000);

    // Chặn click/pointer xuyên xuống world khi đang loading
    this.blocker = scene.add
      .rectangle(0, 0, width, height, 0x000000, 0.001)
      .setOrigin(0, 0)
      .setScrollFactor(0);

    if (this.blockInput) {
      this.blocker.setInteractive();
    }

    // Nền phủ
    this.backdrop = scene.add
      .rectangle(0, 0, width, height, bgColor, bgAlpha)
      .setOrigin(0, 0)
      .setScrollFactor(0);

    // Spinner đơn giản (không cần texture ngoài)
    this.spinner = scene.add
      .arc(width / 2, height / 2 - 36, 22, 0, 270, false, 0x38bdf8, 1)
      .setScrollFactor(0);

    // Tiêu đề chính
    this.titleText = scene.add
      .text(width / 2, height / 2 + 12, options.text ?? "Building world...", {
        fontFamily: "monospace, sans-serif",
        fontSize: "22px",
        color: "#f8fafc",
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    // Dòng phụ (ví dụ: chờ server / đồng bộ player)
    this.statusText = scene.add
      .text(width / 2, height / 2 + 42, options.subText ?? "", {
        fontFamily: "monospace, sans-serif",
        fontSize: "14px",
        color: "#94a3b8",
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    this.container.add([
      this.blocker,
      this.backdrop,
      this.spinner,
      this.titleText,
      this.statusText,
    ]);

    // Thêm thẳng vào layer UI được truyền vào
    this.uiLayer.add(this.container);

    // Mặc định ẩn; gọi show() hoặc setVisible(true) khi vào pha loading
    this.setVisible(false);

    // Tự resize nếu đổi kích thước màn hình
    scene.scale.on(Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  public show(text?: string, subText?: string): this {
    if (text !== undefined) this.titleText.setText(text);
    if (subText !== undefined) this.statusText.setText(subText);
    this.setVisible(true);
    return this;
  }

  public hide(fadeDuration = 180): this {
    if (!this.isVisible) return this;

    this.isVisible = false;
    this.scene.tweens.killTweensOf(this.container);

    if (fadeDuration <= 0) {
      this.container.setVisible(false);
      this.container.setAlpha(0);
      this.stopSpinner();
      return this;
    }

    this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      duration: fadeDuration,
      ease: "Power2",
      onComplete: () => {
        this.container.setVisible(false);
        this.stopSpinner();
      },
    });

    return this;
  }

  public setStatus(text: string, subText?: string): this {
    this.titleText.setText(text);
    if (subText !== undefined) {
      this.statusText.setText(subText);
    }
    return this;
  }

  public setVisible(visible: boolean): this {
    this.isVisible = visible;
    this.scene.tweens.killTweensOf(this.container);
    this.container.setVisible(visible);
    this.container.setAlpha(visible ? 1 : 0);

    if (visible) {
      this.startSpinner();
    } else {
      this.stopSpinner();
    }
    return this;
  }

  private startSpinner(): void {
    this.stopSpinner();
    this.spinner.setAngle(0);
    this.spinnerTween = this.scene.tweens.add({
      targets: this.spinner,
      angle: 360,
      duration: 900,
      repeat: -1,
      ease: "Linear",
    });
  }

  private stopSpinner(): void {
    this.spinnerTween?.stop();
    this.spinnerTween = undefined;
  }

  private handleResize(gameSize: Structs.Size): void {
    const { width, height } = gameSize;
    this.blocker.setSize(width, height);
    this.backdrop.setSize(width, height);
    this.spinner.setPosition(width / 2, height / 2 - 36);
    this.titleText.setPosition(width / 2, height / 2 + 12);
    this.statusText.setPosition(width / 2, height / 2 + 42);
  }

  public destroy(): void {
    this.scene.scale.off(Scale.Events.RESIZE, this.handleResize, this);
    this.stopSpinner();
    this.container.destroy(true);
  }
}