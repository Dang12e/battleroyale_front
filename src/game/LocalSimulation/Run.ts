import { ActionFlag, hasAction } from "../../schemas/PlayerInput";
import { DefaultPlayerStats, speedModifier, StaminaSettings, StateCode, StatsEnum } from "../../schemas/PlayerState";
import { State, StateMachine } from "./StateMachine";
import { DashState } from "./DashState";
import { IdleState } from "./IdleState";
import { MoveState } from "./MoveState";
import { UseItemState } from "./UseItemState";

export class Run extends State {
    public handleTransition(stateMachine: StateMachine): void {
        const { input } = stateMachine.getContext();

        if (hasAction(input.actions, ActionFlag.ROLL)) {
            stateMachine.changeState(new DashState());
        } else if (hasAction(input.actions, ActionFlag.USE_ITEM)) {
            stateMachine.changeState(new UseItemState());
        }
        
    }
    public enter(stateMachine: StateMachine): void {
        stateMachine.getContext().state.state=StateCode.run;
        
    }
    public update(stateMachine: StateMachine,dt:number): void {
        const playerstate=stateMachine.getContext().state;
        const input=stateMachine.getContext().input;
        const {x,y}= {x:input.moveX,y:input.moveY};
        if(x===0 && y===0)
        {
            stateMachine.endState();
        }
        playerstate.x+=x*dt*DefaultPlayerStats.stats[StatsEnum.speed]*speedModifier.run;
        playerstate.y+=y*dt*DefaultPlayerStats.stats[StatsEnum.speed]*speedModifier.run;
        playerstate.stamina-=StaminaSettings.runDrainPerSecond*dt;
        if(playerstate.stamina<=0)
        {
            stateMachine.endState();
        }
        
    }
    public exit(stateMachine: StateMachine): void {
        
    }
}
