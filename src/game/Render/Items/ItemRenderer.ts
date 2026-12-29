import { ItemState } from "../../../schemas/ItemState";
import { DataEventEmitter } from "../../eventEmitter/EventEmiter";
import { GridData } from "../../gamedata/GridData";
import { ChestSpritePool } from "../../SpritePools/ChestSpritePool";

export class ItemRenderer {
  private readonly gridData: GridData;
  private readonly chestPool: ChestSpritePool;
  private readonly handleAdd: (item: ItemState) => void;
  private readonly handleRemove: (item: ItemState) => void;
  private destroyed = false;

  constructor(gridData: GridData, chestPool: ChestSpritePool) {
    this.gridData = gridData;
    this.chestPool = chestPool;

    this.handleAdd = (item: ItemState) => {
      if (this.destroyed) return;
      const cell = this.gridData.getCell({ x: item.x, y: item.y });
      if (!cell || cell.sprite) return;

      const offset = this.gridData.cellSize / 2;
      const sprite = this.chestPool.acquire(cell.x + offset, cell.y + offset);
      if (sprite) cell.sprite = sprite; // chỉ gán nếu acquire thành công
    };

    this.handleRemove = (item: ItemState) => {
      if (this.destroyed) return;
      const cell = this.gridData.getCell({ x: item.x, y: item.y });
      if (cell && cell.itemsList.length === 0 && cell.sprite) {
        this.chestPool.release(cell.sprite);
        cell.sprite = undefined;
      }
    };

    DataEventEmitter.emiiter.on('items:add', this.handleAdd);
    DataEventEmitter.emiiter.on('items:remove', this.handleRemove);
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    DataEventEmitter.emiiter.off('items:add', this.handleAdd);
    DataEventEmitter.emiiter.off('items:remove', this.handleRemove);
  }
}