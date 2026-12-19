import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { GridData } from "../../gamedata/GridData";
import { render } from "../../eventEmitter/EventEmiter";
import { Player } from "../../entities/Player";

export class ItemStateCallback{
   public static init(map: GridData,room:Room<MyRoomState>,localPlayer:Player)
   {
    const callback=Callbacks.get(room);
    callback.onAdd('droppedItems',(item)=>
    {
        render.emit("item:add",item);
        const {x,y}={x:item.x,y:item.y};
        const cell=map.getCell({x,y});
        if(cell) cell.pushItem(item);
        
    })
    callback.onRemove('droppedItems',(item)=>
    {
        render.emit("item:remove",item);
        const {x,y}={x:item.x,y:item.y};
        const cell=map.getCell({x,y});
        if(cell) cell.removeItemById(item.itemId);
    })
        
    }
}