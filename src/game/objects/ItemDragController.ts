import * as Phaser from "phaser";
import { ItemState } from "../../schemas/ItemState";
import { BattleRoyale } from "../scenes/BattleRoyale";

// Ghi nhớ nguồn kéo:
// - "chest": kéo từ bảng DropList (đồ dưới chân) -> vào HotBar
// - "hotbar": kéo từ 1 ô trên HotBar -> thả ra ngoài map để vứt xuống chân
type DragState =
  | { source: "chest"; item: ItemState }
  | { source: "hotbar"; slotIndex: number; item: ItemState };

export class ItemDragController {
  private readonly scene: BattleRoyale;
  private enabled = false; // Mặc định tắt, LootInput sẽ bật khi bấm E
  private dragState: DragState | null = null;
  private ghostContainer: Phaser.GameObjects.Container | null = null;
  private ghostHint: Phaser.GameObjects.Text | null = null;

  constructor(scene: BattleRoyale) {
    this.scene = scene;

    // 1. Nhận tín hiệu bắt đầu kéo từ DropList
    this.scene.dropList.onItemDragStart = (item, pointer) => {
      if (!this.enabled) return;
      this.startChestDrag(item, pointer);
    };

    // 2. Nhận tín hiệu bắt đầu kéo từ HotBar
    this.scene.hotBar.onSlotDragStart = (slotIndex, item, pointer) => {
      if (!this.enabled) return;
      this.startHotbarDrag(slotIndex, item, pointer);
    };

    // 3. Khi di chuyển chuột: kéo icon ghost chạy theo con trỏ + cập nhật màu gợi ý
    const onPointerMove = (pointer: Phaser.Input.Pointer) => {
      if (!this.dragState || !this.ghostContainer) return;

      this.ghostContainer.setPosition(pointer.x, pointer.y);

      if (this.dragState.source === "chest") {
        // Kéo từ DropList -> kiểm tra chuột đang đè lên ô HotBar nào để tô xanh/đỏ
        const hoveredSlot = this.scene.hotBar.getSlotIndexAtScreenPoint(
          pointer.x,
          pointer.y
        );
        this.scene.hotBar.highlightDropTargets(this.dragState.item, hoveredSlot);
      } else {
        // Kéo từ HotBar -> hiện dòng nhắc khi chuột đã ra ngoài thanh HotBar
        const outsideHotbar = !this.scene.hotBar.containsScreenPoint(
          pointer.x,
          pointer.y
        );
        this.ghostHint?.setText(outsideHotbar ? "Thả để vứt tại chân" : "");
      }
    };

    // 4. Khi nhả chuột: gửi lệnh lên Colyseus rồi dọn sạch ghost
    const onPointerUp = (pointer: Phaser.Input.Pointer) => {
      if (!this.dragState) return;
      this.handleDrop(pointer);
      this.endDrag();
    };

    scene.input.on("pointermove", onPointerMove);
    scene.input.on("pointerup", onPointerUp);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off("pointermove", onPointerMove);
      scene.input.off("pointerup", onPointerUp);
      this.endDrag();
    });
  }

  // Bật / tắt kéo thả (LootInput gọi trong onEnter / onExit)
  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.endDrag();
    }
  }

  private startChestDrag(item: ItemState, pointer: Phaser.Input.Pointer): void {
    this.dragState = { source: "chest", item };
    this.createGhost(item, pointer.x, pointer.y);
    this.scene.hotBar.highlightDropTargets(item, -1);
  }

  private startHotbarDrag(
    slotIndex: number,
    item: ItemState,
    pointer: Phaser.Input.Pointer
  ): void {
    this.dragState = { source: "hotbar", slotIndex, item };
    this.createGhost(item, pointer.x, pointer.y);
  }

  // Tạo icon bóng mờ đi theo chuột (gắn vào uiContainer để uiCamera hiển thị đúng tọa độ màn hình)
  private createGhost(item: ItemState, x: number, y: number): void {
    this.destroyGhost();

    const container = this.scene.add.container(x, y).setDepth(100);
    const bg = this.scene.add
      .rectangle(0, 0, 48, 48, 0x0f172a, 0.85)
      .setStrokeStyle(2, 0xfacc15, 1);

    const textureKey = this.scene.textures.exists(item.itemTypeId)
      ? item.itemTypeId
      : "chest";
    const icon = this.scene.add.image(0, -4, textureKey).setDisplaySize(28, 28);

    const label = this.scene.add
      .text(0, 18, item.itemTypeId, { fontSize: "10px", color: "#f8fafc" })
      .setOrigin(0.5, 0.5);

    const hint = this.scene.add
      .text(0, -34, "", {
        fontSize: "11px",
        color: "#facc15",
        backgroundColor: "#0f172a",
        padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5, 0.5);

    container.add([bg, icon, label, hint]);
    this.scene.uiContainer.add(container);

    this.ghostContainer = container;
    this.ghostHint = hint;
  }

  // Gửi lệnh lên Colyseus backend khi người chơi thả chuột
  private handleDrop(pointer: Phaser.Input.Pointer): void {
    if (!this.dragState || !this.scene.room) return;


    if (this.dragState.source === "chest") {
      const slotIndex = this.scene.hotBar.getSlotIndexAtScreenPoint(
        pointer.x,
        pointer.y
      );
      if (slotIndex === -1) return; // Thả ra ngoài HotBar -> không làm gì

      const item = this.dragState.item;
      if (!this.scene.hotBar.isValidSlotForItem(slotIndex, item)) {
         console.warn(`[HotBar] Không thể đặt "${item.itemTypeId}" (loại: ${item.category}) vào ô số ${slotIndex}`);
         return; 
      }
      if(this.scene.hotBar.getSlot(slotIndex) !== null){
        console.warn(`o so ${slotIndex} da chua do tuong tu!`);
        return;
      }

      // Gửi đúng message mà MyRoom.ts trên backend đang lắng nghe
      if (item.category === "weapon") {
        this.scene.room.send("equipWeapon", { id: item.itemId });
      } else if (item.category === "gear") {
        this.scene.room.send("equipGear", { id: item.itemId });
      } else if (item.category === "consummable") {
        this.scene.room.send("pickup", { index: slotIndex, id: item.itemId });
      }
      return;
    }

    //Kéo từ HotBar -> thả ra ngoài thanh HotBar (về map)
    if (this.dragState.source === "hotbar") {
      if (!this.scene.hotBar.containsScreenPoint(pointer.x, pointer.y)) {
        // Gửi index ô cần vứt 
        this.scene.room.send("drop", { index: this.dragState.slotIndex });
      }
    }
  }

  private endDrag(): void {
    this.dragState = null;
    this.scene.hotBar.highlightDropTargets(null, -1);
    this.destroyGhost();
  }

  private destroyGhost(): void {
    this.ghostContainer?.destroy(true);
    this.ghostContainer = null;
    this.ghostHint = null;
  }
}