import { Data } from "@colyseus/schema";
import { PlayerInputType } from "../../schemas/PlayerInput";
import { PlayerState } from "../../schemas/PlayerState";
import { State } from "./State";
import { HotbarData } from "../gamedata/HotbarData";
import { GridData } from "../gamedata/GridData";
import { DashState } from "./DashState";
import { DeathState } from "./DeathState";
import { IdleState } from "./IdleState";
import { MoveState } from "./MoveState";
import { Run } from "./Run";
import { UseItemState } from "./UseItemState";

export { State } from "./State";

export class StateMachine{
  private context:Context | undefined;
   private readonly knownStates:State[]=[
     DashState.getInstance(),
     DeathState.getInstance(),
     IdleState.getInstance(),
     MoveState.getInstance(),
     Run.getInstance(),
     UseItemState.getInstance()
   ]
  constructor(
    private currentState: State,
    private defaultState: State,
    private readonly hotbar:HotbarData,
    private readonly gridData:GridData
  ) {}

  public update(state:PlayerState,input:Data<PlayerInputType>,dt:number)
  {
    const timer=this.context?.timer?? 0;
   
    this.context={state:state,input:input,hotbar:this.hotbar,gridData:this.gridData,timer:timer};
    const reconciledState=this.knownStates.find(candidate=>candidate.stateCode===state.state);
    
    if(reconciledState&&reconciledState.stateCode!==this.currentState.stateCode)
    {
      console.log(`Current state: ${this.currentState.stateCode}, Reconciled state: ${reconciledState?.stateCode}`);
      
      this.currentState.exit(this);
      this.currentState=reconciledState;
      this.currentState.enter(this);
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
    if(!this.context)
    {
      throw new Error("State machine context is unavailable before the first update.");
    }
    return this.context;
  }
}

export interface Context{
    input:Data<PlayerInputType>,
    state:PlayerState,
    hotbar:HotbarData,
    gridData:GridData,
    timer:number
}