import { ItemState, nullItemState } from "../../schemas/ItemState";
import { DataEventEmitter } from "../eventEmitter/EventEmiter";


export class HotbarData{
    public slots: Array<ItemState>=[];
    public equipedIndex:number | null = null;
    public selectedIndex:number | null = 0;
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