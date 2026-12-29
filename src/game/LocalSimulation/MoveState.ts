import { ActionFlag, hasAction } from "../../schemas/PlayerInput";
import { ItemCode } from "../items/ItemLogicRegistery";
import { DefaultPlayerStats, StateCode, StatsEnum, StaminaSettings } from "../../schemas/PlayerState";
import { State } from "./State";
import type { StateMachine } from "./StateMachine";
import { DashState } from "./DashState";
import { Run } from "./Run";
import { UseItemState } from "./UseItemState";
import { CollisionLogic } from "../CollisionLogic/CollisionLogic";

export class MoveState extends State {
    private static instance?: MoveState;

    public static getInstance(): MoveState {
        return this.instance ?? (this.instance = new MoveState());
    }

    public constructor() {
        super(StateCode.walk);
    }

    public handleTransition(stateMachine: StateMachine): void {
        const { input } = stateMachine.getContext();

        if (hasAction(input.actions, ActionFlag.USE_ITEM)) {
            stateMachine.changeState(UseItemState.getInstance());
        } else if (hasAction(input.actions, ActionFlag.ROLL) && stateMachine.getContext().state.stamina >= StaminaSettings.rollCost) {
            stateMachine.changeState(DashState.getInstance());
        }
        else if (hasAction(input.actions, ActionFlag.RUN) && stateMachine.getContext().state.stamina > 20) {
            stateMachine.changeState(Run.getInstance());
        }
    }
    public update(stateMachine: StateMachine, dt: number): void {
        const playerstate=stateMachine.getContext().state;
        const input=stateMachine.getContext().input;
        const {x,y}= {x:input.moveX,y:input.moveY};
        if(x===0 && y===0)
        {
            stateMachine.endState();
            return;
        }
        const direction=this.normalize(x,y);
        
        const speed=DefaultPlayerStats.stats[StatsEnum.speed]+(playerstate.modifiers?.[StatsEnum.speed] ?? 0);
        CollisionLogic.movePlayerWithCollisionLogic(playerstate,speed,direction.x,direction.y,dt,stateMachine.getContext().gridData);
        playerstate.stamina=Math.min(
            StaminaSettings.max,
            playerstate.stamina+StaminaSettings.walkRecoveryPerSecond*dt
        );

    }
    public enter(stateMachine: StateMachine): void {
        const playerstate=stateMachine.getContext().state;
        playerstate.state=StateCode.walk;
        playerstate.itemcode=ItemCode.none;
        playerstate.stateTimer=1.2;
        stateMachine.getContext().timer=0;
        
    }
    
    public exit(_stateMachine: StateMachine): void {
       
    }
}
