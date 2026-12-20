import { Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { ItemState } from "../../../schemas/ItemState";
import { HotbarData } from "../../gamedata/HotbarData";
import { DataEventEmitter } from "../../eventEmitter/EventEmiter";
import { ExplosionVfxPool } from "../../Render/vfx/VFXRenderer";

export class MessageHandler{
    public static init(room :Room<MyRoomState>,hotbardata:HotbarData,vfxrender:ExplosionVfxPool)
    {
        room.onMessage('inventory:change',(payload)=>
        {
          const p:InventoryPayload=payload satisfies InventoryPayload;
          hotbardata.set(p.index,p.item);
        })
        room.onMessage('equip',(payload)=>
        {
          const p=payload satisfies EquipPayload;
          hotbardata.equip(p.index);
        })

        room.onMessage('select',(payload)=>
        {
            hotbardata.select(payload);
        })
        room.onMessage('vfx:wave',(payload)=>{
            const p=payload satisfies VfxPayload;
            const sprite=vfxrender.spawnGrid(p.x,p.y);
            if(!sprite)
            {
                console.warn('[MessageHandler] Wave VFX was skipped; check its visible radius and animation.',p);
                return;
            }
            console.log('explosion spawned',sprite.x,sprite.y);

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
interface VfxPayload{
    
      x: number,
      y: number,
}