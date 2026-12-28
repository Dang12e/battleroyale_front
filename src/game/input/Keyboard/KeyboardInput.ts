import { Input, Scene } from "phaser"
import { ActionFlag, addAction, PlayerInputType } from "../../../schemas/PlayerInput";
import { InputModule } from "../InputModle";
import { Room } from "@colyseus/sdk";
import { DataEventEmitter } from "../../eventEmitter/EventEmiter";


export class KeyboardInput extends InputModule
{
    private readonly wasd:KeyboardKeys;
    private readonly actionKeys: ActionKeys;
    private readonly hotbarKeys:HotbarKey;
    private readonly useKey:Input.Keyboard.Key|undefined;
    constructor(scene:Scene,lastestInput:PlayerInputType,room:Room)
    {
        super(scene,lastestInput,room);
        const input =scene.input;
        console.log('input :' +input);
        this.useKey=input.keyboard?.addKey(Input.Keyboard.KeyCodes.J);
        this.wasd={
            keyA:input.keyboard?.addKey(Input.Keyboard.KeyCodes.A),
            keyD:input.keyboard?.addKey(Input.Keyboard.KeyCodes.D),
            keyS:input.keyboard?.addKey(Input.Keyboard.KeyCodes.S),
            keyW:input.keyboard?.addKey(Input.Keyboard.KeyCodes.W)
        }
        this.actionKeys={
            keyK:input.keyboard?.addKey(Input.Keyboard.KeyCodes.K),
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

        if(mx!==0 || my!==0) lastestInput.actions=addAction(lastestInput.actions,ActionFlag.WALK);
        if(this.actionKeys.keyShift?.isDown) lastestInput.actions=addAction(lastestInput.actions,ActionFlag.RUN);
        if(this.actionKeys.keyK&&Input.Keyboard.JustDown(this.actionKeys.keyK)) {
            lastestInput.actions=addAction(lastestInput.actions,ActionFlag.ROLL);
        }

        this.lastestInput.moveX=mx;
        this.lastestInput.moveY=my;

        if(this.hotbarKeys.key1?.isDown) {
            this.selectSlot(0);
            
            
        }
        else if(this.hotbarKeys.key2?.isDown) {
            this.selectSlot(1);
            
            
        }
        else if(this.hotbarKeys.key3?.isDown) {
            this.selectSlot(2);
          
            
        }
        else if(this.hotbarKeys.key4?.isDown) {
            this.selectSlot(3);
           
            
        }
        else if(this.hotbarKeys.key5?.isDown) {
            this.selectSlot(4);
           
            
        }
        if(this.useKey&&Input.Keyboard.JustDown(this.useKey))
        {
            lastestInput.actions=addAction(lastestInput.actions,ActionFlag.USE_ITEM);
        }
       

    }

    private selectSlot(slot: number): void {
        if (this.lastestInput.selectedSlot !== slot) {
            this.lastestInput.selectedSlot = slot;
            DataEventEmitter.emiiter.emit("hotbar:select", slot);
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
    keyK:Input.Keyboard.Key|undefined
    keyShift:Input.Keyboard.Key|undefined
}
interface HotbarKey{
    key1:Input.Keyboard.Key|undefined,
    key2:Input.Keyboard.Key|undefined,
    key3:Input.Keyboard.Key|undefined,
    key4:Input.Keyboard.Key|undefined,
    key5:Input.Keyboard.Key|undefined
}