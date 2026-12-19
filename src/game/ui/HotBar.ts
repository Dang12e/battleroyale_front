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

export const HOTBAR_SLOT_COUNT = 7;
export const WEAPON_SLOT_INDEX = 0; // Ô 1: Vũ khí
export const ARMOR_SLOT_INDEX = 1;  // Ô 2: Giáp
export const ITEM_SLOT_START = 2;   // Ô 3..7: Item

interface HotbarSlotUI {
  bg: Phaser.GameObjects.Rectangle;
  hitZone: Phaser.GameObjects.Zone;
  icon: Phaser.GameObjects.Image;
  keyLabel: Phaser.GameObjects.Text;
  roleLabel: Phaser.GameObjects.Text;
  subLabel: Phaser.GameObjects.Text;
  durBg: Phaser.GameObjects.Rectangle;
  durFill: Phaser.GameObjects.Rectangle;
  durText: Phaser.GameObjects.Text;
}

export class HotBar {
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly panelHitZone: Phaser.GameObjects.Zone;
  private readonly slotUIs: HotbarSlotUI[] = [];
  private readonly slots: (ItemState | null)[] = Array(HOTBAR_SLOT_COUNT).fill(null);
  private selectedIndex = 0;
  private lastEquippedItemId: string | null = null;

  private readonly slotSize = 56;
  private readonly gap = 8;

  public onSlotDragStart?: (
    slotIndex: number,
    item: ItemState,
    pointer: Phaser.Input.Pointer
  ) => void;

  private pendingDrag: { slotIndex: number; startX: number; startY: number } | null = null;
  private readonly dragThreshold = 6;

  private dragPreviewItem: ItemState | null = null;
  private hoveredSlotIndex = -1;

  private readonly onSelectEvent = (slot: number) => {
    this.selectSlot(slot);
  };

  private readonly onChangeEvent = (slot: number, item: ItemState) => {
    this.setSlot(slot, item);
  };

  private readonly onRemoveEvent = (slot: number) => {
    this.setSlot(slot, null);
  };

  private readonly onEquipEvent = (itemId: string) => {
    this.lastEquippedItemId = itemId;
    this.render();
  };

  constructor(scene: Phaser.Scene, parent?: Phaser.GameObjects.Container) {
    this.scene = scene;

    this.root = scene.add.container(0, 0).setDepth(50);
    parent?.add(this.root);

    const totalWidth = HOTBAR_SLOT_COUNT * this.slotSize + (HOTBAR_SLOT_COUNT - 1) * this.gap;
    this.panelHitZone = tagUIHitZone(
      scene.add
        .zone(0, 0, totalWidth + 20, this.slotSize + 20)
        .setRectangleDropZone(totalWidth + 20, this.slotSize + 20),
      { zoneType: "hotbar_panel" }
    );
    this.root.add(this.panelHitZone);

    this.buildSlots();
    this.updatePosition(scene.scale.width, scene.scale.height);

    // Đăng ký UI events qua EventEmitter chung
    ui.on("hotbar:select", this.onSelectEvent);
    ui.on("hotbar:change", this.onChangeEvent);
    ui.on("hotbar:remove", this.onRemoveEvent);
    ui.on("hotbar:equip", this.onEquipEvent);

    const onResize = (gameSize: Phaser.Structs.Size) => {
      this.updatePosition(gameSize.width, gameSize.height);
    };

    const onPointerMove = (pointer: Phaser.Input.Pointer) => {
      if (!this.pendingDrag || !pointer.isDown) return;

      const dist = Phaser.Math.Distance.Between(
        this.pendingDrag.startX,
        this.pendingDrag.startY,
        pointer.x,
        pointer.y
      );

      if (dist >= this.dragThreshold) {
        const idx = this.pendingDrag.slotIndex;
        const item = this.slots[idx];
        this.pendingDrag = null;
        if (item) {
          this.onSlotDragStart?.(idx, item, pointer);
        }
      }
    };

    const onPointerUp = () => {
      this.pendingDrag = null;
    };

    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    scene.input.on("pointermove", onPointerMove);
    scene.input.on("pointerup", onPointerUp);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      ui.off("hotbar:select", this.onSelectEvent);
      ui.off("hotbar:change", this.onChangeEvent);
      ui.off("hotbar:remove", this.onRemoveEvent);
      ui.off("hotbar:equip", this.onEquipEvent);
      scene.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      scene.input.off("pointermove", onPointerMove);
      scene.input.off("pointerup", onPointerUp);
    });
  }

  private buildSlots(): void {
    const totalWidth = HOTBAR_SLOT_COUNT * this.slotSize + (HOTBAR_SLOT_COUNT - 1) * this.gap;
    const startX = -totalWidth / 2 + this.slotSize / 2;

    for (let i = 0; i < HOTBAR_SLOT_COUNT; i++) {
      const x = startX + i * (this.slotSize + this.gap);
      const fillColor =
        i === WEAPON_SLOT_INDEX
          ? 0x1e1b2e
          : i === ARMOR_SLOT_INDEX
            ? 0x13222e
            : 0x11151c;

      const bg = this.scene.add
        .rectangle(x, 0, this.slotSize, this.slotSize, fillColor, 0.92)
        .setStrokeStyle(2, i === this.selectedIndex ? 0xfacc15 : 0x4b586e, 1);

      const hitZone = tagUIHitZone(
        this.scene.add
          .zone(x, 0, this.slotSize, this.slotSize)
          .setRectangleDropZone(this.slotSize, this.slotSize)
          .setInteractive({ useHandCursor: true })
          .on("pointerdown", (pointer: Phaser.Input.Pointer) => {
            ui.emit("hotbar:select", i);
            if (this.slots[i]) {
              this.pendingDrag = { slotIndex: i, startX: pointer.x, startY: pointer.y };
            }
          }),
        { zoneType: "hotbar_slot", slotIndex: i }
      );

      const icon = this.scene.add
        .image(x, -3, "Sword")
        .setDisplaySize(26, 26)
        .setVisible(false);

      const keyLabel = this.scene.add
        .text(x - this.slotSize / 2 + 4, -this.slotSize / 2 + 3, `${i + 1}`, {
          fontFamily: "monospace",
          fontSize: "11px",
          color: "#94a3b8",
        })
        .setOrigin(0, 0);

      const roleText =
        i === WEAPON_SLOT_INDEX ? "VK" : i === ARMOR_SLOT_INDEX ? "GIAP" : "";
      const roleColor =
        i === WEAPON_SLOT_INDEX ? "#f97316" : i === ARMOR_SLOT_INDEX ? "#38bdf8" : "#64748b";

      const roleLabel = this.scene.add
        .text(x + this.slotSize / 2 - 4, -this.slotSize / 2 + 3, roleText, {
          fontFamily: "monospace",
          fontSize: "9px",
          color: roleColor,
        })
        .setOrigin(1, 0);

      const subLabel = this.scene.add
        .text(x, this.slotSize / 2 - 7, "", {
          fontFamily: "monospace",
          fontSize: "9px",
          color: "#e2e8f0",
        })
        .setOrigin(0.5, 1);

      const durBarW = this.slotSize - 10;
      const durBg = this.scene.add
        .rectangle(x - durBarW / 2, this.slotSize / 2 - 4, durBarW, 3, 0x0f172a, 0.95)
        .setOrigin(0, 0.5)
        .setVisible(false);

      const durFill = this.scene.add
        .rectangle(x - durBarW / 2, this.slotSize / 2 - 4, durBarW, 3, 0x38bdf8, 1)
        .setOrigin(0, 0.5)
        .setVisible(false);

      const durText = this.scene.add
        .text(x + this.slotSize / 2 - 4, -this.slotSize / 2 + 13, "", {
          fontFamily: "monospace",
          fontSize: "9px",
          color: "#7dd3fc",
        })
        .setOrigin(1, 0)
        .setVisible(false);

      this.root.add([bg, icon, keyLabel, roleLabel, subLabel, durBg, durFill, durText, hitZone]);
      this.slotUIs.push({ bg, hitZone, icon, keyLabel, roleLabel, subLabel, durBg, durFill, durText });
    }
  }

  private updatePosition(screenWidth: number, screenHeight: number): void {
    this.root.setPosition(screenWidth / 2, screenHeight - 44);
  }

  public setSlot(index: number, item: ItemState | null): void {
    if (index < 0 || index >= HOTBAR_SLOT_COUNT) return;
    this.slots[index] = item && item.itemId && item.itemId !== "none" ? item : null;
    this.render();
  }

  public getSlot(index: number): ItemState | null {
    if (index < 0 || index >= HOTBAR_SLOT_COUNT) return null;
    return this.slots[index];
  }

  public getSelectedIndex(): number {
    return this.selectedIndex;
  }

  public getFirstEmptyBagSlot(): number {
    for (let i = ITEM_SLOT_START; i < HOTBAR_SLOT_COUNT; i++) {
      if (!this.slots[i]) return i;
    }
    return -1;
  }

  public findFirstBagSlotByCategory(category: string): number {
    for (let i = ITEM_SLOT_START; i < HOTBAR_SLOT_COUNT; i++) {
      if (this.slots[i]?.category === category) return i;
    }
    return -1;
  }

  public isValidSlotForItem(slotIndex: number, item: ItemState): boolean {
    if (slotIndex < 0 || slotIndex >= HOTBAR_SLOT_COUNT) return false;
    if (slotIndex === WEAPON_SLOT_INDEX) {
      return item.category === "weapon";
    }
    if (slotIndex === ARMOR_SLOT_INDEX) {
      return item.itemTypeId === "Armor";
    }
    return true;
  }

  /**
   * Phân biệt chính xác HitZone tại tọa độ màn hình:
   * - "hotbar_slot" (kèm slotIndex) nếu con trỏ nằm trong Zone của ô cụ thể
   * - "hotbar_panel" nếu nằm trong viền panel HotBar nhưng ngoài ô
   */
  public resolveHitZoneAt(screenX: number, screenY: number): UIHitZoneMeta | null {
    for (let i = 0; i < this.slotUIs.length; i++) {
      const zone = this.slotUIs[i].hitZone;
      if (isScreenPointInsideZone(zone, screenX, screenY)) {
        return getUIHitZoneMeta(zone);
      }
    }
    if (isScreenPointInsideZone(this.panelHitZone, screenX, screenY)) {
      return getUIHitZoneMeta(this.panelHitZone);
    }
    return null;
  }

  public getSlotIndexAtScreenPoint(screenX: number, screenY: number): number {
    const hit = this.resolveHitZoneAt(screenX, screenY);
    if (hit?.zoneType === "hotbar_slot" && typeof hit.slotIndex === "number") {
      return hit.slotIndex;
    }
    return -1;
  }

  public containsScreenPoint(screenX: number, screenY: number): boolean {
    return this.resolveHitZoneAt(screenX, screenY) !== null;
  }

  public getSlotHitZones(): Phaser.GameObjects.Zone[] {
    return this.slotUIs.map((s) => s.hitZone);
  }

  public getPanelHitZone(): Phaser.GameObjects.Zone {
    return this.panelHitZone;
  }

  public highlightDropTargets(item: ItemState | null, hoveredSlotIndex = -1): void {
    this.dragPreviewItem = item;
    this.hoveredSlotIndex = hoveredSlotIndex;
    this.render();
  }

  public selectSlot(index: number): void {
    if (index < 0 || index >= HOTBAR_SLOT_COUNT) return;
    this.selectedIndex = index;
    this.render();
  }

  public render(): void {
    for (let i = 0; i < HOTBAR_SLOT_COUNT; i++) {
      const item = this.slots[i];
      const slotUI = this.slotUIs[i];

      let strokeColor = i === this.selectedIndex ? 0xfacc15 : 0x4b586e;
      if (item && this.lastEquippedItemId && item.itemId === this.lastEquippedItemId) {
        strokeColor = i === this.selectedIndex ? 0xfacc15 : 0x4ade80;
      }
      if (this.dragPreviewItem) {
        const valid = this.isValidSlotForItem(i, this.dragPreviewItem);
        if (i === this.hoveredSlotIndex) {
          strokeColor = valid ? 0x22c55e : 0xef4444;
        } else if (valid) {
          strokeColor = 0x38bdf8;
        }
      }
      slotUI.bg.setStrokeStyle(2, strokeColor, 1);

      if (item) {
        const meta = getItemDisplayMeta(item.itemTypeId);
        if (this.scene.textures.exists(item.itemTypeId)) {
          slotUI.icon.setTexture(item.itemTypeId).setVisible(true);
        } else {
          slotUI.icon.setVisible(false);
        }
        const suffix = i >= ITEM_SLOT_START && item.category === "weapon" ? " [Z]" : "";
        slotUI.subLabel.setText(`${meta.shortLabel}${suffix}`);

        if (meta.maxDurability && meta.maxDurability > 0) {
          const ratio = Phaser.Math.Clamp(item.durability / meta.maxDurability, 0, 1);
          const fullW = this.slotSize - 10;
          const color = ratio > 0.5 ? 0x38bdf8 : ratio > 0.25 ? 0xfacc15 : 0xef4444;
          slotUI.durBg.setVisible(true);
          slotUI.durFill
            .setSize(Math.max(1, Math.round(fullW * ratio)), 3)
            .setFillStyle(color, 1)
            .setVisible(true);
          slotUI.durText.setText(`${item.durability}`).setVisible(true);
        } else {
          slotUI.durBg.setVisible(false);
          slotUI.durFill.setVisible(false);
          slotUI.durText.setVisible(false);
        }
      } else {
        slotUI.icon.setVisible(false);
        slotUI.subLabel.setText("");
        slotUI.durBg.setVisible(false);
        slotUI.durFill.setVisible(false);
        slotUI.durText.setVisible(false);
      }
    }
  }

  public getSlotByIndex(index: number): ItemState | null {
    return this.slots[index];
  }
}
