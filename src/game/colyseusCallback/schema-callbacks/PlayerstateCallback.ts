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
    callback.onAdd('players',(player,sessionID)=>{
    const newPlayer=new Player(scene,player.x,player.y,player.hp);
    players.player.set(sessionID,newPlayer);
    if(player.sessionId==room.sessionId)
    {
        clientPredict.init(player);
    }});
 }
}