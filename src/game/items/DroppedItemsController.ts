import { Callbacks, Room } from "@colyseus/sdk";
import * as Phaser from "phaser";
import { ItemState } from "../../schemas/ItemState";
import { MyRoomState } from "../../schemas/MyRoomState";
import { GridData } from "../gamedata/GridData";
import { getItemDisplayMeta } from "./ItemIconGenerator";

interface DroppedItemVisual {
  item: ItemState;
  container: Phaser.GameObjects.Container;
  worldX: number;
  worldY: number;
}

export interface DroppedItemsControllerConfig {
  coordScale: number;
  depth?: number;
  onWorldObjectCreated?: (obj: Phaser.GameObjects.GameObject) => void;
  onItemsChanged?: () => void;
}

/**
 * Quản lý & vẽ toàn bộ vật phẩm rơi trên bản đồ đồng bộ từ room.state.droppedItems.
 */
export class DroppedItemsController {
  private readonly itemsById = new Map<string, DroppedItemVisual>();
  private readonly coordScale: number;
  private readonly depth: number;
  private readonly onWorldObjectCreated?: (obj: Phaser.GameObjects.GameObject) => void;
  private readonly onItemsChanged?: () => void;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly gridData: GridData,
    config: DroppedItemsControllerConfig
  ) {
    this.coordScale = config.coordScale;
    this.depth = config.depth ?? 7;
    this.onWorldObjectCreated = config.onWorldObjectCreated;
    this.onItemsChanged = config.onItemsChanged;
  }

  public bindRoom(room: Room<MyRoomState>): void {
    const callbacks = Callbacks.get(room);

    callbacks.onAdd("droppedItems", (item: ItemState) => {
      this.spawnVisual(item);
      const cell = this.gridData.getCell({
        x: Math.floor(item.x),
        y: Math.floor(item.y),
      });
      cell?.pushItem(item);
      this.onItemsChanged?.();
    });

    callbacks.onRemove("droppedItems", (item: ItemState) => {
      this.removeVisual(item.itemId);
      const cell = this.gridData.getCell({
        x: Math.floor(item.x),
        y: Math.floor(item.y),
      });
      cell?.removeItemById(item.itemId);
      this.onItemsChanged?.();
    });
  }

  public getNearbyItems(worldX: number, worldY: number, radiusTiles = 2.0): ItemState[] {
    const maxDistSq = (radiusTiles * this.coordScale) ** 2;
    const found: Array<{ item: ItemState; distSq: number }> = [];

    this.itemsById.forEach((entry) => {
      const dx = entry.worldX - worldX;
      const dy = entry.worldY - worldY;
      const distSq = dx * dx + dy * dy;
      if (distSq <= maxDistSq) {
        found.push({ item: entry.item, distSq });
      }
    });

    found.sort((a, b) => a.distSq - b.distSq);
    return found.map((f) => f.item);
  }

  private spawnVisual(item: ItemState): void {
    if (this.itemsById.has(item.itemId)) return;

    const worldX = item.x * this.coordScale;
    const worldY = item.y * this.coordScale;
    const meta = getItemDisplayMeta(item.itemTypeId);

    const container = this.scene.add.container(worldX, worldY).setDepth(this.depth);

    const glow = this.scene.add.circle(0, 1, 6, meta.accentColor, 0.25);
    const iconKey = this.scene.textures.exists(item.itemTypeId) ? item.itemTypeId : "Sword";
    const icon = this.scene.add.image(0, 0, iconKey).setDisplaySize(12, 12);

    container.add([glow, icon]);
    this.onWorldObjectCreated?.(container);

    this.scene.tweens.add({
      targets: icon,
      y: -2,
      duration: 750,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    this.itemsById.set(item.itemId, {
      item,
      container,
      worldX,
      worldY,
    });
  }

  private removeVisual(itemId: string): void {
    const entry = this.itemsById.get(itemId);
    if (!entry) return;
    entry.container.destroy();
    this.itemsById.delete(itemId);
  }
}
