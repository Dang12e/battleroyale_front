import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { PlayerMap } from "../../gamedata/PlayerMap";
import { Player } from "../../entities/Player";
import { Scene } from "phaser";
import { ClientPrediction } from "../../ClientPrediction/ClientPrediction";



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
        return;
    }
    newplayer=new Player('goblin_',scene,player.x,player.y);
    players.players.set(player.sessionId,newplayer);
    });
 }
}