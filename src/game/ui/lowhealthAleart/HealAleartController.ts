import { Callbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { LowHealthAlert } from "./LowHealthAleart";
import { StateCode } from "../../../schemas/PlayerState";

export class HealthAleartController{
    private readonly activeHp:number;
    constructor(private healthAleart:LowHealthAlert,private room:Room<MyRoomState>,
        activeHp:number
    ){
        this.activeHp=activeHp;
        const callback=Callbacks.get(room);
        callback.onAdd('players',(p)=>
        {
            if(p.sessionId!=room.sessionId) return;
            callback.listen(p,'hp',(cur)=>{
                if(cur<=this.activeHp)
                {
                    this.healthAleart.show();
                }
                else this.healthAleart.hide();
            })
            callback.listen(p,'state',(cur)=>
            {
                if(cur===StateCode.death)
                {
                    this.healthAleart.hide();
                }
            })

        });

    }
    update(delta:number)
    {
        this.healthAleart.update(delta);
    }
}