import { Predict, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { PlayerMap } from "../../gamedata/PlayerMap";
import { PlayerState, StateCode } from "../../../schemas/PlayerState";
import { ItemCode, ItemLogicRegistery } from "../../items/ItemLogicRegistery";
import { Player } from "../../entities/Player";
import { GridData } from "../../gamedata/GridData";
import { ClientPrediction } from "../../ClientPrediction/ClientPrediction";


export class PlayerRenderer{
    private readonly animationKeys:string[]=[
        "idle_","walk_","run_","","roll_","death_"
    ]
   
    constructor(private readonly room:Room<MyRoomState>,
        private readonly predict:Predict,
        private readonly clientPredict:ClientPrediction,
        private readonly playerMap:PlayerMap,
        private readonly gridData:GridData
    )
    {
        
    }

    public update() {
  const players = this.room?.state?.players;
  if (!players) return;

  // Colyseus MapSchema (and ArraySchema)
  if (typeof players.forEach === "function") {
    players.forEach((p: any) => {
      const id = p.sessionId;
      const player = this.playerMap.players.get(id);
      const pstate =(id===this.room.sessionId && p.state !== StateCode.death)? this.clientPredict.getReconciler()?.state:p;
      if (player) {
       
        this.handleAnimation(pstate, player);
        this.handleMovement(pstate, player, this.predict);
      }
    });
    return;
  }

  // Fallback if players is a plain object map { [id]: player }
  for (const [id, p] of Object.entries(players)) {
    const sessionId = p.sessionId;
      const player = this.playerMap.players.get(id);
      const pstate =(sessionId===this.room.sessionId && p.state !== StateCode.death)? this.clientPredict.getReconciler()?.state:p;
      if (player&&pstate) {
       
        this.handleAnimation(pstate, player);
        this.handleMovement(pstate, player, this.predict);
      }
  }
}
    private handleAnimation(p:PlayerState,player:Player)
    {
        const statecode=p.state;
        const stateAnimKey=this.animationKeys[statecode] ?? "";
        const itemCode=p.itemcode;
        const itemKey= (statecode===StateCode.death||itemCode==-1||itemCode==ItemCode.none)? '':ItemLogicRegistery.getItemLogic(itemCode).animKey;
        player.playAnim(stateAnimKey+itemKey,p.stateTimer);
        //console.log(`statecode: ${statecode}, itemCode: ${itemCode}, animKey: ${stateAnimKey+itemKey}`);
    }
    private handleMovement(p:PlayerState,player:Player,predict:Predict)
    {
            const x=predict.value(p,'x');
            const y=predict.value(p,'y');
            const flip=p.dir;
            player.sprite.flipX=flip;
            player.x=x;
            player.y=y;
            player.setDepth(y);
            player.gridPos=this.gridData.getGridPos(x,y);
    }
}