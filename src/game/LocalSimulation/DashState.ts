import { ItemCode } from "../items/ItemLogicRegistery";
import { DefaultPlayerStats, speedModifier, StaminaSettings, StateCode, StatsEnum, timming } from "../../schemas/PlayerState";
import { State } from "./State";
import type { StateMachine } from "./StateMachine";
import { CollisionLogic } from "../CollisionLogic/CollisionLogic";

export class DashState extends State {
    private static instance?: DashState;

    public static getInstance(): DashState {
        return this.instance ?? (this.instance = new DashState());
    }

    public constructor() {
        super(StateCode.dash);
    }

    public handleTransition(stateMachine: StateMachine): void {
    }
    public enter(stateMachine: StateMachine): void {
        const context = stateMachine.getContext();
        if(context.state.stamina<StaminaSettings.rollCost)
        {
            stateMachine.endState();
            return;
        }
        context.state.stamina-=StaminaSettings.rollCost;
        context.state.state=StateCode.dash;
        context.state.itemcode=ItemCode.none;
        context.state.stateTimer=timming.dash;
        context.timer=0;
        
    }
    public update(stateMachine: StateMachine,dt:number): void {
        const context = stateMachine.getContext();
        const playerstate=context.state;
        const input=context.input;
        const {x,y}=this.normalize(input.moveX,input.moveY);
        const speed=(DefaultPlayerStats.stats[StatsEnum.speed]+(playerstate.modifiers?.[StatsEnum.speed] ?? 0))*speedModifier.dash;
        CollisionLogic.movePlayerWithCollisionLogic(playerstate,speed,x,y,dt,context.gridData);
    }
    public exit(_stateMachine: StateMachine): void {
        
    }
}
