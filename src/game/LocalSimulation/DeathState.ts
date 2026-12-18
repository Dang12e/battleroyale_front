import { StateCode } from "../../schemas/PlayerState";
import { State, StateMachine } from "./StateMachine";

export class DeathState extends State {
    public handleTransition(stateMachine: StateMachine): void {
        
    }
    public enter(stateMachine: StateMachine): void {
        stateMachine.getContext().state.state=StateCode.death;
    }
    public update(stateMachine: StateMachine,dt:number): void {
      
    }
    public exit(stateMachine: StateMachine): void {
        
    }
}
