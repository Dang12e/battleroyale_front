import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { ScreenVignette } from "./ScreenVignette";

export class VignetteController{
    constructor(private screenVignette:ScreenVignette,private room:Room<MyRoomState>)
    {
        const callback = Callbacks.get(room);

console.log('My session:', room.sessionId);

callback.onAdd('players', (p) => {
    

    if (p.sessionId !== room.sessionId) return;

   

    callback.listen(p, 'hp', (cur, prv) => {
       

        if (cur < prv) {
            this.screenVignette.show(1, 0xff2222, 500, 500);
        } else if (cur > prv) {
            this.screenVignette.show(1, 0x22ff66, 500, 500);
        }
    });
});
        
    }
}