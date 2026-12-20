import { ItemCode } from "../items/ItemLogicRegistery";
import { DefaultPlayerStats, speedModifier, StaminaSettings, StateCode, StatsEnum, timming } from "../../schemas/PlayerState";
import { State, StateMachine } from "./StateMachine";

export class DashState extends State {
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
        
    }
    public update(stateMachine: StateMachine,dt:number): void {
        const context = stateMachine.getContext();
        const playerstate=context.state;
        const input=context.input;
        const {x,y}=this.normalize(input.moveX,input.moveY);
        playerstate.x+=x*dt*DefaultPlayerStats.stats[StatsEnum.speed]*speedModifier.dash;
        playerstate.y+=y*dt*DefaultPlayerStats.stats[StatsEnum.speed]*speedModifier.dash;
    }
    public exit(_stateMachine: StateMachine): void {
        
    }
}
