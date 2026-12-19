import * as Phaser from "phaser";
import { ItemState } from "../../schemas/ItemState";
import { ui } from "../eventEmitter/EventEmiter";
import { getItemDisplayMeta } from "../items/ItemIconGenerator";
import {
  getUIHitZoneMeta,
  isScreenPointInsideZone,
  tagUIHitZone,
  UIHitZoneMeta,
} from "./UIHitZone";

interface DropRowObject {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  hitZone: Phaser.GameObjects.Zone;
  icon: Phaser.GameObjects.Image;
  text: Phaser.GameObjects.Text;
}

export class DropListView {
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly panelBg: Phaser.GameObjects.Rectangle;
  private readonly panelHitZone: Phaser.GameObjects.Zone;
  private readonly headerText: Phaser.GameObjects.Text;
  private readonly rows: DropRowObject[] = [];
  private readonly itemsById = new Map<string, ItemState>();
  private isOpen = false;
  private isDropHighlighted = false;
  private panelWidth = 256;
  private panelHeight = 40;

  private currentCell: { gx: number; gy: number } | null = null;
  private pendingDrag: { item: ItemState; startX: number; startY: number } | null = null;

  public onItemDragStart?: (item: ItemState, pointer: Phaser.Input.Pointer) => void;
  public onItemQuickPickup?: (item: ItemState) => void;

  private readonly x = 16;
  private readonly y = 176;
  private readonly rowHeight = 36;
  private readonly rowGap = 5;

  private readonly onDropListAdd = (item: ItemState) => {
    if (!item || !item.itemId || item.itemId === "none") return;
    this.itemsById.set(item.itemId, item);
    this.rebuildFromItems();
  };

  private readonly onDropListRemove = (itemId: string) => {
    if (!this.itemsById.delete(itemId)) return;
    this.rebuildFromItems();
  };

  private readonly onDropListClear = () => {
    this.itemsById.clear();
    this.onExit();
  };

  constructor(scene: Phaser.Scene, depth = 50, parent?: Phaser.GameObjects.Container) {
    this.scene = scene;
    this.root = this.scene.add.container(0, 0).setDepth(depth).setVisible(false);
    parent?.add(this.root);

    this.panelBg = this.scene.add
      .rectangle(this.x, this.y, this.panelWidth, this.panelHeight, 0x0f172a, 0.88)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x3b4659, 1);

    this.panelHitZone = tagUIHitZone(
      this.scene.add
        .zone(this.x, this.y, this.panelWidth, this.panelHeight)
        .setOrigin(0, 0)
        .setRectangleDropZone(this.panelWidth, this.panelHeight),
      { zoneType: "droplist_panel" }
    );

    this.headerText = this.scene.add.text(
      this.x + 10,
      this.y + 6,
      "Đồ quanh bạn (E / Click / Kéo vào HotBar):",
      {
        fontFamily: "monospace",
        fontSize: "10px",
        color: "#94a3b8",
      }
    );

    this.root.add([this.panelBg, this.panelHitZone, this.headerText]);

    // Đăng ký UI events qua EventEmitter chung
    ui.on("droplist:add", this.onDropListAdd);
    ui.on("droplist:remove", this.onDropListRemove);
    ui.on("droplist:clear", this.onDropListClear);

    const onPointerMove = (pointer: Phaser.Input.Pointer) => {
      if (!this.pendingDrag || !pointer.isDown) return;
      const dist = Phaser.Math.Distance.Between(
        this.pendingDrag.startX,
        this.pendingDrag.startY,
        pointer.x,
        pointer.y
      );
      if (dist >= 6) {
        const item = this.pendingDrag.item;
        this.pendingDrag = null;
        this.onItemDragStart?.(item, pointer);
      }
    };

    const onPointerUp = () => {
      if (this.pendingDrag) {
        const item = this.pendingDrag.item;
        this.pendingDrag = null;
        this.onItemQuickPickup?.(item);
      }
    };

    scene.input.on("pointermove", onPointerMove);
    scene.input.on("pointerup", onPointerUp);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      ui.off("droplist:add", this.onDropListAdd);
      ui.off("droplist:remove", this.onDropListRemove);
      ui.off("droplist:clear", this.onDropListClear);
      scene.input.off("pointermove", onPointerMove);
      scene.input.off("pointerup", onPointerUp);
    });
  }

  public setCurrentCell(gx: number, gy: number): void {
    this.currentCell = { gx, gy };
  }

  public onEnter(gx: number, gy: number, items: Array<ItemState>): void {
    this.currentCell = { gx, gy };
    this.itemsById.clear();
    for (const item of items) {
      this.itemsById.set(item.itemId, item);
    }
    this.rebuildFromItems();
  }

  public onExit(): void {
    this.isOpen = false;
    this.currentCell = null;
    this.pendingDrag = null;
    this.isDropHighlighted = false;
    this.clearCreatedObjects();
    this.root.setVisible(false);
  }

  public getIsOpen(): boolean {
    return this.isOpen;
  }

  public getCurrentCell(): { gx: number; gy: number } | null {
    return this.currentCell;
  }

  public setDropHighlight(active: boolean): void {
    if (this.isDropHighlighted === active) return;
    this.isDropHighlighted = active;
    this.panelBg.setStrokeStyle(active ? 2 : 1, active ? 0xf97316 : 0x3b4659, 1);
  }

  /**
   * Phân biệt chính xác HitZone trên DropList tại tọa độ màn hình:
   * - "droplist_item" (kèm item) nếu nằm trên dòng vật phẩm cụ thể
   * - "droplist_panel" nếu nằm trong khung DropList
   */
  public resolveHitZoneAt(screenX: number, screenY: number): UIHitZoneMeta | null {
    if (!this.isOpen) return null;

    for (const row of this.rows) {
      if (isScreenPointInsideZone(row.hitZone, screenX, screenY)) {
        return getUIHitZoneMeta(row.hitZone);
      }
    }

    if (isScreenPointInsideZone(this.panelHitZone, screenX, screenY)) {
      return getUIHitZoneMeta(this.panelHitZone);
    }
    return null;
  }

  public containsScreenPoint(screenX: number, screenY: number): boolean {
    return this.resolveHitZoneAt(screenX, screenY) !== null;
  }

  public getPanelHitZone(): Phaser.GameObjects.Zone {
    return this.panelHitZone;
  }

  private rebuildFromItems(): void {
    this.clearCreatedObjects();

    const items = Array.from(this.itemsById.values());
    if (items.length === 0) {
      this.onExit();
      return;
    }

    this.isOpen = true;
    const maxVisible = Math.min(items.length, 6);
    for (let index = 0; index < maxVisible; index++) {
      const item = items[index];
      const rowY = this.y + 24 + index * (this.rowHeight + this.rowGap);
      const row = this.createRow(item, rowY);
      this.rows.push(row);
      this.root.add(row.container);
    }

    this.panelHeight = 28 + maxVisible * (this.rowHeight + this.rowGap);
    this.panelBg.setSize(this.panelWidth, this.panelHeight);
    this.panelHitZone.setSize(this.panelWidth, this.panelHeight);
    this.panelHitZone.setRectangleDropZone(this.panelWidth, this.panelHeight);
    this.root.setVisible(true);
  }

  private createRow(item: ItemState, rowY: number): DropRowObject {
    const container = this.scene.add.container(this.x + 8, rowY);
    const meta = getItemDisplayMeta(item.itemTypeId);
    const rowWidth = this.panelWidth - 16;

    const bg = this.scene.add
      .rectangle(0, 0, rowWidth, this.rowHeight, 0x1e293b, 0.95)
      .setOrigin(0, 0)
      .setStrokeStyle(1, meta.accentColor, 0.8);

    const hitZone = tagUIHitZone(
      this.scene.add
        .zone(0, 0, rowWidth, this.rowHeight)
        .setOrigin(0, 0)
        .setInteractive({ useHandCursor: true })
        .on("pointerdown", (pointer: Phaser.Input.Pointer) => {
          this.pendingDrag = { item, startX: pointer.x, startY: pointer.y };
        }),
      { zoneType: "droplist_item", item }
    );

    const textureKey = this.scene.textures.exists(item.itemTypeId) ? item.itemTypeId : "Sword";
    const icon = this.scene.add
      .image(18, this.rowHeight / 2, textureKey)
      .setDisplaySize(22, 22);

    const labelStr = meta.statHint ? `${meta.label} (${meta.statHint})` : meta.label;
    const text = this.scene.add
      .text(36, this.rowHeight / 2, labelStr, {
        fontFamily: "monospace",
        fontSize: "12px",
        color: "#f8fafc",
      })
      .setOrigin(0, 0.5);

    container.add([bg, icon, text, hitZone]);
    return { container, bg, hitZone, icon, text };
  }

  private clearCreatedObjects(): void {
    this.root.getAll().forEach((child) => {
      if (child !== this.panelBg && child !== this.panelHitZone && child !== this.headerText) {
        child.destroy();
      }
    });
    this.rows.length = 0;
  }
}
