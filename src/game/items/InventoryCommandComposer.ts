import { Room } from "@colyseus/sdk";
import { ItemState } from "../../schemas/ItemState";
import { MyRoomState } from "../../schemas/MyRoomState";
import {
  ARMOR_SLOT_INDEX,
  HotBar,
  ITEM_SLOT_START,
  WEAPON_SLOT_INDEX,
} from "../ui/HotBar";

export interface PickupCommand {
  type: "pickup";
  payload: { index: number; id: string };
}

export interface DropCommand {
  type: "drop";
  payload: { index: number };
}

export interface SwapCommand {
  type: "swap";
  payload: { fromIndex: number; toIndex: number };
}

export type InventoryCommand = PickupCommand | DropCommand | SwapCommand;

export type ComposeResult<T extends InventoryCommand> =
  | { ok: true; command: T }
  | { ok: false; reason: string; color?: string };

/**
 * Chuyên trách soạn & kiểm tra hợp lệ các command pickup (loot), drop, swap
 * trước khi gửi lên Colyseus server.
 */
export class InventoryCommandComposer {
  private room: Room<MyRoomState> | null = null;

  constructor(
    private readonly hotBar: HotBar,
    private readonly onNotice?: (message: string, color?: string) => void
  ) {}

  public bindRoom(room: Room<MyRoomState>): void {
    this.room = room;
  }

  public composePickup(item: ItemState, preferredSlot?: number): ComposeResult<PickupCommand> {
    let targetSlot = preferredSlot;

    if (targetSlot !== undefined) {
      if (!this.hotBar.isValidSlotForItem(targetSlot, item)) {
        const reason =
          targetSlot === WEAPON_SLOT_INDEX
            ? "Ô 1 chỉ chứa vũ khí (Kiếm / Búa)!"
            : "Ô 2 chỉ chứa Giáp!";
        return { ok: false, reason, color: "#f87171" };
      }
    } else {
      targetSlot = this.pickSmartSlot(item);
    }

    return {
      ok: true,
      command: {
        type: "pickup",
        payload: {
          index: targetSlot,
          id: item.itemId,
        },
      },
    };
  }

  public composeDrop(slotIndex: number): ComposeResult<DropCommand> {
    const item = this.hotBar.getSlot(slotIndex);
    if (!item) {
      return { ok: false, reason: "Ô đang chọn trống, không có đồ để thả!", color: "#94a3b8" };
    }
    return {
      ok: true,
      command: {
        type: "drop",
        payload: { index: slotIndex },
      },
    };
  }

  public composeSwap(fromIndex: number, toIndex: number): ComposeResult<SwapCommand> {
    if (fromIndex === toIndex) {
      return { ok: false, reason: "" };
    }
    const fromItem = this.hotBar.getSlot(fromIndex);
    if (!fromItem) {
      return { ok: false, reason: "Ô nguồn đang trống!", color: "#94a3b8" };
    }
    if (!this.hotBar.isValidSlotForItem(toIndex, fromItem)) {
      const reason =
        toIndex === WEAPON_SLOT_INDEX
          ? "Ô 1 chỉ chứa vũ khí (Kiếm / Búa)!"
          : "Ô 2 chỉ chứa Giáp!";
      return { ok: false, reason, color: "#f87171" };
    }

    const toItem = this.hotBar.getSlot(toIndex);
    if (toItem && !this.hotBar.isValidSlotForItem(fromIndex, toItem)) {
      const reason =
        fromIndex === WEAPON_SLOT_INDEX
          ? "Không thể hoán đổi: Ô 1 chỉ chứa vũ khí!"
          : "Không thể hoán đổi: Ô 2 chỉ chứa Giáp!";
      return { ok: false, reason, color: "#f87171" };
    }

    return {
      ok: true,
      command: {
        type: "swap",
        payload: { fromIndex, toIndex },
      },
    };
  }

  /**
   * Soạn command đổi nhanh cho phím Z:
   * - Đang chọn ô 3..7 có Vũ khí -> chuyển lên Ô 1
   * - Đang chọn ô 3..7 có Giáp -> chuyển lên Ô 2
   * - Đang chọn Ô 1 -> tự đổi với vũ khí đầu tiên ở ô 3..7
   */
  public composeQuickSwap(): ComposeResult<SwapCommand> {
    const selected = this.hotBar.getSelectedIndex();
    const item = this.hotBar.getSlot(selected);

    if (selected >= ITEM_SLOT_START) {
      if (!item) {
        return { ok: false, reason: "Ô đang chọn trống, không có đồ để đổi!", color: "#94a3b8" };
      }
      if (item.category === "weapon") {
        return this.composeSwap(selected, WEAPON_SLOT_INDEX);
      }
      if (item.itemTypeId === "Armor") {
        return this.composeSwap(selected, ARMOR_SLOT_INDEX);
      }
      return {
        ok: false,
        reason: "Phím Z dùng để đổi Vũ khí lên Ô 1 hoặc Giáp lên Ô 2!",
        color: "#facc15",
      };
    }

    if (selected === WEAPON_SLOT_INDEX) {
      const bagWeaponSlot = this.hotBar.findFirstBagSlotByCategory("weapon");
      if (bagWeaponSlot !== -1) {
        return this.composeSwap(bagWeaponSlot, WEAPON_SLOT_INDEX);
      }
      return {
        ok: false,
        reason: "Không có vũ khí nào khác ở ô 3-7 để đổi!",
        color: "#94a3b8",
      };
    }

    return { ok: false, reason: "" };
  }

  public sendPickup(item: ItemState, preferredSlot?: number): boolean {
    return this.dispatch(this.composePickup(item, preferredSlot));
  }

  public sendDrop(slotIndex: number): boolean {
    return this.dispatch(this.composeDrop(slotIndex));
  }

  public sendSwap(fromIndex: number, toIndex: number): boolean {
    return this.dispatch(this.composeSwap(fromIndex, toIndex));
  }

  public sendQuickSwap(): boolean {
    return this.dispatch(this.composeQuickSwap());
  }

  public dispatch<T extends InventoryCommand>(result: ComposeResult<T>): boolean {
    if (!result.ok) {
      if (result.reason) {
        this.onNotice?.(result.reason, result.color ?? "#facc15");
      }
      return false;
    }
    if (!this.room) return false;
    this.room.send(result.command.type, result.command.payload);
    return true;
  }

  private pickSmartSlot(item: ItemState): number {
    if (item.category === "weapon") {
      if (!this.hotBar.getSlot(WEAPON_SLOT_INDEX)) return WEAPON_SLOT_INDEX;
      const emptyBag = this.hotBar.getFirstEmptyBagSlot();
      if (emptyBag !== -1) return emptyBag;
      const selected = this.hotBar.getSelectedIndex();
      return selected === WEAPON_SLOT_INDEX || selected >= ITEM_SLOT_START
        ? selected
        : ITEM_SLOT_START;
    }

    if (item.itemTypeId === "Armor") {
      if (!this.hotBar.getSlot(ARMOR_SLOT_INDEX)) return ARMOR_SLOT_INDEX;
      const emptyBag = this.hotBar.getFirstEmptyBagSlot();
      return emptyBag !== -1 ? emptyBag : ARMOR_SLOT_INDEX;
    }

    const emptyBag = this.hotBar.getFirstEmptyBagSlot();
    if (emptyBag !== -1) return emptyBag;
    const selected = this.hotBar.getSelectedIndex();
    return selected >= ITEM_SLOT_START ? selected : ITEM_SLOT_START;
  }
}
