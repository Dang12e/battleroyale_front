import Phaser from "phaser";
import { ItemState } from "../../schemas/ItemState";

export class RexDropListView {
  private readonly root: Phaser.GameObjects.Container;
  private panel: any = null;
  private draggedIcon: Phaser.GameObjects.Image | null = null;
  private draggedItem: ItemState | null = null;
  private isOpen = false;

  private readonly x = 24;
  private readonly y = 100;
  private readonly width = 220;
  private readonly rowH = 40;
  private readonly gap = 6;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onItemDrop?: (item: ItemState, pointer: Phaser.Input.Pointer) => void,
    depth = 50
  ) {
    this.root = scene.add.container(0, 0).setDepth(depth).setScrollFactor(0).setVisible(false);
    const rexUI = (scene as any).rexUI;

    scene.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      this.draggedIcon?.setPosition(p.x, p.y);
    });

    scene.input.on("pointerup", (p: Phaser.Input.Pointer) => {
      if (!this.draggedIcon || !this.draggedItem) return;
      const item = this.draggedItem;
      this.stopDrag();
      if (this.isOpen) this.onItemDrop?.(item, p);
    });

    // Lưu tham chiếu rexUI để dùng trong onEnter
    this.root.setData("rexUI", rexUI);
  }

  public onEnter(gx: number, gy: number, items: ItemState[]): void {
    this.clear();
    this.isOpen = true;
    const rexUI = this.root.getData("rexUI");

    if (items.length === 0) {
      this.panel = rexUI.add
        .label({
          x: this.x,
          y: this.y,
          width: 190,
          height: 32,
          background: rexUI.add.roundRectangle(0, 0, 2, 2, 6, 0x11151c, 0.9),
          text: this.scene.add.text(0, 0, `Ô (${gx}, ${gy}) trống`, { fontSize: "14px", color: "#9aa5b4" }),
          space: { left: 10, right: 10, top: 6, bottom: 6 },
        })
        .setScrollFactor(0)
        .layout();
      this.root.add(this.panel).setVisible(true);
      return;
    }

    const sizer = rexUI.add.sizer({ orientation: "y", space: { item: this.gap } });
    items.forEach((item) => {
      const row = rexUI.add.label({
        height: this.rowH,
        background: rexUI.add.roundRectangle(0, 0, 2, 2, 4, 0x1e2530, 0.95),
        icon: this.scene.add.image(0, 0, item.itemTypeId).setDisplaySize(24, 24),
        text: this.scene.add.text(0, 0, `${item.itemTypeId} durability:${item.durability}`, {
          fontSize: "14px",
          color: "#f8fafc",
        }),
        space: { left: 8, right: 8, top: 6, bottom: 6, icon: 10 },
      });
      row.setData("item", item);
      sizer.add(row, { expand: true });
    });

    const panelH = Math.min(260, items.length * (this.rowH + this.gap) + 16);
    const panel = rexUI.add.scrollablePanel({
      x: this.x + this.width / 2,
      y: this.y + panelH / 2,
      width: this.width,
      height: panelH,
      scrollMode: 0,
      scroller: false,
      background: rexUI.add.roundRectangle(0, 0, 2, 2, 6, 0x11151c, 0.9),
      panel: { child: sizer, mask: { padding: 1 } },
      mouseWheelScroller: { focus: false, speed: 0.2 },
      space: { left: 8, right: 8, top: 8, bottom: 8, panel: 6 },
    });

    panel.setScrollFactor(0).layout();
    panel
      .setChildrenInteractive({ targets: [panel.getElement("panel")] })
      .on("child.over", (child: any) => {
        if (!this.draggedIcon) {
          child.getElement("background")?.setFillStyle(0x2b3648, 1);
          this.scene.input.setDefaultCursor("grab");
        }
      })
      .on("child.out", (child: any) => {
        child.getElement("background")?.setFillStyle(0x1e2530, 0.95);
        if (!this.draggedIcon) this.scene.input.setDefaultCursor("default");
      })
      .on("child.down", (child: any, pointer: Phaser.Input.Pointer) => {
        const item = child.getData("item") as ItemState | undefined;
        if (!item || !pointer.leftButtonDown()) return;
        this.stopDrag();
        this.draggedItem = item;
        this.draggedIcon = this.scene.add
          .image(pointer.x, pointer.y, item.itemTypeId)
          .setDisplaySize(32, 32)
          .setAlpha(0.9)
          .setScrollFactor(0)
          .setDepth(this.root.depth + 100);
        this.scene.input.setDefaultCursor("grabbing");
      });

    this.panel = panel;
    this.root.add(panel).setVisible(true);
  }

  public onExit(): void {
    this.stopDrag();
    this.isOpen = false;
    this.clear();
    this.root.setVisible(false);
    console.log("lootexit");
  }

  public getIsOpen(): boolean {
    return this.isOpen;
  }

  private stopDrag(): void {
    this.draggedIcon?.destroy();
    this.draggedIcon = null;
    this.draggedItem = null;
    this.scene.input.setDefaultCursor("default");
  }

  private clear(): void {
    if (this.panel) {
      this.root.remove(this.panel, true);
      this.panel = null;
    }
  }
}