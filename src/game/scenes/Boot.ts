import { Scene } from 'phaser';
import { createPixelAnims, preloadPixelArt } from '../art/PixelArt';

export class Boot extends Scene
{
    constructor ()
    {
        super('Boot');
    }

    preload ()
    {
        // Nạp toàn bộ spritesheet pixel trong public/assets/pixel/
        preloadPixelArt(this);
    }

    create ()
    {
        createPixelAnims(this);
        this.scene.start('MainMenu');
    }
}
