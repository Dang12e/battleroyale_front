import { Callbacks, Predict, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { DefaultPlayerStats, PlayerState, StateCode, StatsEnum } from "../../../schemas/PlayerState";
import { ItemCode, ItemLogicRegistery } from "../../items/ItemLogicRegistery";
import { Player } from "../../entities/Player";
import { GridData } from "../../gamedata/GridData";
import { ClientPrediction } from "../../ClientPrediction/ClientPrediction";
import { Scene } from "phaser";
import { GameLayers } from "../../cameras-and-containers/GameLayers";
import { DataEventEmitter } from "../../eventEmitter/EventEmiter";


export class PlayerRenderer{
    private readonly players = new Map<string, Player>();
    private localPlayer?: Player;
    private readonly animationKeys:string[]=[
        "idle_","walk_","run_","","roll_","death_"
    ]
   
    constructor(private readonly room:Room<MyRoomState>,
        private readonly scene:Scene,
        private readonly predict:Predict,
        private readonly clientPredict:ClientPrediction,
        private readonly gridData:GridData,
        private readonly gameLayers:GameLayers
    )
    {
        this.bindRoomState();
    }

    public setLocalFacing(flipX: boolean): void {
        if (this.localPlayer) {
            this.localPlayer.sprite.flipX = flipX;
        }
    }

    public getLocalPlayer(): Player | undefined {
        return this.localPlayer;
    }

    private bindRoomState(): void {
        const callbacks = Callbacks.get(this.room);
        callbacks.onAdd("players", (playerState) => {
            const isLocalPlayer = playerState.sessionId === this.room.sessionId;
            const nameColor = isLocalPlayer ? '#ffffff' : '#ff4444';
            const player = new Player("goblin_", this.scene, playerState.x, playerState.y, playerState.name, nameColor);
            this.gameLayers.addToWorld(player);
            this.players.set(playerState.sessionId, player);
            let previousHp = playerState.hp;
            callbacks.listen(playerState, "hp", (hp: number) => {
                if (hp < previousHp) {
                    player.flashDamage();
                }
                previousHp = hp;
                if (isLocalPlayer) {
                    const maxHp = DefaultPlayerStats.stats[StatsEnum.maxHp] + playerState.modifiers[StatsEnum.maxHp];
                    DataEventEmitter.emiiter.emit("hp:change", hp, maxHp);
                }
            });

            if (!isLocalPlayer) {
                return;
            }

            this.localPlayer = player;
            this.clientPredict.init(playerState);
            this.gameLayers.followPlayer(player);
            callbacks.listen(playerState, "modifiers", () => {
                const maxHp = DefaultPlayerStats.stats[StatsEnum.maxHp] + playerState.modifiers[StatsEnum.maxHp];
                DataEventEmitter.emiiter.emit("hp:change", playerState.hp, maxHp);
            });
            callbacks.listen(playerState, "stamina", (stamina: number) => {
                DataEventEmitter.emiiter.emit("stamina:change", stamina, 100);
            });
        });

        callbacks.onRemove("players", (playerState) => {
            const player = this.players.get(playerState.sessionId);
            player?.destroy(true);
            this.players.delete(playerState.sessionId);

            if (playerState.sessionId === this.room.sessionId) {
                this.localPlayer = undefined;
                this.gameLayers.stopFollowPlayer();
            }
        });
    }

    public update() {
  const players = this.room?.state?.players;
  if (!players) return;

  // Colyseus MapSchema (and ArraySchema)
  if (typeof players.forEach === "function") {
    players.forEach((p: any) => {
      const id = p.sessionId;
    const player = this.players.get(id);
      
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
      const player = this.players.get(id);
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