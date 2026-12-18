import { Scene } from "phaser";
import { clearAllAction, PlayerInputType } from "../../schemas/PlayerInput";
import { PlayerState } from "../../schemas/PlayerState";
import { InputHandle, Predict, Room } from "@colyseus/sdk";
import { KeyboardInput } from "./Keyboard/KeyboardInput";
import { InputModule } from "./InputModle";

export class InputHandler{

    private lastestInput :PlayerInputType;
    private snapshotInput:PlayerInputType;
    private inputModules: InputModule[]=[];
    constructor(private scene:Scene,private room:Room,private roomInput:InputHandle<PlayerInputType>,private predict:Predict){ }
    public init()
    {
       this.inputModules.push(new KeyboardInput(this.scene,this.lastestInput,this.room));
       
    }
    private getInputSnapShot()
    {
        this.snapshotInput.actions=this.lastestInput.actions;
        this.snapshotInput.moveX=this.lastestInput.moveX;
        this.snapshotInput.moveY=this.lastestInput.moveY;
        this.snapshotInput.targetX=this.lastestInput.targetX;
        this.snapshotInput.targetY=this.lastestInput.targetY;
        this.snapshotInput.selectedSlot=this.lastestInput.selectedSlot;
       return this.snapshotInput;
    }
    public applyInput(s:PlayerState,cmd:PlayerInputType,dt:number)
    {

    }
    public update(_time:number,delta:number)
    {
        
        const frame=this.predict.tick(_time);
        for(let i=0;i<frame;i++)
        {
            this.inputModules.forEach((m)=>{
               m.update();
            });
            this.sendSnapShot();
        }

       
    }
    
    public sendSnapShot()
    {
        const input =this.getInputSnapShot();
        const inputdata=this.roomInput.data;
        inputdata.moveX=input.moveX;
        inputdata.moveY=input.moveY;
        inputdata.actions=input.actions;
        inputdata.targetX=input.targetX;
        inputdata.targetY=input.targetY;
        inputdata.selectedSlot=input.selectedSlot;
        this.roomInput.send();
        this.lastestInput.actions=clearAllAction();
    }
   
}
