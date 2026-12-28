import { InputHandler } from "../input/InputHandler";
import { PlayerRenderer } from "../Render/Player/PlayerRender";

export class SpriteFlipper{
    constructor(
        private input:InputHandler,
        private readonly playerRenderer:PlayerRenderer
    ) {}

    public update()
    {
        const input=this.input.getLastestInput();
        if(input.moveX>0) this.playerRenderer.setLocalFacing(false);
        else if(input.moveX<0) this.playerRenderer.setLocalFacing(true);
    }
}