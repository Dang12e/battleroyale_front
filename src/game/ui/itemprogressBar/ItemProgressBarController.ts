import { Callbacks, Room } from "@colyseus/sdk";
import { ItemProgressBar } from "./ItemUseProgressBar";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { StateCode } from "../../../schemas/PlayerState";
import { ItemCode, ItemLogicRegistery } from "../../items/ItemLogicRegistery";
import { Player } from "../../entities/Player";

export class ItemProgressBarController{
    constructor(private itemProgressBar:ItemProgressBar,private room: Room<MyRoomState>)
    {
        const callback=Callbacks.get(room);
        callback.onAdd('players',(p)=>
        {
            if(p.sessionId!=room.sessionId) return;
            callback.listen(p,'state',(curState)=>
            {
                if(curState==StateCode.useItem) {
                   
                    const itemcode=p.itemcode;
                    if(itemcode==null||itemcode==ItemCode.none)return;
                   
                    const itemlogic=ItemLogicRegistery.getItemLogic(itemcode);
                    this.itemProgressBar.hide();
                    this.itemProgressBar.show(itemlogic.iconKey,p.stateTimer);
                }
                else this.itemProgressBar.hide();
            })
            
        })
    }
    public update(delta:number, localPlayer?:Player)
    {
        if (localPlayer) {
            const playerTop = localPlayer.y - localPlayer.sprite.displayHeight / 2;
            this.itemProgressBar.setPosition(localPlayer.x, playerTop - 12);
        }
        this.itemProgressBar.update(delta);
    }



}