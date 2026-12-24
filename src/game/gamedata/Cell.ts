import { GameObjects } from "phaser";
import { ItemState } from "../../schemas/ItemState";
import { DataEventEmitter } from "../eventEmitter/EventEmiter";


export interface CellConfig {
  col: number;
  row: number;
  offsetX: number;
  offsetY: number;
  cellSize: number;
  isWall?:boolean;
}

export class Cell {
  public readonly col: number;
  public readonly row: number;
  public readonly x: number;
  public readonly y: number;
  public itemsList: Array<ItemState> = new Array<ItemState>();
  public sprite?:GameObjects.Sprite;
  public isWall:boolean=false;

  constructor(config: CellConfig) {
    this.col = config.col;
    this.row = config.row;
    this.x = config.offsetX + config.col * config.cellSize;
    this.y = config.offsetY + config.row * config.cellSize;
    this.isWall=config.isWall?? false;
  }

  public pushItem(itemState: ItemState): void {
    
    this.itemsList.push(itemState);
    DataEventEmitter.emiiter.emit("items:add",itemState);
  }

  public removeItem(itemState:ItemState): void {
    this.itemsList = this.itemsList.filter((item) => item.itemId!==itemState.itemId);
    DataEventEmitter.emiiter.emit("items:remove",itemState);
  }
  
}