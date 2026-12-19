import EventEmitter from "eventemitter3";
import { ItemState } from "../../../schemas/ItemState";

import { GridData } from "../../gamedata/GridData";
import { ChestSpritePool } from "../../SpritePools/ChestSpritePool";
import { DataEventEmitter } from "../../eventEmitter/EventEmiter";

export class ItemRenderer
{
    constructor(gridData:GridData,private chestPool:ChestSpritePool){
      DataEventEmitter.emiiter.on('items:add',(item:ItemState)=>
    {
        const {x,y}={x:item.x,y:item.y};
       const cell=gridData.getCell({x,y});
       if(cell.itemsList.length<=0)
       {
        cell.sprite=chestPool.acquire(x,y);
       }
        
    })

    DataEventEmitter.emiiter.on('items:add',(item:ItemState)=>
    {
       const {x,y}={x:item.x,y:item.y};
       const cell=gridData.getCell({x,y});
       if(cell.itemsList.length<=0)
       {
        chestPool.release(cell.sprite);
       }
    })
    }
    


}