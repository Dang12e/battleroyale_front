import { Callbacks, CloseCode, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { ResultOverlay } from "./ResultOverlay";
import { PlayerState } from "../../../schemas/PlayerState";
import { Scene } from "phaser";

export class ResultController{
    //private isPlayerDead:boolean=false;
    private localplayer:PlayerState
    private returningToLobby=false
    constructor(private resultOverlay:ResultOverlay,room :Room<MyRoomState>,private scene:Scene)
    {
        const elements =this.resultOverlay.mount();
        room.onLeave((code)=>{
            this.resultOverlay.unmount();
            if(this.returningToLobby || code === CloseCode.CONSENTED) return;
            this.scene.scene.start('LobbyScene',{isDisconnected:true});
        })
        elements.backLobbyBtn?.addEventListener('click',()=>
        {
             this.returningToLobby=true;
             this.resultOverlay.unmount();
             this.scene.scene.start('LobbyScene',{isDisconnected:false});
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
                this.resultOverlay.show({status:`eliminated`,reason:`Bị ${player} hạ gục bằng ${ep.by}`})
                else this.resultOverlay.show({
                    status:'eliminated',
                    reason:`Bị hạ gục bởi ${ep.by}`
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