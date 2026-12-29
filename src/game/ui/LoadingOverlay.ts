import { GameObjects, Scale, Scene, Scenes, Structs, Time, Tweens } from "phaser";

export interface LoadingOverlayOptions {
  text?: string;
  subText?: string;
  backgroundColor?: number;
  backgroundAlpha?: number;
  borderColor?: number;
  accentColor?: number;
  depth?: number;
  blockInput?: boolean;
  pixelSize?: number;
  showProgressBar?: boolean;
}

export class LoadingOverlay {
  public readonly container: GameObjects.Container;

  private readonly scene: Scene;
  private readonly uiLayer: GameObjects.Layer;
  private readonly blocker: GameObjects.Rectangle;
  private readonly backdrop: GameObjects.Graphics;
  private readonly frame: GameObjects.Graphics;
  private readonly spinner: GameObjects.Graphics;
  private readonly progressTrack?: GameObjects.Graphics;
  private readonly progressFill?: GameObjects.Graphics;
  private readonly titleText: GameObjects.Text;
  private readonly statusText: GameObjects.Text;
  private readonly blockInput: boolean;

  private readonly bgColor: number;
  private readonly bgAlpha: number;
  private readonly borderColor: number;
  private readonly accentColor: number;
  private readonly pixelSize: number;

  private spinnerTimer?: Time.TimerEvent;
  private spinnerStep = 0;
  private progress = 0;
  private isVisible = false;

  private static readonly SPINNER_FRAMES: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [[0, -2], [1, -2], [2, -1]],
    [[2, -1], [2, 0], [2, 1]],
    [[2, 1], [1, 2], [0, 2]],
    [[0, 2], [-1, 2], [-2, 1]],
    [[-2, 1], [-2, 0], [-2, -1]],
    [[-2, -1], [-1, -2], [0, -2]],
  ];

  constructor(
    scene: Scene,
    uiLayer: GameObjects.Layer,
    options: LoadingOverlayOptions = {}
  ) {
    this.scene = scene;
    this.uiLayer = uiLayer;
    this.blockInput = options.blockInput ?? true;

    const { width, height } = scene.scale;
    this.bgColor = options.backgroundColor ?? 0x1d1411;
    this.bgAlpha = options.backgroundAlpha ?? 0.92;
    this.borderColor = options.borderColor ?? 0x291d19;
    this.accentColor = options.accentColor ?? 0x8b0d26;
    this.pixelSize = Math.max(2, options.pixelSize ?? 4);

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

    // Nền lưới pixel + dither nhẹ
    this.backdrop = scene.add.graphics().setScrollFactor(0);

    // Khung hộp thoại retro (double-step pixel border)
    this.frame = scene.add.graphics().setScrollFactor(0);

    // Spinner dạng cụm ô vuông xoay rời rạc theo từng bước
    this.spinner = scene.add.graphics().setScrollFactor(0);

    // Thanh tiến trình pixel tùy chọn
    if (options.showProgressBar ?? true) {
      this.progressTrack = scene.add.graphics().setScrollFactor(0);
      this.progressFill = scene.add.graphics().setScrollFactor(0);
    }

    const fontStack =
      '"Be Vietnam Pro", system-ui, -apple-system, sans-serif';

    // Tiêu đề chính
    this.titleText = scene.add
      .text(width / 2, height / 2 + 8, options.text ?? "ĐANG TẢI BẢN ĐỒ...", {
        fontFamily: fontStack,
        fontSize: "18px",
        fontStyle: "bold",
        color: "#291d19",
        resolution: 2,
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    // Dòng phụ
    this.statusText = scene.add
      .text(width / 2, height / 2 + 38, options.subText ?? "", {
        fontFamily: fontStack,
        fontSize: "13px",
        color: "#5a473c",
        resolution: 2,
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    const children: GameObjects.GameObject[] = [
      this.blocker,
      this.backdrop,
      this.frame,
      this.spinner,
    ];

    if (this.progressTrack && this.progressFill) {
      children.push(this.progressTrack, this.progressFill);
    }

    children.push(this.titleText, this.statusText);
    this.container.add(children);

    this.uiLayer.add(this.container);

    this.redrawLayout(width, height);
    this.setVisible(false);

    scene.scale.on(Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  public show(text?: string, subText?: string): this {
    if (text !== undefined) this.titleText.setText(text);
    if (subText !== undefined) this.statusText.setText(subText);
    this.setVisible(true);
    return this;
  }

  public setProgress(value: number): this {
    this.progress = Phaser.Math.Clamp(value, 0, 1);
    const { width, height } = this.scene.scale;
    this.drawProgressBar(width, height);
    return this;
  }

  public hide(fadeDuration = 180): this {
    if (!this.isVisible) return this;

    this.isVisible = false;
    this.scene.tweens.killTweensOf(this.container);
    this.stopSpinner();

    if (fadeDuration <= 0) {
      this.container.setVisible(false);
      this.container.setAlpha(0);
      return this;
    }

    // Fade theo bậc rời rạc (snappy retro feel)
    const steps = 4;
    let currentStep = 0;

    this.scene.time.addEvent({
      delay: Math.max(16, Math.floor(fadeDuration / steps)),
      repeat: steps - 1,
      callback: () => {
        currentStep += 1;
        const alpha = Math.max(0, 1 - currentStep / steps);
        this.container.setAlpha(alpha);
        if (currentStep >= steps) {
          this.container.setVisible(false);
        }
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
    this.spinnerStep = 0;
    this.drawSpinner();

    this.spinnerTimer = this.scene.time.addEvent({
      delay: 130,
      loop: true,
      callback: () => {
        this.spinnerStep = (this.spinnerStep + 1) % LoadingOverlay.SPINNER_FRAMES.length;
        this.drawSpinner();
      },
    });
  }

  private stopSpinner(): void {
    this.spinnerTimer?.remove(false);
    this.spinnerTimer = undefined;
  }

  private redrawLayout(width: number, height: number): void {
    const snap = (v: number) => Math.round(v / this.pixelSize) * this.pixelSize;
    const cx = snap(width / 2);
    const cy = snap(height / 2);

    // 1. Backdrop + dither scanlines
    this.backdrop.clear();
    this.backdrop.fillStyle(this.bgColor, this.bgAlpha);
    this.backdrop.fillRect(0, 0, width, height);

    const step = this.pixelSize * 2;
    this.backdrop.fillStyle(0x0d0907, 0.25);
    for (let y = 0; y < height; y += step) {
      const offset = (y / step) % 2 === 0 ? 0 : this.pixelSize;
      for (let x = offset; x < width; x += step * 2) {
        this.backdrop.fillRect(x, y, this.pixelSize, this.pixelSize);
      }
    }

    // 2. Hộp thoại nền kem kiểu KMA Overall ở giữa
    const boxW = Math.min(460, Math.max(280, snap(width * 0.6)));
    const boxH = 176;
    const boxX = snap(cx - boxW / 2);
    const boxY = snap(cy - boxH / 2);
    const p = this.pixelSize;

    this.frame.clear();
    // Đổ bóng khối cứng
    this.frame.fillStyle(0x0d0907, 0.95);
    this.frame.fillRect(boxX + p * 2, boxY + p * 2, boxW, boxH);
    // Nền hộp kem sáng
    this.frame.fillStyle(0xfffcf5, 1);
    this.frame.fillRect(boxX, boxY, boxW, boxH);
    // Dải vàng nhấn đầu hộp
    this.frame.fillStyle(0xffd979, 1);
    this.frame.fillRect(boxX, boxY, boxW, p * 2);
    // Viền ngoài + viền trong
    this.frame.lineStyle(p, this.borderColor, 1);
    this.frame.strokeRect(boxX, boxY, boxW, boxH);
    this.frame.lineStyle(Math.max(2, p / 2), 0xd8a63c, 1);
    this.frame.strokeRect(boxX + p * 1.5, boxY + p * 2.5, boxW - p * 3, boxH - p * 4);

    // 4 góc trang trí
    this.frame.fillStyle(this.accentColor, 1);
    const corners = [
      [boxX, boxY],
      [boxX + boxW - p * 2, boxY],
      [boxX, boxY + boxH - p * 2],
      [boxX + boxW - p * 2, boxY + boxH - p * 2],
    ];
    for (const [gx, gy] of corners) {
      this.frame.fillRect(gx, gy, p * 2, p * 2);
    }

    // 3. Vị trí spinner & text
    this.spinner.setPosition(cx, boxY + 38);
    this.titleText.setPosition(cx, boxY + 78);
    this.statusText.setPosition(cx, boxY + 108);

    this.drawSpinner();
    this.drawProgressBar(width, height);
  }

  private drawSpinner(): void {
    const p = this.pixelSize;
    const activeCells = LoadingOverlay.SPINNER_FRAMES[this.spinnerStep];

    this.spinner.clear();

    // Vòng mờ nền
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) === 2 || Math.abs(dy) === 2) {
          if (Math.abs(dx) === 2 && Math.abs(dy) === 2) continue;
          this.spinner.fillStyle(0xefe4d0, 0.95);
          this.spinner.fillRect(dx * p, dy * p, p - 1, p - 1);
        }
      }
    }

    // Cụm sáng chạy theo từng bước
    activeCells.forEach(([dx, dy], idx) => {
      const alpha = idx === activeCells.length - 1 ? 1 : 0.45 + idx * 0.2;
      this.spinner.fillStyle(this.accentColor, alpha);
      this.spinner.fillRect(dx * p, dy * p, p - 1, p - 1);
    });
  }

  private drawProgressBar(width: number, height: number): void {
    if (!this.progressTrack || !this.progressFill) return;

    const p = this.pixelSize;
    const cx = Math.round(width / 2 / p) * p;
    const boxW = Math.min(460, Math.max(280, Math.round((width * 0.6) / p) * p));
    const boxH = 176;
    const boxY = Math.round((height / 2 - boxH / 2) / p) * p;

    const barW = boxW - p * 12;
    const barH = p * 3;
    const barX = cx - barW / 2;
    const barY = boxY + boxH - p * 6;

    this.progressTrack.clear();
    this.progressTrack.fillStyle(0xf5e8d3, 1);
    this.progressTrack.fillRect(barX, barY, barW, barH);
    this.progressTrack.lineStyle(2, this.borderColor, 1);
    this.progressTrack.strokeRect(barX, barY, barW, barH);

    this.progressFill.clear();
    const segmentW = p * 3;
    const gap = 2;
    const totalSegments = Math.max(1, Math.floor((barW - 6) / (segmentW + gap)));
    const filledSegments = Math.round(this.progress * totalSegments);

    for (let i = 0; i < filledSegments; i++) {
      const sx = barX + 3 + i * (segmentW + gap);
      this.progressFill.fillStyle(this.accentColor, 1);
      this.progressFill.fillRect(sx, barY + 3, segmentW, barH - 6);
    }
  }

  private handleResize(gameSize: Structs.Size): void {
    const { width, height } = gameSize;
    this.blocker.setSize(width, height);
    this.redrawLayout(width, height);
  }

  public destroy(): void {
    this.scene.scale.off(Scale.Events.RESIZE, this.handleResize, this);
    this.stopSpinner();
    this.container.destroy(true);
  }
}