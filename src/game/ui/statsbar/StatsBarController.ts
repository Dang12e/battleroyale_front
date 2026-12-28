import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { StatusBarsUI } from "./StatsUI";
import { Player } from "../../entities/Player";
import { DefaultPlayerStats, PlayerState, StatsEnum } from "../../../schemas/PlayerState";

export class StatsBarController{
    constructor(private statsbars:StatusBarsUI,room:Room<MyRoomState>)
    {
        const callback=Callbacks.get(room);
        callback.onAdd('players',(p)=>
        {
            if(!this.isLocalPlayer(p,room)) return;
            callback.listen(p,'hp',(currentHp)=>{
                const modHp=p.modifiers[StatsEnum.maxHp]??0;
                this.statsbars.setHp(currentHp,DefaultPlayerStats.stats[StatsEnum.maxHp]+modHp);
            })
            callback.listen(p,'stamina',(curStamina)=>{
                const modStamina=0;
                this.statsbars.setStamina(curStamina,100+modStamina);
            })
            callback.listen(p,'modifiers',(mods)=>{
                const maxStamina=100;
                const maxHp=DefaultPlayerStats.stats[StatsEnum.maxHp]+((mods[StatsEnum.maxHp])? mods[StatsEnum.maxHp]:0);
                this.statsbars.setStats(p.hp,maxHp,p.stamina,maxStamina);
            })

        })
    }
    private isLocalPlayer(player:PlayerState,room:Room<MyRoomState>)
    {
        return player.sessionId==room.sessionId
    }
}