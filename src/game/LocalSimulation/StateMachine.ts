import { PlayerInputType } from "../../schemas/PlayerInput";
import { PlayerState } from "../../schemas/PlayerState";
import { Player } from "../entities/Player";
import { Inventory } from "../gamedata/HotbarData";

export class StateMachine{
  

  constructor(private currentState: State,
  private defaultState: State,private context:Context)
  {}

  public update(input:PlayerInputType,dt:number)
  {
    this.context.input=input;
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
    public abstract handleTransition(stateMachine:StateMachine):void;
    public abstract enter(stateMachine:StateMachine):void;
    public abstract update(stateMachine:StateMachine,dt:number):void;
    public abstract exit(stateMachine:StateMachine):void;
}

interface Context{
    timer:number,
    input:PlayerInputType,
    state:PlayerState,
    player:Player,
    Inventory:Inventory
}