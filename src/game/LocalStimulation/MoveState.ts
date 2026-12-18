import { DefaultPlayerStats, StatsEnum } from "../../schemas/PlayerState";
import { State, StateMachine } from "./StateMachine";

export class MoveState extends State {
    public update(stateMachine: StateMachine, dt: number): void {
        const playerstate=stateMachine.getContext().state;
        const input=stateMachine.getContext().input;
        const {x,y}= {x:input.moveX,y:input.moveY};
        playerstate.x+=x*dt*DefaultPlayerStats.stats[StatsEnum.speed];
        playerstate.y+=y*dt*DefaultPlayerStats.stats[StatsEnum.speed];

    }
    public enter(stateMachine: StateMachine): void {
        
    }
    
    public exit(stateMachine: StateMachine): void {
       
    }
}
