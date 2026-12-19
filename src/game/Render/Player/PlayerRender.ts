import { Predict, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { PlayerMap } from "../../gamedata/PlayerMap";
import { PlayerState } from "../../../schemas/PlayerState";
import { ItemCode, ItemLogicRegistery } from "../../items/ItemLogicRegistery";
import { Player } from "../../entities/Player";


export class PlayerRenderer{
    private readonly animationKeys:string[]=[
        "idle_","walk_","run_","","roll_","death_"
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
            this.handleAnimation(p,player,predict);
            this.handleMovement(p,player,predict);

         }
     }
    }
    private handleAnimation(p:PlayerState,player:Player,predict:Predict)
    {
        const statecode=predict.value(p,'state');
        const stateAnimKey=this.animationKeys[statecode] ?? "";
        const itemCode=predict.value(p,'itemcode');
        const itemKey= (!itemCode||itemCode==ItemCode.none)? '':ItemLogicRegistery.getItemLogic(itemCode).animKey;
        player.playAnim(stateAnimKey+itemKey);
    }
    private handleMovement(p:PlayerState,player:Player,predict:Predict)
    {
       const x=predict.value(p,'x');
            const y=predict.value(p,'y');
            if(player.x>x) player.sprite.flipX=true;
            else if(player.x<x) player.sprite.flipX=false;
            player.x=x;
            player.y=y;
    }
}