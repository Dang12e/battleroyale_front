import { ItemState } from "../../../schemas/ItemState";
import {  render } from "../../eventEmitter/EventEmiter";
import { GridData } from "../../gamedata/GridData";
import { ChestSpritePool } from "../../SpritePools/ChestSpritePool";

export class ItemRenderer
{
    constructor(gridData:GridData,private chestPool:ChestSpritePool){
      render.on('item:add',(item:ItemState)=>
    {
        const {x,y}={x:item.x,y:item.y};
       const cell=gridData.getCell({x,y});
       if(cell.itemsList.length<=0)
       {
        cell.sprite=chestPool.acquire(x,y);
       }
        
    })

    render.on('item:remove',(item:ItemState)=>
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