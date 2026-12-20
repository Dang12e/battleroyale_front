import { Player } from "../entities/Player";
import { InputHandler } from "../input/InputHandler";

export class SpriteFlipper{
    constructor(private input:InputHandler,private localPlayer:Player)
    {

    }
    public update()
    {
        const input=this.input.getLastestInput();
        if(input.moveX>0) this.localPlayer.sprite.flipX=false;
        else if(input.moveX<0) this.localPlayer.sprite.flipX=true;  
    }

}