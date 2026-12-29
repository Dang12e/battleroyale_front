import { Room } from "@colyseus/sdk";
import { GameStateCode, MyRoomState } from "../../schemas/MyRoomState";
import { LoadingOverlay } from "../ui/LoadingOverlay";

export class GameStateListener{
    constructor(private room :Room<MyRoomState>,private loadingOverlay:LoadingOverlay)
   {
    
   }
   update()
   {
    if(this.room.state.gamestate==GameStateCode.PLAYING)
    {
        this.loadingOverlay.hide();
        
    }
   }
}