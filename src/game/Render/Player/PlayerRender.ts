import { Predict, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { PlayerMap } from "../../gamedata/PlayerMap";


export class PlayerRenderer{
    private readonly animationKeys:string[]=[
        "idle_","walk_","run_","useItem_","roll_","death_"
    ]
   
    constructor()
    {
        
    }

    public update(room:Room<MyRoomState>,predict:Predict,playermap:PlayerMap)
    {
      for (const p of room.state.players) {
         const id=p.sessionId;
         const player=playermap.players.get(id);
         if(player)
         {
            const x=predict.value(p,'x');
            const y=predict.value(p,'x');
            if(player.x>x) player.sprite.flipX=true;
            else if(player.x<x) player.sprite.flipX=false;
            player.x=x;
            player.y=y;

            const state=predict.value(p,'state');
            const animationKey=this.animationKeys[state];
            player.playAnim(animationKey);
            
         }
     }
    }
}