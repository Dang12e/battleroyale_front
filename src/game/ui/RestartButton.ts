import * as Phaser from "phaser";

/**
 * Nút Restart Game đặt cố định ở góc trên-phải màn hình (trong uiContainer 1x).
 * Khi bấm sẽ gọi callback để gửi lệnh restart trận đấu lên Backend (hoặc reload scene nếu mất kết nối).
 */
export class RestartButton {
  private readonly root: Phaser.GameObjects.Container;
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;
  private readonly width = 128;
  private readonly height = 34;
  private readonly margin = 16;

  constructor(
    scene: Phaser.Scene,
    parent: Phaser.GameObjects.Container,
    private readonly onRestartClick: () => void
  ) {
    this.root = scene.add.container(0, 0).setDepth(110);
    parent.add(this.root);

    this.bg = scene.add
      .rectangle(0, 0, this.width, this.height, 0x1e293b, 0.92)
      .setStrokeStyle(1.5, 0xf59e0b, 0.95)
      .setInteractive({ useHandCursor: true });

    this.label = scene.add
      .text(0, 0, "↻ Restart Game", {
        fontFamily: "monospace",
        fontSize: "12px",
        color: "#fde68a",
      })
      .setOrigin(0.5, 0.5);

    this.bg.on("pointerover", () => {
      this.bg.setFillStyle(0x334155, 0.96);
      this.label.setColor("#ffffff");
    });

    this.bg.on("pointerout", () => {
      this.bg.setFillStyle(0x1e293b, 0.92);
      this.label.setColor("#fde68a");
    });

    this.bg.on("pointerdown", () => {
      this.bg.setFillStyle(0x0f172a, 1);
      this.onRestartClick();
    });

    this.bg.on("pointerup", () => {
      this.bg.setFillStyle(0x334155, 0.96);
    });

    this.root.add([this.bg, this.label]);
    this.updatePosition(scene.scale.width);

    const onResize = (gameSize: Phaser.Structs.Size) => {
      this.updatePosition(gameSize.width);
    };
    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });
  }

  private updatePosition(screenWidth: number): void {
    this.root.setPosition(
      screenWidth - this.width / 2 - this.margin,
      this.height / 2 + this.margin
    );
  }

  public containsScreenPoint(screenX: number, screenY: number): boolean {
    return (
      Math.abs(screenX - this.root.x) <= this.width / 2 + 4 &&
      Math.abs(screenY - this.root.y) <= this.height / 2 + 4
    );
  }
}
