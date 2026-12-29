import { StateCode } from "../../schemas/PlayerState";
import { ItemCode } from "../items/ItemLogicRegistery";
import { State } from "./State";
import type { StateMachine } from "./StateMachine";

export class DeathState extends State {
    private static instance?: DeathState;

    public static getInstance(): DeathState {
        return this.instance ?? (this.instance = new DeathState());
    }

    public constructor() {
        super(StateCode.death);
    }

    public handleTransition(_stateMachine: StateMachine): void {
        
    }
    public enter(stateMachine: StateMachine): void {
        const state=stateMachine.getContext().state;
        state.state=StateCode.death;
        state.itemcode=ItemCode.none;
        state.stateTimer=1.2;
        stateMachine.getContext().timer=0;
        
    }
    public update(_stateMachine: StateMachine,_dt:number): void {
      
    }
    public exit(_stateMachine: StateMachine): void {
        
    }
}
