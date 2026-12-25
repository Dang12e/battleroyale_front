import { Room } from "@colyseus/sdk";
import { GameObjects, Scale, Scene, Scenes, Structs, Time, Tweens } from "phaser";
import type { MyRoomState } from "../../schemas/MyRoomState";
import { ItemCode, ItemLogicRegistery } from "../items/ItemLogicRegistery";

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

export interface MatchHudAlertsOptions {
  room: Room<MyRoomState>;
  parent?: GameObjects.Layer | GameObjects.Container;
  durationMs?: number;
}

export class MatchHudAlerts {
  private readonly container: GameObjects.Container;
  private readonly roomUnsubs: Array<() => void> = [];
  private readonly slotSnapshots: Array<SlotItemSnapshot | null> = Array(5).fill(null);
  private readonly durationMs: number;

  private toast?: GameObjects.Container;
  private hideTimer?: Time.TimerEvent;
  private fadeTween?: Tweens.Tween;
  private pendingPickupAt = 0;
  private pendingDropAt = 0;
  private isDestroyed = false;

  private readonly handleResize = (size: Structs.Size): void => {
    this.toast?.setX(size.width / 2);
  };

  constructor(private readonly scene: Scene, options: MatchHudAlertsOptions) {
    this.durationMs = options.durationMs ?? 2200;
    this.container = scene.add.container(0, 0).setScrollFactor(0).setDepth(850);
    if (options.parent) {
      options.parent.add(this.container);
    } else {
      scene.add.existing(this.container);
    }

    scene.scale.on(Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);
    this.bindRoom(options.room);
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.clearToast();
    for (const unsubscribe of this.roomUnsubs) unsubscribe();
    this.roomUnsubs.length = 0;
    this.scene.scale.off(Scale.Events.RESIZE, this.handleResize, this);
    this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);
    this.container.destroy(true);
  }

  private bindRoom(room: Room<MyRoomState>): void {
    this.roomUnsubs.push(
      room.onMessage("pickup_command_queued", () => {
        this.pendingPickupAt = Date.now();
      }),
      room.onMessage("drop_command_queued", () => {
        this.pendingDropAt = Date.now();
      }),
      room.onMessage<InventoryChangePayload>("inventory:change", (payload) => {
        if (payload) this.handleInventoryChange(payload);
      })
    );
  }

  private handleInventoryChange(payload: InventoryChangePayload): void {
    const slot = payload.index;
    if (slot === undefined || !Number.isInteger(slot) || slot < 0 || slot >= this.slotSnapshots.length) {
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

    if (next && (!previous || previous.itemId !== next.itemId)) {
      this.showPickup(next.code);
    } else if (
      next &&
      previous &&
      previous.itemId === next.itemId &&
      previous.durability > 0 &&
      next.durability <= 0
    ) {
      this.showBroken(next.code);
    } else if (!next && previous) {
      const lastCommandAt = Math.max(this.pendingPickupAt, this.pendingDropAt);
      const recentCommand = lastCommandAt > 0 && now - lastCommandAt < 800;
      if (previous.code === ItemCode.armor && !recentCommand && previous.durability <= 1) {
        this.showBroken(previous.code);
      } else {
        this.showDrop(previous.code);
      }
    }
  }

  private showPickup(code: number): void {
    this.showToast(`Nhặt được: ${this.getItemName(code)}`);
  }

  private showDrop(code: number): void {
    this.showToast(`Đã thả: ${this.getItemName(code)}`);
  }

  private showBroken(code: number): void {
    this.showToast(`${this.getItemName(code)} đã hết độ bền!`);
  }

  private getItemName(code: number): string {
    return ItemLogicRegistery.getItemLogic(code)?.displayName ?? "Vật phẩm";
  }

  private showToast(message: string): void {
    if (this.isDestroyed) return;
    this.clearToast();

    const label = this.scene.add.text(0, 0, message, {
      fontFamily: "monospace",
      fontSize: "14px",
      fontStyle: "bold",
      color: "#ffffff",
    }).setOrigin(0.5);

    const background = this.scene.add.rectangle(
      0,
      0,
      label.width + 28,
      label.height + 16,
      0x111827,
      0.9
    ).setStrokeStyle(1, 0x94a3b8, 0.75);

    const toast = this.scene.add
      .container(this.scene.scale.width / 2, 34, [background, label])
      .setAlpha(0)
      .setScale(0.96);
    this.container.add(toast);
    this.toast = toast;

    this.scene.tweens.add({
      targets: toast,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      y: 42,
      duration: 140,
      ease: "Cubic.easeOut",
    });

    this.hideTimer = this.scene.time.delayedCall(this.durationMs, () => {
      this.fadeTween = this.scene.tweens.add({
        targets: toast,
        alpha: 0,
        y: toast.y - 6,
        duration: 160,
        onComplete: () => {
          if (this.toast === toast) this.clearToast();
        },
      });
    });
  }

  private clearToast(): void {
    this.hideTimer?.remove(false);
    this.fadeTween?.stop();
    this.toast?.destroy(true);
    this.hideTimer = undefined;
    this.fadeTween = undefined;
    this.toast = undefined;
  }
}
