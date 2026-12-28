import { Scene } from 'phaser';

export class Preloader extends Scene
{
    constructor ()
    {
        super('Preloader');
    }

    init ()
    {
        const { width, height } = this.scale;
        this.add.rectangle(0, 0, width, height, 0x0b0f17).setOrigin(0);
        this.add.text(width / 2, height / 2 - 36, 'Loading game assets...', {
            fontFamily: 'monospace',
            fontSize: '22px',
            color: '#f8fafc',
        }).setOrigin(0.5);
        this.add.rectangle(width / 2, height / 2 + 12, 468, 32).setStrokeStyle(1, 0xffffff);
        const bar = this.add.rectangle(width / 2 - 230, height / 2 + 12, 4, 28, 0xffffff);
        bar.setOrigin(0, 0.5);

        //  Use the 'progress' event emitted by the LoaderPlugin to update the loading bar
        this.load.on('progress', (progress: number) => {

            //  Update the progress bar (our bar is 464px wide, so 100% = 464px)
            bar.width = 4 + (460 * progress);

        });
    }

    preload ()
    {
        this.load.setPath('assets');
        this.load.tilemapTiledJSON('map', 'Map/BYmap50x50x16.json');
        this.load.image('terrain-img', 'Map/spr_tileset_sunnysideworld_16px.png');
        this.load.atlas('goblin', 'goblin/goblin.png', 'goblin/goblin.json');
        this.load.image('chest', 'pixel/chest.png');
        this.load.image('slot', 'itemicon/itemdisc_01.png');
        this.load.image('none', 'itemicon/slot00.png');
        this.load.image('sword', 'itemicon/sword.png');
        this.load.image('medkit', 'itemicon/medkit.png');
        this.load.image('armor', 'itemicon/armor.png');
        this.load.image('hammer', 'itemicon/hammer.png');
        this.load.image('axe', 'itemicon/axe.png');
        this.load.spritesheet('vfx-explosion', 'vfx/impact_fireclouds_med_sheet.png', {
            frameWidth: 100,
            frameHeight: 100,
        });
    }

    create ()
    {
        //  When all the assets have loaded, it's often worth creating global objects here that the rest of the game can use.
        //  For example, you can define global animations here, so we can use them in other scenes.

        this.scene.start('LobbyScene');
    }
}
