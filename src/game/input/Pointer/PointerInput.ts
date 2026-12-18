import { Scene } from "phaser";
import { InputModule } from "../InputModle";
import { PlayerInputType } from "../../../schemas/PlayerInput";
import { Room } from "@colyseus/sdk";

export class PointerInput extends InputModule
{
    constructor(scene:Scene,lastestInput:PlayerInputType,room:Room)
    {
        super(scene,lastestInput,room);
        
    }
    public update(): void {
        
    }

}