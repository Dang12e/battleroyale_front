import { Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { ItemState } from "../../../schemas/ItemState";
import { ui } from "../../eventEmitter/EventEmiter";
import { HotbarData } from "../../gamedata/HotbarData";

export class MessageHandler{
    public static init(room :Room<MyRoomState>,hotbardata:HotbarData)
    {
        room.onMessage('inventory:change',(payload)=>
        {
          const p:InventoryPayload=payload satisfies InventoryPayload;
          hotbardata.set(p.index,p.item);
        })
        room.onMessage('equip',(payload)=>
        {
          const p=payload satisfies EquipPayload;
          ui.emit('hotbar:equip',p.index)
        })

    }
}
interface InventoryPayload
{
    index:number,
    item:ItemState
}
interface EquipPayload
{
    index:number,
    itemType:string,
}