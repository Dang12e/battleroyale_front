import { Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { ItemState } from "../../../schemas/ItemState";
import { HotbarData } from "../../gamedata/HotbarData";
import { DataEventEmitter } from "../../eventEmitter/EventEmiter";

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
          DataEventEmitter.emiiter.emit('hotbar:equip',p.index)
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
    code:number,
}