import * as Phaser from "phaser";
import { ItemState } from "../../schemas/ItemState";

// Thanh HotBar ở giữa-dưới màn hình gồm 5 ô:
// Ô 0: Vũ khí (weapon) | Ô 1: Giáp (gear) | Ô 2, 3, 4: Vật phẩm tiêu hao (consummable)

interface HotbarSlotUI {
  bg: Phaser.GameObjects.Rectangle;
  icon: Phaser.GameObjects.Image;
  keyLabel: Phaser.GameObjects.Text;
  subLabel: Phaser.GameObjects.Text;
}

export class HotBar {
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly slotUIs: HotbarSlotUI[] = [];
  private readonly slots: (ItemState | null)[] = [null, null, null, null, null];
  private selectedIndex = 0;

  private readonly slotSize = 52;
  private readonly gap = 8;

  // Callback báo cho ItemDragController khi người chơi bắt đầu kéo 1 ô có đồ
  public onSlotDragStart?: (
    slotIndex: number,
    item: ItemState,
    pointer: Phaser.Input.Pointer
  ) => void;

  // Dùng để phân biệt "click chọn ô" vs "nhấn giữ rồi kéo đi" (vượt quá 6px mới tính là kéo)
  private pendingDrag: { slotIndex: number; startX: number; startY: number } | null = null;
  private readonly dragThreshold = 6;

  // Trạng thái tô màu viền gợi ý khi đang kéo item từ DropList vào HotBar
  private dragPreviewItem: ItemState | null = null;
  private hoveredSlotIndex = -1;

  constructor(scene: Phaser.Scene, parent?: Phaser.GameObjects.Container) {
    this.scene = scene;

    this.root = scene.add.container(0, 0).setDepth(50);
    parent?.add(this.root); // Gắn vào uiContainer để uiCamera vẽ

    this.buildSlots();
    this.updatePosition(scene.scale.width, scene.scale.height);

    // Tự căn lại vị trí khi đổi kích thước cửa sổ
    const onResize = (gameSize: Phaser.Structs.Size) => {
      this.updatePosition(gameSize.width, gameSize.height);
    };

    // Nếu đang giữ chuột trên 1 ô có đồ và di quá 6px -> kích hoạt kéo đồ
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

    // Thả chuột thì hủy trạng thái chờ kéo
    const onPointerUp = () => {
      this.pendingDrag = null;
    };

    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    scene.input.on("pointermove", onPointerMove);
    scene.input.on("pointerup", onPointerUp);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      scene.input.off("pointermove", onPointerMove);
      scene.input.off("pointerup", onPointerUp);
    });
  }

  private buildSlots(): void {
    const totalWidth = 5 * this.slotSize + 4 * this.gap;
    const startX = -totalWidth / 2 + this.slotSize / 2;
    const titles = ["VK", "Giáp", "3", "4", "5"];

    for (let i = 0; i < 5; i++) {
      const x = startX + i * (this.slotSize + this.gap);

      const bg = this.scene.add
        .rectangle(x, 0, this.slotSize, this.slotSize, 0x11151c, 0.9)
        .setStrokeStyle(2, i === this.selectedIndex ? 0xfacc15 : 0x4b586e, 1)
        .setInteractive({ useHandCursor: true })
        .on("pointerdown", (pointer: Phaser.Input.Pointer) => {
          this.selectSlot(i);
          // Nếu ô này đang có item -> ghi nhận điểm bắt đầu để theo dõi xem user có kéo đi không
          if (this.slots[i]) {
            this.pendingDrag = { slotIndex: i, startX: pointer.x, startY: pointer.y };
          }
        });

      const icon = this.scene.add
        .image(x, -2, "")
        .setDisplaySize(28, 28)
        .setVisible(false);

      const keyLabel = this.scene.add
        .text(x - this.slotSize / 2 + 5, -this.slotSize / 2 + 4, titles[i], {
          fontSize: "11px",
          color: "#94a3b8",
        })
        .setOrigin(0, 0);

      const subLabel = this.scene.add
        .text(x, this.slotSize / 2 - 4, "", {
          fontSize: "10px",
          color: "#e2e8f0",
        })
        .setOrigin(0.5, 1);

      this.root.add([bg, icon, keyLabel, subLabel]);
      this.slotUIs.push({ bg, icon, keyLabel, subLabel });
    }
  }

  private updatePosition(screenWidth: number, screenHeight: number): void {
    this.root.setPosition(screenWidth / 2, screenHeight - 44);
  }

  // Cập nhật dữ liệu cho 1 ô (gọi khi nhận message "inventorychange" từ Colyseus)
  public setSlot(index: number, item: ItemState | null): void {
    if (index < 0 || index >= 5) return;
    this.slots[index] = item && item.itemId !== "none" ? item : null;
    this.render();
  }

  public getSlot(index: number): ItemState | null {
    if (index < 0 || index >= 5) return null;
    return this.slots[index];
  }

  // Kiểm tra item có đúng loại cho ô HotBar này không (khớp với InventoryEnum của backend)
  public isValidSlotForItem(slotIndex: number, item: ItemState): boolean {
    if (slotIndex === 0) return item.category === "weapon";
    if (slotIndex === 1) return item.category === "gear";
    if (slotIndex >= 2 && slotIndex <= 4) return item.category === "consummable";
    return false;
  }

  // Kiểm tra tọa độ chuột trên màn hình đang rơi vào ô nào (0..4), không trúng trả về -1
  public getSlotIndexAtScreenPoint(screenX: number, screenY: number): number {
    const localX = screenX - this.root.x;
    const localY = screenY - this.root.y;
    const half = this.slotSize / 2;

    if (Math.abs(localY) > half) return -1;

    for (let i = 0; i < this.slotUIs.length; i++) {
      const slotX = this.slotUIs[i].bg.x;
      if (Math.abs(localX - slotX) <= half) {
        return i;
      }
    }
    return -1;
  }

  // Kiểm tra chuột có đang nằm trong vùng bao của thanh HotBar không (dùng để biết đã kéo ra map chưa)
  public containsScreenPoint(screenX: number, screenY: number): boolean {
    const totalWidth = 5 * this.slotSize + 4 * this.gap;
    const localX = screenX - this.root.x;
    const localY = screenY - this.root.y;
    return (
      Math.abs(localX) <= totalWidth / 2 + 8 &&
      Math.abs(localY) <= this.slotSize / 2 + 8
    );
  }

  // Bật/tắt viền màu gợi ý các ô hợp lệ khi đang kéo đồ từ DropList
  public highlightDropTargets(item: ItemState | null, hoveredSlotIndex = -1): void {
    this.dragPreviewItem = item;
    this.hoveredSlotIndex = hoveredSlotIndex;
    this.render();
  }

  public selectSlot(index: number): void {
    if (index < 0 || index >= 5) return;
    this.selectedIndex = index;
    this.render();
  }

  public render(): void {
    for (let i = 0; i < 5; i++) {
      const item = this.slots[i];
      const ui = this.slotUIs[i];

      // Xác định màu viền cho từng ô
      let strokeColor = i === this.selectedIndex ? 0xfacc15 : 0x4b586e; // Vàng nếu đang chọn
      if (this.dragPreviewItem) {
        const valid = this.isValidSlotForItem(i, this.dragPreviewItem);
        if (i === this.hoveredSlotIndex) {
          strokeColor = valid ? 0x22c55e : 0xef4444; // Xanh lá = thả được, Đỏ = sai ô
        } else if (valid) {
          strokeColor = 0x38bdf8; // Xanh dương = gợi ý ô hợp lệ
        }
      }
      ui.bg.setStrokeStyle(2, strokeColor, 1);

      // Vẽ icon và độ bền nếu ô có item
      if (item) {
        if (this.scene.textures.exists(item.itemTypeId)) {
          ui.icon.setTexture(item.itemTypeId).setVisible(true);
          ui.subLabel.setText(`${item.durability}`);
        } else {
          ui.subLabel.setText(`${item.itemTypeId}\n${item.durability}`);
        }
      } else {
        ui.icon.setVisible(false);
        ui.subLabel.setText("");
      }
    }
  }
}