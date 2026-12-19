import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { PlayerMap } from "../../gamedata/PlayerMap";
import { Player } from "../../entities/Player";
import { Scene } from "phaser";
import { ClientPrediction } from "../../ClientPrediction/ClientPrediction";
import { DataEventEmitter } from "../../eventEmitter/EventEmiter";
import { DefaultPlayerStats, StatsEnum } from "../../../schemas/PlayerState";



export class PlayerCallBacks{
 public static init(room:Room<MyRoomState>,players:PlayerMap,scene:Scene,clientPredict:ClientPrediction)
 {
    const callback=Callbacks.get(room);
    callback.onAdd('players',(player,index)=>{
    let newplayer:Player;
    if(player.sessionId==room.sessionId)
    {
        newplayer=new Player('goblin_',scene,player.x,player.y);
        players.localPlayer=newplayer;
        clientPredict.init(player);
        players.players.set(player.sessionId,newplayer);
         callback.listen(player,"hp",(cur:number,pre:number)=>
        {
            const maxhp=DefaultPlayerStats.stats[StatsEnum.maxHp]+player.modifiers[StatsEnum.maxHp];
            DataEventEmitter.emiiter.emit("hp:change",cur,maxhp);
        })
        callback.listen(player,"modifiers",()=>
        {
            const maxhp=DefaultPlayerStats.stats[StatsEnum.maxHp]+player.modifiers[StatsEnum.maxHp];
            DataEventEmitter.emiiter.emit("hp:change",player.hp,maxhp);
        })
        callback.listen(player,"stamina",(cur:number,pre:number)=>
        {
            const maxSta=100;////////////////////////////////////////////////////////////
            DataEventEmitter.emiiter.emit("stamina:change",cur,maxSta);
        })
        return;
       
    }
    newplayer=new Player('goblin_',scene,player.x,player.y);
    players.players.set(player.sessionId,newplayer);

    
    });
 }
}