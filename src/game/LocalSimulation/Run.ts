import { ActionFlag, hasAction } from "../../schemas/PlayerInput";
import { ItemCode } from "../items/ItemLogicRegistery";
import { DefaultPlayerStats, speedModifier, StaminaSettings, StateCode, StatsEnum } from "../../schemas/PlayerState";
import { State, StateMachine } from "./StateMachine";
import { DashState } from "./DashState";
import { IdleState } from "./IdleState";
import { MoveState } from "./MoveState";
import { UseItemState } from "./UseItemState";
import { CollisionLogic } from "../CollisionLogic/CollisionLogic";

export class Run extends State {
    public constructor() {
        super(StateCode.run);
    }

    public handleTransition(stateMachine: StateMachine): void {
        const { input } = stateMachine.getContext();
        const state=stateMachine.getContext().state;

        if(state.stamina<=0) {
            stateMachine.changeState(hasAction(input.actions,ActionFlag.WALK)?new MoveState():new IdleState());
        } else if (hasAction(input.actions, ActionFlag.USE_ITEM)) {
            stateMachine.changeState(new UseItemState());
        } else if (hasAction(input.actions, ActionFlag.ROLL) && state.stamina>=StaminaSettings.rollCost) {
            stateMachine.changeState(new DashState());
        } else if (!hasAction(input.actions,ActionFlag.RUN)) {
            stateMachine.changeState(hasAction(input.actions,ActionFlag.WALK)?new MoveState():new IdleState());
        }
        
    }
    public enter(stateMachine: StateMachine): void {
        const context=stateMachine.getContext();
        context.state.state=StateCode.run;
        context.state.itemcode=ItemCode.none;
        context.state.stateTimer=0;
       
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
