import { ItemState } from "../../schemas/ItemState";
import { ChestSpritePool } from "./ObjPools/ChestSpritePool";
import { Player } from "./Presentation/Player";

export interface CellConfig {
  col: number;
  row: number;
  offsetX: number;
  offsetY: number;
  cellSize: number;
}

export class Cell {
  public readonly col: number;
  public readonly row: number;
  public readonly x: number; // Tọa độ world góc trên-trái X
  public readonly y: number; // Tọa độ world góc trên-trái Y
  public readonly size: number;
  public hasChest = false;
  public itemsList: Array<ItemState> = new Array<ItemState>();
  public player: Player | null = null;

  // Lưu tham chiếu sprite rương đang đặt trên ô này để khi hết đồ thì trả về pool
  private chestSprite: Phaser.GameObjects.Sprite | null = null;

  constructor(config: CellConfig) {
    this.col = config.col;
    this.row = config.row;
    this.size = config.cellSize;
    this.x = config.offsetX + config.col * config.cellSize;
    this.y = config.offsetY + config.row * config.cellSize;
  }

  public get centerX(): number {
    return this.x + this.size / 2;
  }

  public get centerY(): number {
    return this.y + this.size / 2;
  }

  public containsWorldPoint(worldX: number, worldY: number): boolean {
    return (
      worldX >= this.x &&
      worldX < this.x + this.size &&
      worldY >= this.y &&
      worldY < this.y + this.size
    );
  }

  // Lấy 1 sprite rương từ pool đặt vào giữa ô nếu ô chưa có rương
  public getChest(chestspritespool: ChestSpritePool): void {
    if (!this.hasChest) {
      this.chestSprite = chestspritespool.acquire(this.centerX, this.centerY, 0);
      this.hasChest = true;
    }
  }

  // Thêm item rơi vào danh sách của ô
  public pushItem(itemState: ItemState): void {
    this.itemsList.push(itemState);
  }

  // Xóa item theo itemId (khi người chơi đã nhặt món đó đi)
  public removeItemById(itemId: string): void {
    this.itemsList = this.itemsList.filter((item) => item.itemId !== itemId);
  }

  // Nếu ô không còn item nào nữa thì ẩn rương và trả sprite về pool
  public releaseChestIfEmpty(chestspritespool: ChestSpritePool): void {
    if (this.itemsList.length === 0 && this.chestSprite) {
      chestspritespool.release(this.chestSprite);
      this.chestSprite = null;
      this.hasChest = false;
    }
  }

  public removePlayer(): void {
    this.player = null;
  }

  public setPlayer(player: Player): void {
    this.player = player;
  }
}