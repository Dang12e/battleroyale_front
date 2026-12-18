import { ActionFlag, hasAction } from "../../schemas/PlayerInput";
import { StateCode } from "../../schemas/PlayerState";
import { State, StateMachine } from "./StateMachine";
import { DashState } from "./DashState";
import { MoveState } from "./MoveState";
import { Run } from "./Run";
import { UseItemState } from "./UseItemState";

export class IdleState extends State {
    public handleTransition(stateMachine: StateMachine): void {
        const { input } = stateMachine.getContext();

        if (hasAction(input.actions, ActionFlag.ROLL)) {
            stateMachine.changeState(new DashState());
        } else if (hasAction(input.actions, ActionFlag.USE_ITEM)) {
            stateMachine.changeState(new UseItemState());
        } else if (input.moveX !== 0 || input.moveY !== 0) {
            if (hasAction(input.actions, ActionFlag.RUN)) {
                stateMachine.changeState(new Run());
            } else {
                stateMachine.changeState(new MoveState());
            }
        }
    }

    public enter(stateMachine: StateMachine): void {
        stateMachine.getContext().state.state=StateCode.idle;
    }
    public update(stateMachine: StateMachine): void {
        
    }
    public exit(stateMachine: StateMachine): void {
      
    }
}
