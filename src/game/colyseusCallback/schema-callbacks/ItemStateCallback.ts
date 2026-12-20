import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { GridData } from "../../gamedata/GridData";



export class ItemStateCallback{
   public static init(map: GridData,room:Room<MyRoomState>)
   {
    const callback=Callbacks.get(room);
    callback.onAdd('droppedItems',(item)=>
    {
        
        const {x,y}={x:item.x,y:item.y};
        const cell=map.getCell({x,y});
        
        if(cell) cell.pushItem(item);
    
        
    })
    callback.onRemove('droppedItems',(item)=>
    {
       
        const {x,y}={x:item.x,y:item.y};
        const cell=map.getCell({x,y});
        if(cell) cell.removeItem(item);
        console.log(`item removed from map : id:${item.itemId} gridPos:x:${item.x}, gridPos:y:${item.y}`)
        
    })
        
    }
}