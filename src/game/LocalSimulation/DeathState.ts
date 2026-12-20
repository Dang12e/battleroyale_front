import { StateCode } from "../../schemas/PlayerState";
import { ItemCode } from "../items/ItemLogicRegistery";
import { State, StateMachine } from "./StateMachine";

export class DeathState extends State {
    public constructor() {
        super(StateCode.death);
    }

    public handleTransition(_stateMachine: StateMachine): void {
        
    }
    public enter(stateMachine: StateMachine): void {
        const state=stateMachine.getContext().state;
        state.state=StateCode.death;
        state.itemcode=ItemCode.none;
        state.stateTimer=0;
        
    }
    public update(_stateMachine: StateMachine,_dt:number): void {
      
    }
    public exit(_stateMachine: StateMachine): void {
        
    }
}
