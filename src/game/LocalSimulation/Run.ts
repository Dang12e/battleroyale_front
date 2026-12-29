import { ActionFlag, hasAction } from "../../schemas/PlayerInput";
import { ItemCode } from "../items/ItemLogicRegistery";
import { DefaultPlayerStats, speedModifier, StaminaSettings, StateCode, StatsEnum } from "../../schemas/PlayerState";
import { State } from "./State";
import type { StateMachine } from "./StateMachine";
import { DashState } from "./DashState";
import { IdleState } from "./IdleState";
import { MoveState } from "./MoveState";
import { UseItemState } from "./UseItemState";
import { CollisionLogic } from "../CollisionLogic/CollisionLogic";
import { ItemState } from "../../schemas/ItemState";

export class Run extends State {
    private static instance?: Run;

    public static getInstance(): Run {
        return this.instance ?? (this.instance = new Run());
    }

    public constructor() {
        super(StateCode.run);
    }

    public handleTransition(stateMachine: StateMachine): void {
        const { input } = stateMachine.getContext();
        const state=stateMachine.getContext().state;

        if(state.stamina<=0) {
            stateMachine.changeState(hasAction(input.actions,ActionFlag.WALK)?MoveState.getInstance():IdleState.getInstance());
        } else if (hasAction(input.actions, ActionFlag.USE_ITEM)) {
            stateMachine.changeState(UseItemState.getInstance());
        } else if (hasAction(input.actions, ActionFlag.ROLL) && state.stamina>=StaminaSettings.rollCost) {
            stateMachine.changeState(DashState.getInstance());
        } else if (!hasAction(input.actions,ActionFlag.RUN)) {
            stateMachine.changeState(hasAction(input.actions,ActionFlag.WALK)?MoveState.getInstance():IdleState.getInstance());
        }
        
    }
    public enter(stateMachine: StateMachine): void {
        const context=stateMachine.getContext();
        context.state.state=StateCode.run;
        context.state.itemcode=ItemCode.none;
        context.state.stateTimer=1.2;
        stateMachine.getContext().timer=0;
       
    }
    public update(stateMachine: StateMachine,dt:number): void {
        const playerstate=stateMachine.getContext().state;
        const input=stateMachine.getContext().input;
        const {x,y}=this.normalize(input.moveX,input.moveY);
        if(x===0 && y===0)
        {
            stateMachine.endState();
            return;
        }
        const speed=(DefaultPlayerStats.stats[StatsEnum.speed]+(playerstate.modifiers?.[StatsEnum.speed] ?? 0))*speedModifier.run;
        CollisionLogic.movePlayerWithCollisionLogic(playerstate,speed,x,y,dt,stateMachine.getContext().gridData);
        playerstate.stamina-=StaminaSettings.runDrainPerSecond*dt;
        
    }
    public exit(_stateMachine: StateMachine): void {
        
    }
}
