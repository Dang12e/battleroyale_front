import { BattleRoyale } from "../../scenes/BattleRoyale";
import { InputHandler } from "./InputHandler";

export class UseItemInput extends InputHandler<UseItemContext>{
    private selectedIndex:number;
    private pointerInputhandler:()=>void;
    public onEnter(): void {
        const scene=this.context.scene;
       const hotbar=scene.hotBar;
       const {x,y}={x:scene.player.gridPos.x,y:scene.player.gridPos.y}
       const item =hotbar.getSlotByIndex(this.context.index);
       hotbar.selectSlot(this.selectedIndex);
       if(!item || item.itemId=='none') return;
       this.selectedIndex=this.context.index;
       scene.rangeOverlay.drawTiles(scene.gridData.getMoveRange({x:x,y:y},3));
       this.pointerInputhandler=()=>{
        const gridpos=this.getTarget();
        const payload: UseItemPayload={index:this.selectedIndex,x:gridpos.x,y:gridpos.y};
        scene.room.send('useItem',payload);
       };
       scene.input.on('pointerdown',this.pointerInputhandler);

       
       
    }
    public onExit(): void {
        this.context.scene.input.off('pointerdown',this.pointerInputhandler);
        
    }

     private getTarget()
    {
        const cord=this.context.scene.cameraController.getPointerWorldPosition();
        return this.context.scene.gridData.getGridpos(cord.x,cord.y);
    }


}
export interface UseItemContext{
   scene: BattleRoyale,
   index:number,
}
export interface UseItemPayload{
    x:number;
    y:number;
    index:number;
}