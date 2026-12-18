import { ActionFlag, hasAction } from "../../schemas/PlayerInput";
import { DefaultPlayerStats, StateCode, StatsEnum } from "../../schemas/PlayerState";
import { State, StateMachine } from "./StateMachine";
import { DashState } from "./DashState";
import { Run } from "./Run";
import { UseItemState } from "./UseItemState";

export class MoveState extends State {
    public handleTransition(stateMachine: StateMachine): void {
        const { input } = stateMachine.getContext();

        if (hasAction(input.actions, ActionFlag.ROLL)) {
            stateMachine.changeState(new DashState());
        } else if (hasAction(input.actions, ActionFlag.USE_ITEM)) {
            stateMachine.changeState(new UseItemState());
        }
        else if (hasAction(input.actions, ActionFlag.RUN)) {
            stateMachine.changeState(new Run());
        }
    }
    public update(stateMachine: StateMachine, dt: number): void {
        const playerstate=stateMachine.getContext().state;
        const input=stateMachine.getContext().input;
        const {x,y}= {x:input.moveX,y:input.moveY};
        if(x===0 && y===0)
        {
            stateMachine.endState();
        }
        playerstate.x+=x*dt*DefaultPlayerStats.stats[StatsEnum.speed];
        playerstate.y+=y*dt*DefaultPlayerStats.stats[StatsEnum.speed];

    }
    public enter(stateMachine: StateMachine): void {
        const playerstate=stateMachine.getContext().state;
        playerstate.state=StateCode.walk;
    }
    
    public exit(stateMachine: StateMachine): void {
       
    }
}
