import { PlayerInputType } from "../../schemas/PlayerInput";
import { PlayerState } from "../../schemas/PlayerState";
import { Player } from "../entities/Player";

export class StateMachine{
  

  constructor(private currentState: State,
  private defaultState: State,private context:Context)
  {}

  public update(input:PlayerInputType,dt:number)
  {
    this.context.input=input;
    this.currentState.update(this,dt);
  }
  public changeState(state:State,dt:number,player:Player)
  {this.currentState.exit(this)
   this.currentState=state;
   this.currentState.enter(this)
  }
  public getContext()
  {
    return this.context;
  }
}
export abstract class State{
    public abstract enter(stateMachine:StateMachine):void;
    public abstract update(stateMachine:StateMachine,dt:number):void;
    public abstract exit(stateMachine:StateMachine):void;
}

interface Context{
    timer:number,
    input:PlayerInputType,
    state:PlayerState,
    player:Player
}