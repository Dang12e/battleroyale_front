import { BattleRoyale } from "../../scenes/BattleRoyale";
import { InputHandler } from "./InputHandler";

export class LootInput extends InputHandler<BattleRoyale>{
    private onDragHandler: (pointer:Phaser.Input.Pointer,gameObject:Phaser.GameObjects.Rectangle,dragX:number,dragY:number)=>void;
    private onDropHandler:()=>void;
    private icon: Phaser.GameObjects.Sprite;
    public onEnter(): void {

        const playergridPos=this.context.player.gridPos;
        const input=this.context.input;
        const items=this.context.gridData.getCell(playergridPos.x,playergridPos.y)?.itemsList;
        if(items)
        {
          this.context.dropList.onEnter(playergridPos.x,playergridPos.y,items);
        }
        this.onDragHandler=(pointer:Phaser.Input.Pointer,gameObject:Phaser.GameObjects.Rectangle,dragX:number,dragY:number)=>
        {
           gameObject.x=dragX;
             gameObject.y=dragY;
        }

        input.on('drag',this.onDragHandler);
    }
    public onExit(): void {
        this.context.dropList.onExit();
        this.context.input.setDefaultCursor('default');
        this.context.input.off('drag',this.onDragHandler);
    }

}