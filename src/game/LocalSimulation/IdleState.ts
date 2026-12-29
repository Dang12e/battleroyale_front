import { ActionFlag, hasAction } from "../../schemas/PlayerInput";
import { ItemCode } from "../items/ItemLogicRegistery";
import { StaminaSettings, StateCode } from "../../schemas/PlayerState";
import { State } from "./State";
import type { StateMachine } from "./StateMachine";
import { DashState } from "./DashState";
import { MoveState } from "./MoveState";
import { Run } from "./Run";
import { UseItemState } from "./UseItemState";

export class IdleState extends State {
    private static instance?: IdleState;

    public static getInstance(): IdleState {
        return this.instance ?? (this.instance = new IdleState());
    }

    public constructor() {
        super(StateCode.idle);
    }

    public handleTransition(stateMachine: StateMachine): void {
        const { input } = stateMachine.getContext();

        if (hasAction(input.actions, ActionFlag.USE_ITEM)) {
            stateMachine.changeState(UseItemState.getInstance());
        } else if (hasAction(input.actions, ActionFlag.ROLL)) {
            stateMachine.changeState(DashState.getInstance());
        } else if (input.moveX !== 0 || input.moveY !== 0) {
            if (hasAction(input.actions, ActionFlag.RUN) && stateMachine.getContext().state.stamina > 20) {
                stateMachine.changeState(Run.getInstance());
            } else {
                stateMachine.changeState(MoveState.getInstance());
            }
        }
    }

    public enter(stateMachine: StateMachine): void {
        const context=stateMachine.getContext();
        context.state.state=StateCode.idle;
        context.state.itemcode=ItemCode.none;
        context.state.stateTimer=1;
        context.timer=0;
       
    }
    public update(stateMachine: StateMachine,dt:number): void {
        const state=stateMachine.getContext().state;
        state.stamina=Math.min(StaminaSettings.max,state.stamina+StaminaSettings.idleRecoveryPerSecond*dt);
    }
    public exit(_stateMachine: StateMachine): void {
      
    }
}
