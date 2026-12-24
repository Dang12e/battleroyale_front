import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { PlayerMap } from "../../gamedata/PlayerMap";
import { Player } from "../../entities/Player";
import { GameObjects, Scene } from "phaser";
import { ClientPrediction } from "../../ClientPrediction/ClientPrediction";
import { DataEventEmitter } from "../../eventEmitter/EventEmiter";
import { DefaultPlayerStats, PlayerState, StatsEnum } from "../../../schemas/PlayerState";
import { GameLayers } from "../../cameras-and-containers/GameLayers";



export class PlayerCallBacks{
 public static init(
    room:Room<MyRoomState>,
    players:PlayerMap,
    scene:Scene,
    clientPredict:ClientPrediction,
    gameLayers:GameLayers,
    onLocalPlayer:(player:Player,playerState:PlayerState)=>void
 )
 {
    const callback=Callbacks.get(room);
    callback.onAdd('players',(player,_index)=>{
    const newplayer=new Player('goblin_',scene,player.x,player.y);
    gameLayers.addToWorld(newplayer);
    players.players.set(player.sessionId,newplayer);

    if(player.sessionId==room.sessionId)
    {
        players.localPlayer=newplayer;
        onLocalPlayer(newplayer,player);
        clientPredict.init(player);
        gameLayers.followPlayer(newplayer);
         callback.listen(player,"dir",(dir:boolean,_previousDir:boolean)=>
         {
             DataEventEmitter.emiiter.emit("dir:change",dir);
         })
         callback.listen(player,"hp",(cur:number,_pre:number)=>
        {
            const maxhp=DefaultPlayerStats.stats[StatsEnum.maxHp]+player.modifiers[StatsEnum.maxHp];
            DataEventEmitter.emiiter.emit("hp:change",cur,maxhp);
        })
        callback.listen(player,"modifiers",()=>
        {
            const maxhp=DefaultPlayerStats.stats[StatsEnum.maxHp]+player.modifiers[StatsEnum.maxHp];
            DataEventEmitter.emiiter.emit("hp:change",player.hp,maxhp);
        })
        callback.listen(player,"stamina",(cur:number,_pre:number)=>
        {
            const maxSta=100;////////////////////////////////////////////////////////////
            DataEventEmitter.emiiter.emit("stamina:change",cur,maxSta);
        })
        return;
       
    }
    });

    callback.onRemove('players',(player,_index)=>{
        const existing=players.players.get(player.sessionId);
        if(existing)
        {
            existing.destroy(true);
            players.players.delete(player.sessionId);
        }
        if(player.sessionId==room.sessionId)
        {
            players.localPlayer=undefined;
            gameLayers.stopFollowPlayer();
        }
    });
 }
}