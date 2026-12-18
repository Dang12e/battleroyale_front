import { ItemState, nullItemState } from "../../schemas/ItemState";
import { ui } from "../eventEmitter/EventEmiter";

export class HotbarData{
    private slots: Array<ItemState>=[];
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
        ui.emit("hotbar:change",slot,item);
    }
}