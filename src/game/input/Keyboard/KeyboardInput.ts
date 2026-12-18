import { Input, Scene } from "phaser"
import { ActionFlag, addAction, PlayerInputType } from "../../../schemas/PlayerInput";
import { InputModule } from "../InputModle";
import { Room } from "@colyseus/sdk";

export class KeyboardInput extends InputModule
{
    private readonly wasd:KeyboardKeys;
    private readonly actionKeys: ActionKeys;
    constructor(scene:Scene,lastestInput:PlayerInputType,room:Room)
    {
        super(scene,lastestInput,room);
        const input =scene.input;
        this.wasd={
            keyA:input.keyboard?.addKey(Input.Keyboard.KeyCodes.A),
            keyD:input.keyboard?.addKey(Input.Keyboard.KeyCodes.D),
            keyS:input.keyboard?.addKey(Input.Keyboard.KeyCodes.S),
            keyW:input.keyboard?.addKey(Input.Keyboard.KeyCodes.W)
        }
        this.actionKeys={
            keySpace:input.keyboard?.addKey(Input.Keyboard.KeyCodes.SPACE),
            keyShift:input.keyboard?.addKey(Input.Keyboard.KeyCodes.SHIFT)
        }
        
    }
    public update()
    {
        const lastestInput=this.lastestInput;
        this.lastestInput.moveX=0;
        this.lastestInput.moveY=0;
         let mx=0;
         let my=0;
        if(this.wasd.keyA?.isDown) mx-=1;
        if(this.wasd.keyD?.isDown) mx+=1;
        if(this.wasd.keyS?.isDown) my+=1;
        if(this.wasd.keyW?.isDown) my-=1;

        if(this.actionKeys.keyShift?.isDown) lastestInput.actions=addAction(lastestInput.actions,ActionFlag.RUN);
        if(this.actionKeys.keySpace?.isDown) lastestInput.actions=addAction(lastestInput.actions,ActionFlag.ROLL);

        this.lastestInput.moveX=mx;
        this.lastestInput.moveY=my;

    }
}

interface KeyboardKeys{
    keyW:Input.Keyboard.Key|undefined
    keyA:Input.Keyboard.Key|undefined
    keyS:Input.Keyboard.Key|undefined
    keyD:Input.Keyboard.Key|undefined
   
    
}

interface ActionKeys{
    keySpace:Input.Keyboard.Key|undefined
    keyShift:Input.Keyboard.Key|undefined
}