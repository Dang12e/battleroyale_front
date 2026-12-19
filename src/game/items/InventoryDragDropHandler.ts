import * as Phaser from "phaser";
import { ItemState } from "../../schemas/ItemState";
import { DropListView } from "../ui/DropList";
import { HotBar } from "../ui/HotBar";
import { UIHitZoneMeta } from "../ui/UIHitZone";
import { InventoryCommandComposer } from "./InventoryCommandComposer";

export type DragSourceState =
  | { source: "droplist_item"; item: ItemState }
  | { source: "hotbar_slot"; slotIndex: number; item: ItemState };

/**
 * Xử lý toàn bộ logic kéo thả giữa các HitZone (DropList ↔ HotBar ↔ World Drop)
 * và uỷ quyền việc soạn/gửi command pickup (loot), swap, drop cho InventoryCommandComposer.
 */
export class InventoryDragDropHandler {
  private readonly scene: Phaser.Scene;
  private readonly hotBar: HotBar;
  private readonly dropList: DropListView;
  private readonly commandComposer: InventoryCommandComposer;
  private readonly dragGhost: Phaser.GameObjects.Image;

  private dragState: DragSourceState | null = null;

  private readonly onPointerMove = (pointer: Phaser.Input.Pointer) => {
    if (!this.dragState) return;
    this.dragGhost.setPosition(pointer.x, pointer.y);

    const targetHitZone = this.resolveTargetHitZone(pointer.x, pointer.y);
    if (targetHitZone.zoneType === "hotbar_slot" && typeof targetHitZone.slotIndex === "number") {
      this.hotBar.highlightDropTargets(this.dragState.item, targetHitZone.slotIndex);
      this.dropList.setDropHighlight(false);
    } else {
      this.hotBar.highlightDropTargets(this.dragState.item, -1);
      const isDroppingToList =
        this.dragState.source === "hotbar_slot" &&
        (targetHitZone.zoneType === "droplist_panel" || targetHitZone.zoneType === "droplist_item");
      this.dropList.setDropHighlight(isDroppingToList);
    }
  };

  private readonly onPointerUp = (pointer: Phaser.Input.Pointer) => {
    if (!this.dragState) return;
    const active = this.dragState;
    this.endDrag();

    const targetHitZone = this.resolveTargetHitZone(pointer.x, pointer.y);
    this.handleDropOnHitZone(active, targetHitZone);
  };

  constructor(
    scene: Phaser.Scene,
    uiParent: Phaser.GameObjects.Container,
    hotBar: HotBar,
    dropList: DropListView,
    commandComposer: InventoryCommandComposer
  ) {
    this.scene = scene;
    this.hotBar = hotBar;
    this.dropList = dropList;
    this.commandComposer = commandComposer;

    this.dragGhost = scene.add
      .image(0, 0, "Sword")
      .setDisplaySize(28, 28)
      .setDepth(200)
      .setAlpha(0.9)
      .setVisible(false);
    uiParent.add(this.dragGhost);

    this.dropList.onItemDragStart = (item, pointer) => {
      this.startDrag({ source: "droplist_item", item }, pointer);
    };
    this.dropList.onItemQuickPickup = (item) => {
      this.commandComposer.sendPickup(item);
    };
    this.hotBar.onSlotDragStart = (slotIndex, item, pointer) => {
      this.startDrag({ source: "hotbar_slot", slotIndex, item }, pointer);
    };

    scene.input.on("pointermove", this.onPointerMove);
    scene.input.on("pointerup", this.onPointerUp);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off("pointermove", this.onPointerMove);
      scene.input.off("pointerup", this.onPointerUp);
    });
  }

  public isDragging(): boolean {
    return this.dragState !== null;
  }

  /**
   * Phân biệt chính xác vùng HitZone đích khi nhả chuột:
   * 1. hotbar_slot / hotbar_panel
   * 2. droplist_item / droplist_panel
   * 3. world_drop (ngoài mọi UI HitZone)
   */
  public resolveTargetHitZone(screenX: number, screenY: number): UIHitZoneMeta {
    const hotBarZone = this.hotBar.resolveHitZoneAt(screenX, screenY);
    if (hotBarZone) return hotBarZone;

    const dropListZone = this.dropList.resolveHitZoneAt(screenX, screenY);
    if (dropListZone) return dropListZone;

    return { zoneType: "world_drop" };
  }

  private handleDropOnHitZone(source: DragSourceState, target: UIHitZoneMeta): void {
    // 1. Kéo từ DropList -> thả vào ô HotBar => soạn & gửi command pickup (loot)
    if (source.source === "droplist_item") {
      if (target.zoneType === "hotbar_slot" && typeof target.slotIndex === "number") {
        this.commandComposer.sendPickup(source.item, target.slotIndex);
      } else if (target.zoneType === "hotbar_panel") {
        this.commandComposer.sendPickup(source.item);
      }
      return;
    }

    // 2. Kéo từ ô HotBar -> thả sang ô HotBar khác => swap; thả vào DropList hoặc World => drop
    if (source.source === "hotbar_slot") {
      if (target.zoneType === "hotbar_slot" && typeof target.slotIndex === "number") {
        if (target.slotIndex !== source.slotIndex) {
          this.commandComposer.sendSwap(source.slotIndex, target.slotIndex);
        }
        return;
      }

      if (
        target.zoneType === "droplist_panel" ||
        target.zoneType === "droplist_item" ||
        target.zoneType === "world_drop"
      ) {
        this.commandComposer.sendDrop(source.slotIndex);
      }
    }
  }

  private startDrag(state: DragSourceState, pointer: Phaser.Input.Pointer): void {
    this.dragState = state;
    const iconKey = this.scene.textures.exists(state.item.itemTypeId)
      ? state.item.itemTypeId
      : "Sword";
    this.dragGhost.setTexture(iconKey).setPosition(pointer.x, pointer.y).setVisible(true);
    this.hotBar.highlightDropTargets(state.item, -1);
  }

  private endDrag(): void {
    this.dragState = null;
    this.dragGhost.setVisible(false);
    this.hotBar.highlightDropTargets(null, -1);
    this.dropList.setDropHighlight(false);
  }
}
