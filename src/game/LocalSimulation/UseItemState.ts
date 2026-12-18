import { nullItemState } from "../../schemas/ItemState";
import { ActionFlag, hasAction } from "../../schemas/PlayerInput";
import { StateCode } from "../../schemas/PlayerState";
import { ItemLogicRegistery } from "../items/ItemLogicRegistery";
import { DashState } from "./DashState";
import { State, StateMachine } from "./StateMachine";

export class UseItemState extends State {
    public handleTransition(stateMachine: StateMachine): void {
        const input = stateMachine.getContext().input;
        if(hasAction(input.actions,ActionFlag.ROLL)) stateMachine.changeState(new DashState());
    }
    public enter(stateMachine: StateMachine): void {
        const context=stateMachine.getContext();
       const slot=context.input.selectedSlot;
       const item=context.Inventory.getItemAtSlot(slot);
       if(item &&item!=nullItemState)
       {
        const itemlogic=ItemLogicRegistery.getItemLogic(item.itemTypeId);
        if(itemlogic) context.timer=itemlogic.timeline.end;
        context.state.state=StateCode.useItem;
       }
        
    }
    public update(stateMachine: StateMachine,dt:number): void {
       
       const context =stateMachine.getContext();
       context.timer=Math.max(0,context.timer-dt);
       if(context.timer<=0)
       {
        stateMachine.endState();
       }
       
    }
    public exit(stateMachine: StateMachine): void {
        
    }
}
