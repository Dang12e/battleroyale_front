import { Data } from "@colyseus/schema";
import { PlayerInputType } from "../../schemas/PlayerInput";
import { PlayerState, StateCode } from "../../schemas/PlayerState";
import { Player } from "../entities/Player";
import { HotbarData } from "../gamedata/HotbarData";
import { GridData } from "../gamedata/GridData";


export class StateMachine{
  

  constructor(private currentState: State,
  private defaultState: State,private context:Context,private readonly knownStates:State[]=[currentState,defaultState])
  {}

  public update(state:PlayerState,input:Data<PlayerInputType>,dt:number)
  {
    this.context.state=state;
    this.context.input=input;
    const reconciledState=this.knownStates.find(candidate=>candidate.stateCode===state.state);
    if(reconciledState&&reconciledState.stateCode!==this.currentState.stateCode)
    {
      this.currentState.exit(this);
      this.currentState=reconciledState;
    }

    this.currentState.handleTransition(this);
    this.currentState.update(this,dt);
  }
  public changeState(state:State)
  {
   this.currentState.exit(this)
   this.currentState=state;
   this.currentState.enter(this)
  }
  public endState()
  {
   this.changeState(this.defaultState);
  }
  public getContext()
  {
    return this.context;
  }
}
export abstract class State{
    constructor(public readonly stateCode:StateCode){}

    protected normalize(x:number,y:number):{x:number;y:number}
    {
        const length=Math.hypot(x,y);
        if(length===0) return {x:0,y:0};
        return {x:x/length,y:y/length};
    }

    public abstract handleTransition(stateMachine:StateMachine):void;
    public abstract enter(stateMachine:StateMachine):void;
    public abstract update(stateMachine:StateMachine,dt:number):void;
    public abstract exit(stateMachine:StateMachine):void;
}

export interface Context{
    input:Data<PlayerInputType>,
    state:PlayerState,
    player:Player,
    hotbar:HotbarData,
    gridData:GridData
}