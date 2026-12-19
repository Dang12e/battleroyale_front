import { Room } from "@colyseus/sdk";
import * as Phaser from "phaser";
import { ItemState } from "../../schemas/ItemState";
import { MyRoomState } from "../../schemas/MyRoomState";
import { Player } from "../entities/Player";
import { ui } from "../eventEmitter/EventEmiter";
import { DropListView } from "../ui/DropList";
import {
  ARMOR_SLOT_INDEX,
  HotBar,
  ITEM_SLOT_START,
  WEAPON_SLOT_INDEX,
} from "../ui/HotBar";
import { DroppedItemsController } from "./DroppedItemsController";
import { InventoryCommandComposer } from "./InventoryCommandComposer";
import { InventoryDragDropHandler } from "./InventoryDragDropHandler";
import { getItemDisplayMeta } from "./ItemIconGenerator";

export interface InventoryControllerConfig {
  uiParent: Phaser.GameObjects.Container;
  droppedItems: DroppedItemsController;
  onNotice?: (message: string, color?: string) => void;
}

export interface AttackPrecheckResult {
  canAttack: boolean;
  isConsumable?: boolean;
  lockDurationMs: number;
  reason?: string;
}

const WEAPON_LOCK_MS: Record<string, number> = {
  Sword: 300,
  Hammer: 1000,
};

/**
 * Điều phối giữa mạng Colyseus, EventEmitter (`ui`), phím tắt (1..7, E, Q, Z),
 * InventoryCommandComposer và InventoryDragDropHandler.
 */
export class InventoryController {
  private readonly scene: Phaser.Scene;
  private readonly hotBar: HotBar;
  private readonly dropList: DropListView;
  private readonly droppedItems: DroppedItemsController;
  private readonly commandComposer: InventoryCommandComposer;
  private readonly dragDropHandler: InventoryDragDropHandler;
  private readonly onNotice?: (message: string, color?: string) => void;

  private readonly lastNearbyById = new Map<string, ItemState>();
  private nearbyItems: ItemState[] = [];

  constructor(scene: Phaser.Scene, config: InventoryControllerConfig) {
    this.scene = scene;
    this.droppedItems = config.droppedItems;
    this.onNotice = config.onNotice;

    this.hotBar = new HotBar(scene, config.uiParent);
    this.dropList = new DropListView(scene, 55, config.uiParent);
    this.commandComposer = new InventoryCommandComposer(this.hotBar, this.onNotice);
    this.dragDropHandler = new InventoryDragDropHandler(
      scene,
      config.uiParent,
      this.hotBar,
      this.dropList,
      this.commandComposer
    );

    this.bindKeyboard();
  }

  public bindRoom(room: Room<MyRoomState>): void {
    this.commandComposer.bindRoom(room);

    room.onMessage("inventorychange", (payload: { index: number; item: ItemState | null }) => {
      const item = payload.item;
      if (item && item.itemId && item.itemId !== "none") {
        ui.emit("hotbar:change", payload.index, item);
      } else {
        ui.emit("hotbar:remove", payload.index);
      }
    });

    room.onMessage("swap_completed", (payload: { fromIndex: number; toIndex: number }) => {
      if (payload.toIndex === WEAPON_SLOT_INDEX) {
        ui.emit("hotbar:select", WEAPON_SLOT_INDEX);
        this.onNotice?.("Đã đổi vũ khí lên Ô 1!", "#4ade80");
      } else if (payload.toIndex === ARMOR_SLOT_INDEX) {
        this.onNotice?.("Đã trang bị Giáp vào Ô 2!", "#38bdf8");
      }
    });

    room.onMessage("equip", (payload: { index: number; itemType: string }) => {
      const slotItem = this.hotBar.getSlot(payload.index);
      if (slotItem?.itemId) {
        ui.emit("hotbar:equip", slotItem.itemId);
      }
      const meta = getItemDisplayMeta(payload.itemType);
      this.onNotice?.(`Trang bị ${meta.label} (${meta.statHint})`, "#4ade80");
    });

    room.onMessage("unequip", () => {
      this.onNotice?.("Đã tháo trang bị", "#94a3b8");
    });

    room.onMessage("pickup_command_queued", () => {});
    room.onMessage("drop_command_queued", () => {});

    room.onMessage("command_error:invalid_item", (payload?: { message?: string }) => {
      this.onNotice?.(payload?.message ?? "Vật phẩm không còn trên đất", "#facc15");
    });

    room.onMessage("command_error:invalid_position", (payload?: { message?: string }) => {
      this.onNotice?.(payload?.message ?? "Hãy lại gần hơn để nhặt", "#facc15");
    });

    room.onMessage("command_error:invalid_slot", (payload?: { message?: string }) => {
      this.onNotice?.(payload?.message ?? "Ô này không chứa được vật phẩm này", "#f87171");
    });
  }

  public getSelectedSlot(): number {
    return this.hotBar.getSelectedIndex();
  }

  public precheckAttack(): AttackPrecheckResult {
    const selected = this.hotBar.getSelectedIndex();
    const selectedItem = this.hotBar.getSlot(selected);

    if (selected >= ITEM_SLOT_START && selectedItem?.category === "weapon") {
      return {
        canAttack: false,
        lockDurationMs: 0,
        reason: "Vũ khí ở ô 3-7 không dùng được! Nhấn Z để chuyển lên ô 1.",
      };
    }

    if (selectedItem?.category === "consummable") {
      return {
        canAttack: true,
        isConsumable: true,
        lockDurationMs: 0,
      };
    }

    const weaponInSlot1 = this.hotBar.getSlot(WEAPON_SLOT_INDEX);
    if (!weaponInSlot1 || weaponInSlot1.category !== "weapon") {
      return {
        canAttack: false,
        lockDurationMs: 0,
      };
    }

    const lockDurationMs = WEAPON_LOCK_MS[weaponInSlot1.itemTypeId] ?? 300;
    return {
      canAttack: true,
      isConsumable: false,
      lockDurationMs,
    };
  }

  public isPointerOverUI(screenX: number, screenY: number): boolean {
    if (this.dragDropHandler.isDragging()) return true;
    if (this.hotBar.resolveHitZoneAt(screenX, screenY)) return true;
    if (this.dropList.resolveHitZoneAt(screenX, screenY)) return true;
    return false;
  }

  /**
   * Phát sự kiện droplist:add / droplist:remove qua EventEmitter chung
   * khi danh sách vật phẩm quanh người chơi thay đổi.
   */
  public updateNearby(localPlayer: Player | null, forceRefresh = false): void {
    if (!localPlayer) return;
    const nearby = this.droppedItems.getNearbyItems(localPlayer.x, localPlayer.y, 2.0);
    this.nearbyItems = nearby;
    this.dropList.setCurrentCell(localPlayer.gridPos.x, localPlayer.gridPos.y);

    if (nearby.length === 0) {
      if (this.lastNearbyById.size > 0 || this.dropList.getIsOpen()) {
        this.lastNearbyById.clear();
        ui.emit("droplist:clear");
      }
      return;
    }

    const nextIds = new Set(nearby.map((it) => it.itemId));

    // Xóa các món đã đi ra xa hoặc đã bị nhặt
    for (const oldId of Array.from(this.lastNearbyById.keys())) {
      if (!nextIds.has(oldId)) {
        this.lastNearbyById.delete(oldId);
        ui.emit("droplist:remove", oldId);
      }
    }

    // Thêm hoặc cập nhật các món mới vào tầm nhặt
    for (const item of nearby) {
      const prev = this.lastNearbyById.get(item.itemId);
      if (forceRefresh || !prev || prev.durability !== item.durability) {
        this.lastNearbyById.set(item.itemId, item);
        ui.emit("droplist:add", item);
      }
    }
  }

  public requestPickup(item: ItemState, preferredSlot?: number): void {
    this.commandComposer.sendPickup(item, preferredSlot);
  }

  public requestDrop(slotIndex: number): void {
    this.commandComposer.sendDrop(slotIndex);
  }

  public requestSwap(fromIndex: number, toIndex: number): void {
    this.commandComposer.sendSwap(fromIndex, toIndex);
  }

  public handleQuickSwapKey(): void {
    this.commandComposer.sendQuickSwap();
  }

  private bindKeyboard(): void {
    const kb = this.scene.input.keyboard;
    if (!kb) return;

    const slotCodes = [
      Phaser.Input.Keyboard.KeyCodes.ONE,
      Phaser.Input.Keyboard.KeyCodes.TWO,
      Phaser.Input.Keyboard.KeyCodes.THREE,
      Phaser.Input.Keyboard.KeyCodes.FOUR,
      Phaser.Input.Keyboard.KeyCodes.FIVE,
      Phaser.Input.Keyboard.KeyCodes.SIX,
      Phaser.Input.Keyboard.KeyCodes.SEVEN,
    ];

    slotCodes.forEach((code, idx) => {
      kb.addKey(code).on("down", () => {
        ui.emit("hotbar:select", idx);
      });
    });

    // E: Nhặt món gần nhất
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.E).on("down", () => {
      if (this.nearbyItems.length > 0) {
        this.commandComposer.sendPickup(this.nearbyItems[0]);
      } else {
        this.onNotice?.("Không có vật phẩm nào gần bạn để nhặt", "#94a3b8");
      }
    });

    // Q: Thả món ở ô đang chọn
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q).on("down", () => {
      this.commandComposer.sendDrop(this.hotBar.getSelectedIndex());
    });

    // Z: Chuyển vũ khí ở ô 3..7 lên ô 1 (hoặc Giáp lên ô 2)
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z).on("down", () => {
      this.commandComposer.sendQuickSwap();
    });
  }
}
