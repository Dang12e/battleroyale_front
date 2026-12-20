import { ItemState } from "../../../schemas/ItemState";

import { GridData } from "../../gamedata/GridData";
import { ChestSpritePool } from "../../SpritePools/ChestSpritePool";
import { DataEventEmitter } from "../../eventEmitter/EventEmiter";

export class ItemRenderer
{
    constructor(gridData:GridData,chestPool:ChestSpritePool){
      DataEventEmitter.emiiter.on('items:add',(item:ItemState)=>
    {
        const {x,y}={x:item.x,y:item.y};
       const cell=gridData.getCell({x,y});
       if(!cell.sprite)
       {
        const offset=gridData.cellSize/2;
        cell.sprite=chestPool.acquire(cell.x+offset,cell.y+offset);
       }
    })

    DataEventEmitter.emiiter.on('items:remove',(item:ItemState)=>
    {
       const {x,y}={x:item.x,y:item.y};
       const cell=gridData.getCell({x,y});
       if(cell.itemsList.length===0 && cell.sprite)
       {
        chestPool.release(cell.sprite);
        cell.sprite=undefined;
       }
    })
    }
    


}