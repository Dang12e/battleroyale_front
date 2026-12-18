import { DefaultPlayerStats, speedModifier, StaminaSettings, StateCode, StatsEnum, timming } from "../../schemas/PlayerState";
import { Player } from "../entities/Player";
import { State, StateMachine } from "./StateMachine";

export class DashState extends State {
    public handleTransition(stateMachine: StateMachine): void {
        const context = stateMachine.getContext();

        if (context.timer >= timming.dash) {
            stateMachine.endState();
        }
    }
    public enter(stateMachine: StateMachine): void {
        const context = stateMachine.getContext();
        if(context.state.stamina<StaminaSettings.rollCost)
        {
            stateMachine.endState();
            return;
        }
        context.timer = 0;
        context.state.state=StateCode.dash;
    }
    public update(stateMachine: StateMachine,dt:number): void {
        const context = stateMachine.getContext();
        const playerstate=context.state;
        const input=context.input;
        const {x,y}= {x:input.moveX,y:input.moveY};
        context.timer += dt;
        playerstate.x+=x*dt*DefaultPlayerStats.stats[StatsEnum.speed]*speedModifier.dash;
        playerstate.y+=y*dt*DefaultPlayerStats.stats[StatsEnum.speed]*speedModifier.dash;
    }
    public exit(stateMachine: StateMachine): void {
        
    }
}
