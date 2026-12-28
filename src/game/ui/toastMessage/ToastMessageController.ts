
import { Room } from "@colyseus/sdk";
import {
  GameObjects,
  Scene,
  Scenes,
  Scale,
  Structs,
} from "phaser";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { ToastMessage } from "./ToastMessage";
import { ItemCode, ItemLogicRegistery } from "../../items/ItemLogicRegistery";


interface InventoryChangePayload {
  index?: number;
  item?: {
    itemId?: string;
    code?: number;
    durability?: number;
  } | null;
}

interface SlotItemSnapshot {
  itemId: string;
  code: number;
  durability: number;
}

export interface ToastControllerOptions {
  room: Room<MyRoomState>;
  parent?: GameObjects.Layer | GameObjects.Container;
  durationMs?: number;
}

export class ToastController {
  private readonly toast: ToastMessage;

  private readonly roomUnsubs: Array<() => void> = [];

  private readonly slotSnapshots: Array<SlotItemSnapshot | null> =
    Array(5).fill(null);

  private pendingPickupAt = 0;
  private pendingDropAt = 0;

  private isDestroyed = false;

  constructor(
    private readonly scene: Scene,
    options: ToastControllerOptions
  ) {
    this.toast = new ToastMessage(scene, {
      parent: options.parent,
      durationMs: options.durationMs,
    });

    scene.events.once(
      Scenes.Events.SHUTDOWN,
      this.destroy,
      this
    );

    this.bindRoom(options.room);
  }

  public destroy(): void {
    if (this.isDestroyed) return;

    this.isDestroyed = true;

    for (const unsubscribe of this.roomUnsubs) {
      unsubscribe();
    }

    this.roomUnsubs.length = 0;

    this.scene.events.off(
      Scenes.Events.SHUTDOWN,
      this.destroy,
      this
    );

    this.toast.destroy();
  }

  private bindRoom(room: Room<MyRoomState>): void {
    this.roomUnsubs.push(
      room.onMessage("pickup_command_queued", () => {
        this.pendingPickupAt = Date.now();
      }),

      room.onMessage("drop_command_queued", () => {
        this.pendingDropAt = Date.now();
      }),

      room.onMessage<InventoryChangePayload>(
        "inventory:change",
        (payload) => {
          if (payload) {
            this.handleInventoryChange(payload);
          }
        }
      )
    );
  }

  private handleInventoryChange(
    payload: InventoryChangePayload
  ): void {
    const slot = payload.index;

    if (
      slot === undefined ||
      !Number.isInteger(slot) ||
      slot < 0 ||
      slot >= this.slotSnapshots.length
    ) {
      return;
    }

    const previous = this.slotSnapshots[slot];
    const item = payload.item;

    const next =
      item &&
      typeof item.itemId === "string" &&
      item.itemId !== "none" &&
      typeof item.code === "number" &&
      item.code !== ItemCode.none
        ? {
            itemId: item.itemId,
            code: item.code,
            durability: item.durability ?? 0,
          }
        : null;

    this.slotSnapshots[slot] = next;

    const now = Date.now();

    // Pickup
    if (next && (!previous || previous.itemId !== next.itemId)) {
      this.toast.show(
        `Nhặt được: ${this.getItemName(next.code)}`
      );
    }

    // Broken
    else if (
      next &&
      previous &&
      previous.itemId === next.itemId &&
      previous.durability > 0 &&
      next.durability <= 0
    ) {
      this.toast.show(
        `${this.getItemName(next.code)} đã hết độ bền!`
      );
    }

    // Drop or broken armor
    else if (!next && previous) {
      const lastCommandAt = Math.max(
        this.pendingPickupAt,
        this.pendingDropAt
      );

      const recentCommand =
        lastCommandAt > 0 && now - lastCommandAt < 800;

      if (
        previous.code === ItemCode.armor &&
        !recentCommand &&
        previous.durability <= 1
      ) {
        this.toast.show(
          `${this.getItemName(previous.code)} đã hết độ bền!`
        );
      } else {
        this.toast.show(
          `Đã thả: ${this.getItemName(previous.code)}`
        );
      }
    }
  }

  private getItemName(code: number): string {
    return (
      ItemLogicRegistery.getItemLogic(code)?.displayName ??
      "Vật phẩm"
    );
  }
}
