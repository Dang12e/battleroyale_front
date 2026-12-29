import { nullItemState } from "../../schemas/ItemState";
import { ActionFlag, hasAction } from "../../schemas/PlayerInput";
import { StateCode } from "../../schemas/PlayerState";
import { ItemCode, ItemLogicRegistery } from "../items/ItemLogicRegistery";
import { DashState } from "./DashState";
import { State } from "./State";
import type { StateMachine } from "./StateMachine";

export class UseItemState extends State {
    private static instance?: UseItemState;

    public static getInstance(): UseItemState {
        return this.instance ?? (this.instance = new UseItemState());
    }

    public constructor() {
        super(StateCode.useItem);
    }

    public handleTransition(stateMachine: StateMachine): void {
        const input = stateMachine.getContext().input;
        if(hasAction(input.actions,ActionFlag.ROLL)) stateMachine.changeState(DashState.getInstance());
    }
    public enter(stateMachine: StateMachine): void {
        const context=stateMachine.getContext();
        context.state.stateTimer=0;
       const slot=context.input.selectedSlot;
       const item=context.hotbar.getItemAtSlot(slot);
       const itemLogic=item&&item!==nullItemState&&item.code!==ItemCode.none
           ?ItemLogicRegistery.getItemLogic(item.code)
           :undefined;
       if(!item||item===nullItemState||item.code===ItemCode.none||!itemLogic||context.state.stamina<itemLogic.staminaCost)
       {
        stateMachine.endState();
        return;
       }
       context.state.stamina-=itemLogic.staminaCost;
       context.state.state=StateCode.useItem;
       context.state.itemcode=item.code;
       context.state.stateTimer=itemLogic.timeline.end;
       context.timer=itemLogic.timeline.end;
        
    }
    public update(stateMachine: StateMachine, dt: number): void {
  const ctx = stateMachine.getContext();
  ctx.timer += dt;
  if (ctx.timer >= ctx.state.stateTimer) {
    stateMachine.endState();   // -> IdleState, plays "idle_" loop
  }
}
    public exit(_stateMachine: StateMachine): void {
        
    }
}
