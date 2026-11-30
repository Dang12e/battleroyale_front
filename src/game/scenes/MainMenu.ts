import { Scene, GameObjects, Scale, Scenes } from 'phaser';
import { animKey, charKey, FONT, HEX, P, PIXEL_SCALE } from '../art/PixelArt';

export class MainMenu extends Scene
{
    background: GameObjects.TileSprite;

    constructor ()
    {
        super('MainMenu');
    }

    create ()
    {
        const { width: w, height: h } = this.scale;
        this.background = this.add.tileSprite(0, 0, w, h, 'tile-grass').setOrigin(0).setTileScale(3);
        this.add.rectangle(0, 0, w, h, HEX(P.out), 0.5).setOrigin(0);

        this.add.text(w / 2, h / 2 - 120, 'BATTLE\nROYALE', {
            fontFamily: FONT, fontSize: '104px', color: P.gold, align: 'center', lineSpacing: -24,
            shadow: { offsetX: 6, offsetY: 6, color: '#a8150f', fill: true },
        }).setOrigin(0.5);
        this.add.text(w / 2, h / 2 + 10, 'Sống sót đến người cuối cùng', { fontFamily: FONT, fontSize: '30px', color: '#ece8f4' }).setOrigin(0.5);

        this.add.sprite(w / 2 - 250, h / 2 - 110, charKey('ally')).setScale(PIXEL_SCALE * 3).play(animKey('ally', 'idle', 1));
        this.add.sprite(w / 2 + 250, h / 2 - 110, charKey('foe')).setScale(PIXEL_SCALE * 3).play(animKey('foe', 'idle', 3));

        const btn = this.add.text(w / 2, h / 2 + 100, 'Vào trận', {
            fontFamily: FONT, fontSize: '38px', color: '#1a1405', backgroundColor: P.gold, padding: { x: 28, y: 8 },
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        btn.on('pointerover', () => btn.setBackgroundColor('#fde68a'));
        btn.on('pointerout', () => btn.setBackgroundColor(P.gold));
        const start = () => this.scene.start('BattleRoyale');
        btn.on('pointerdown', start);
        this.input.keyboard?.once('keydown-ENTER', start);
        this.add.text(w / 2, h / 2 + 150, 'hoặc nhấn Enter', { fontFamily: FONT, fontSize: '20px', color: '#aaa4c0' }).setOrigin(0.5);

        // Vẽ lại bố cục khi đổi kích thước cửa sổ
        const onResize = () => this.scene.restart();
        this.scale.once(Scale.Events.RESIZE, onResize);
        this.events.once(Scenes.Events.SHUTDOWN, () => this.scale.off(Scale.Events.RESIZE, onResize));
    }

    update ()
    {
        this.background.tilePositionX += 0.15;
        this.background.tilePositionY += 0.08;
    }
}
