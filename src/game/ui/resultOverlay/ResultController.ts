import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { ResultOverlay } from "./ResultOverlay";
import { PlayerState } from "../../../schemas/PlayerState";
import { Scene } from "phaser";

export class ResultController{
    //private isPlayerDead:boolean=false;
    private localplayer:PlayerState
    constructor(private resultOverlay:ResultOverlay,room :Room<MyRoomState>,private scene:Scene)
    {
        const elements =this.resultOverlay.mount();
        elements.backLobbyBtn?.addEventListener('click',()=>
        {
             this.resultOverlay.unmount();
             this.scene.scene.start('LobbyScene');
        })
        const callback=Callbacks.get(room);
        callback.onAdd('players',(p)=>{
            if(p.sessionId!=room.sessionId) return;
            this.localplayer=p;
        });
        room.onMessage('eliminate',(payload)=>{
            const ep=payload as EliminatePayload;
            
            if(this.localplayer.name==ep.victim)
            {
                const player=ep.player??undefined;
                if(player)
                this.resultOverlay.show({status:`eliminated`,reason:`${player}eliminated you using ${ep.by}`})
                else this.resultOverlay.show({
                    status:'eliminated',
                    reason:'eliminate by '+ ep.by
                })
            }
        });
        room.onMessage('victory',()=>{this.resultOverlay.show({status:'win'})});

    }
    update()
    {

    }
}
interface EliminatePayload{
player:string,
victim:string,
by:string
}