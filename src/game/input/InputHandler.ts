import { Scene } from "phaser";
import { clearAllAction, PlayerInput, PlayerInputType } from "../../schemas/PlayerInput";
import { PlayerState } from "../../schemas/PlayerState";
import { Callbacks, InputHandle, Predict, Room } from "@colyseus/sdk";
import { KeyboardInput } from "./Keyboard/KeyboardInput";
import { InputModule } from "./InputModle";
import { GameStateCode, MyRoomState } from "../../schemas/MyRoomState";

export class InputHandler{
    private active:boolean=false;
    private lastestInput: PlayerInputType = new PlayerInput({
        moveX: 0,
        moveY: 0,
        selectedSlot: 0,
        actions: clearAllAction()
    });
    private snapshotInput: PlayerInputType = new PlayerInput({
        moveX: 0,
        moveY: 0,
        selectedSlot: 0,
        actions: clearAllAction()
    });
    private inputModules: InputModule[]=[];
    constructor(private scene:Scene,private room:Room<MyRoomState>,private roomInput:InputHandle<PlayerInputType>,private predict:Predict){ }
    public init()
    {
       this.inputModules.push(new KeyboardInput(this.scene,this.lastestInput,this.room));
       const callback=Callbacks.get(this.room);
       callback.listen(this.room.state,'gamestate',(cur,prv)=>{
        if(cur==GameStateCode.PLAYING)
        {
            this.active=true;
        }
       })
       callback.listen(this.room.state,'gamestate',(cur)=>
    {
        this.active=false;
    })
    }
    private getInputSnapShot()
    {
        this.snapshotInput.actions=this.lastestInput.actions;
        this.snapshotInput.moveX=this.lastestInput.moveX;
        this.snapshotInput.moveY=this.lastestInput.moveY;
        this.snapshotInput.selectedSlot=this.lastestInput.selectedSlot;
       return this.snapshotInput;
    }
    public applyInput(s:PlayerState,cmd:PlayerInputType,dt:number)
    {

    }
    public update(_time:number,delta:number)
    {
        if(!this.active) return;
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
        inputdata.selectedSlot=input.selectedSlot;
        this.roomInput.send();
        //console.log(`moveX: ${inputdata.moveX}, moveY: ${inputdata.moveY}, actions: ${inputdata.actions}, targetX: ${inputdata.targetX}, targetY: ${inputdata.targetY}, selectedSlot: ${inputdata.selectedSlot}`);
        this.lastestInput.actions=clearAllAction();
        
    }
    public getLastestInput()
    {
        return this.lastestInput;
    }
   
}
