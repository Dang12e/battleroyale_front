import { Callbacks, Room } from "@colyseus/sdk";
import { Cell } from "./Cell";
import { MyRoomState } from "../../schemas/MyRoomState";
import { StateCallbackStrategy } from "@colyseus/schema";

export interface GridDataConfig {
    room: Room<MyRoomState>;
    offsetX?: number;
    offsetY?: number;
    width: number;     // number of columns
    height: number;    // number of rows
    cellSize: number; 
    collision?:boolean[][]; // cell size in pixels
}

export class GridData {
    public readonly offsetX: number;
    public readonly offsetY: number;
    public readonly width: number;
    public readonly height: number;
    public readonly cellSize: number;
    public readonly room: Room<MyRoomState>;
    private readonly cells: Cell[][];

    private destroyed = false;
    private readonly callbacks: StateCallbackStrategy<MyRoomState>;
    private readonly handleAdd: (item: any) => void;
   private readonly handleRemove: (item: any) => void;

    constructor(config: GridDataConfig) {
        if (config.width <= 0 || config.height <= 0) {
            throw new Error("GridData width and height must be greater than 0.");
        }
        if (config.cellSize <= 0) {
            throw new Error("GridData cellSize must be greater than 0.");
        }

        this.offsetX = config.offsetX ?? 0;
        this.offsetY = config.offsetY ?? 0;
        this.width = Math.floor(config.width);
        this.height = Math.floor(config.height);
        this.cellSize = config.cellSize;
        this.room = config.room;

        this.cells = this.createCells(config.collision);
        this.subscribeToDroppedItems();

        this.cells = this.createCells(config.collision);
    this.callbacks = Callbacks.get(config.room);
    
    this.handleAdd = (item) => {
      if (this.destroyed) return;
      const cell = this.getCell({ x: item.x, y: item.y });
      cell?.pushItem(item);
    };
    this.handleRemove = (item) => {
      if (this.destroyed) return;
      const cell = this.getCell({ x: item.x, y: item.y });
      cell?.removeItem(item);
    };

    this.callbacks.onAdd("droppedItems", this.handleAdd);
    this.callbacks.onRemove("droppedItems", this.handleRemove);
    }

    private subscribeToDroppedItems(): void {
        const callbacks = Callbacks.get(this.room);
        callbacks.onAdd("droppedItems", (item) => {
            const cell = this.getCell({ x: item.x, y: item.y });
            cell?.pushItem(item);
        });
        callbacks.onRemove("droppedItems", (item) => {
            const cell = this.getCell({ x: item.x, y: item.y });
            cell?.removeItem(item);
        });
    }

    private createCells(collision:boolean[][]|undefined): Cell[][] {
        const grid: Cell[][] = [];

        for (let row = 0; row < this.height; row++) {
            const rowCells: Cell[] = [];
            for (let col = 0; col < this.width; col++) {
                rowCells.push(
                    new Cell({
                        col,
                        row,
                        offsetX: this.offsetX,
                        offsetY: this.offsetY,
                        cellSize: this.cellSize,
                        isWall:(collision)? collision[row][col]:false,
                    })
                );
            }
            grid.push(rowCells);
        }

        return grid;
    }
    public getGridPos(worldX:number,worldY:number):GridPos
    {
        const col=Math.floor((worldX-this.offsetX)/this.cellSize);
        const row=Math.floor((worldY-this.offsetY)/this.cellSize);
        return {
            x:Math.max(0,Math.min(this.width-1,col)),
            y:Math.max(0,Math.min(this.height-1,row))
        };
    }

    public getCell(gridPos:GridPos)
    {
        return this.cells[gridPos.y][gridPos.x];
    }
    public getCellbyWorldPos(worldX:number,worldY:number) :Cell|undefined
    {
        const col=Math.floor((worldX-this.offsetX)/this.cellSize);
        const row=Math.floor((worldY-this.offsetY)/this.cellSize);
        if (col < 0 || col >= this.width || row < 0 || row >= this.height) {
            return undefined;
        }
        return this.cells[row][col];
    }
    public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;

   

    // Clear cells
    for (const row of this.cells) {
      for (const cell of row) {
        cell.sprite?.destroy();
        cell.sprite = undefined;
        cell.itemsList.length = 0;
      }
    }
  }

}

export interface GridPos {
  x: number;
  y: number;
}

