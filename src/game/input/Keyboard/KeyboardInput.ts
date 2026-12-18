import { Input, Scene } from "phaser"
import { ActionFlag, addAction, PlayerInputType } from "../../../schemas/PlayerInput";
import { InputModule } from "../InputModle";
import { Room } from "@colyseus/sdk";
import { data, ui } from "../../eventEmitter/EventEmiter";

export class KeyboardInput extends InputModule
{
    private readonly wasd:KeyboardKeys;
    private readonly actionKeys: ActionKeys;
    private readonly hotbarKeys:HotbarKey;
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
        this.hotbarKeys={
        key1:input.keyboard?.addKey(Input.Keyboard.KeyCodes.ONE),
        key2:input.keyboard?.addKey(Input.Keyboard.KeyCodes.TWO),
        key3:input.keyboard?.addKey(Input.Keyboard.KeyCodes.THREE),
        key4:input.keyboard?.addKey(Input.Keyboard.KeyCodes.FOUR),
        key5:input.keyboard?.addKey(Input.Keyboard.KeyCodes.FIVE)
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

        if(this.hotbarKeys.key1?.isDown) {
            lastestInput.selectedSlot=0;
            ui.emit('hotbar:select',0);
            
        }
        else if(this.hotbarKeys.key2?.isDown) {
            lastestInput.selectedSlot=1;
            ui.emit('hotbar:select',1);
            
        }
        else if(this.hotbarKeys.key3?.isDown) {
            lastestInput.selectedSlot=2;
            ui.emit('hotbar:select',2);
            
        }
        else if(this.hotbarKeys.key4?.isDown) {
            lastestInput.selectedSlot=3;
            ui.emit('hotbar:select',3);
            
        }
        else if(this.hotbarKeys.key5?.isDown) {
            lastestInput.selectedSlot=4;
            ui.emit('hotbar:select',4);
            
        }
       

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
interface HotbarKey{
    key1:Input.Keyboard.Key|undefined,
    key2:Input.Keyboard.Key|undefined,
    key3:Input.Keyboard.Key|undefined,
    key4:Input.Keyboard.Key|undefined,
    key5:Input.Keyboard.Key|undefined
}