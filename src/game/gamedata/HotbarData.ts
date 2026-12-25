import { Room } from "@colyseus/sdk";
import { ItemState, nullItemState } from "../../schemas/ItemState";
import { MyRoomState } from "../../schemas/MyRoomState";
import { DataEventEmitter } from "../eventEmitter/EventEmiter";

interface InventoryChangePayload {
    index: number;
    item: ItemState;
}

interface EquipPayload {
    index: number;
}

export class HotbarData{
    public slots: Array<ItemState>=[];
    public equipedIndex:number | null = null;
    public selectedIndex:number | null = 0;

    constructor(room: Room<MyRoomState>) {
        room.onMessage("inventory:change", (payload) => {
            const change = payload satisfies InventoryChangePayload;
            this.set(change.index, change.item);
        });
        room.onMessage("equip", (payload) => {
            const equip = payload satisfies EquipPayload;
            this.equip(equip.index);
        });
        room.onMessage("select", (payload: number) => {
            this.select(payload);
        });
    }

    public init()
    {
        for(let i=0;i<5;i++)
        {
            this.slots.push(nullItemState);
        }

    }
    public getItemAtSlot(slot:number): ItemState| undefined
    {
        if(this.slots[slot]) return this.slots[slot];
        else return undefined;
    }
    public set(slot:number,item:ItemState)
    {
        this.slots[slot]=item;
       DataEventEmitter.emiiter.emit("hotbar:change",slot,item);
    }
    public equip(slot:number)
    {
        this.equipedIndex=slot;
        DataEventEmitter.emiiter.emit("hotbar:equip",slot)
    }
    public select(slot:number)
    {
        this.selectedIndex=slot;
        DataEventEmitter.emiiter.emit("hotbar:select",slot)
    }
    
    
}