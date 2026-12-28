import { Callbacks, Room } from "@colyseus/sdk";
import { Input, Scene, Scenes } from "phaser";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { GridData } from "../../gamedata/GridData";
import { HotbarData } from "../../gamedata/HotbarData";
import { DropListUI } from "./DropList";
import { PlayerState } from "../../../schemas/PlayerState";
import { Cell } from "../../gamedata/Cell";
import { ItemCode } from "../../items/ItemLogicRegistery";

export class DropListController{
     private curCell:Cell|undefined;
     private localPlayer:PlayerState
     private readonly quickPickupKey?:Input.Keyboard.Key;
    constructor(private droplist:DropListUI,
        private gridData:GridData,
        private hotbarData:HotbarData,
        private room:Room<MyRoomState>,
        scene:Scene
        ,
        private isDirty:boolean=false
       
    )
    {
        this.quickPickupKey = scene.input.keyboard?.addKey(Input.Keyboard.KeyCodes.E);
        this.quickPickupKey?.on('down', this.quickPickup, this);
        scene.events.once(Scenes.Events.SHUTDOWN, this.removeQuickPickupListener, this);

        const callback=Callbacks.get(room);
        callback.onAdd('players',(p)=>{
           if(p.sessionId!=room.sessionId) return;
           this.localPlayer=p;
           this.curCell=this.gridData.getCellbyWorldPos(p.x,p.y);
           this.isDirty=true;
        })
        callback.onAdd('droppedItems',(item)=>
        {
            if(!this.localPlayer) return;
            const curcell=this.gridData.getCellbyWorldPos(this.localPlayer.x,this.localPlayer.y);
            const cell=this.gridData.getCell({x:item.x,y:item.y});
            if(curcell!=cell) return;
            this.droplist.render(cell.itemsList);
            this.isDirty=true;
        })
         callback.onRemove('droppedItems',(item)=>
        {
            if(!this.localPlayer) return;
            const curcell=gridData.getCellbyWorldPos(this.localPlayer.x,this.localPlayer.y);
            const cell=gridData.getCell({x:item.x,y:item.y});
            if(curcell!=cell) return;
            this.isDirty=true;
        })
      
    }
    update()
    {
        if(!this.curCell) return;
        const cell=this.gridData.getCellbyWorldPos(this.localPlayer.x,this.localPlayer.y);
        if(!cell) {
            this.droplist.setQuickPickupHintVisible(false);
            return;
        }
        if(this.curCell!=cell|| this.isDirty)
        {
            this.droplist.render(cell.itemsList);
            this.curCell=cell;
            this.isDirty=false;
        }

        const hasEmptySlot=this.getEmptySlotIndex()!==-1;
        this.droplist.setQuickPickupHintVisible(cell.itemsList.length>0&&hasEmptySlot);
    }

    private quickPickup():void
    {
        if(!this.localPlayer) return;
        const cell=this.gridData.getCellbyWorldPos(this.localPlayer.x,this.localPlayer.y);
        const firstItem=cell?.itemsList[0];
        if(!firstItem?.itemId||firstItem.itemId==='none') return;

        const emptySlotIndex=this.getEmptySlotIndex();
        if(emptySlotIndex===-1) return;

        this.room.send('pickup',{index:emptySlotIndex,id:firstItem.itemId});
    }

    private getEmptySlotIndex():number
    {
        return this.hotbarData.slots.findIndex(item =>
            !item || item.code===ItemCode.none || item.itemId==='none'
        );
    }

    private removeQuickPickupListener():void
    {
        this.quickPickupKey?.off('down', this.quickPickup, this);
    }
}