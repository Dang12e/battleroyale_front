import { GameObjects } from "phaser";
import { ItemState } from "../../schemas/ItemState";
import EventEmitter from "eventemitter3";
import { DataEventEmitter } from "../eventEmitter/EventEmiter";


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
  public readonly x: number;
  public readonly y: number;
  public itemsList: Array<ItemState> = new Array<ItemState>();
  public sprite:GameObjects.Sprite;

  constructor(config: CellConfig) {
    this.col = config.col;
    this.row = config.row;
    this.x = config.offsetX + config.col * config.cellSize;
    this.y = config.offsetY + config.row * config.cellSize;
  }

  public pushItem(itemState: ItemState): void {
    this.itemsList.push(itemState);
    DataEventEmitter.emiiter.emit("items:add",itemState);
  }

  public removeItem(itemState:ItemState): void {
    this.itemsList = this.itemsList.filter((item) => item==itemState);
    DataEventEmitter.emiiter.emit("items:remove",itemState);
  }

  
}