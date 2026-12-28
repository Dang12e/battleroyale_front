import * as Phaser from 'phaser';
import { AnimRegistry } from '../Animation/AnimRegistery';

export class AtlasTestScene extends Phaser.Scene {
    animRegistory!:AnimRegistry;
    constructor() {
        super('AtlasTestScene');
    }

    preload() {
        // Đổi đường dẫn cho đúng nơi bạn đặt file đã export
        this.load.atlas('goblin', 'assets/goblin/goblin.png', 'assets/goblin/goblin.json');
    }

    create() {
        this.animRegistory=new AnimRegistry(this.game);
        this.animRegistory.load();
       const frameNames = this.textures.get('goblin').getFrameNames();

        // 3. Đặt sprite ở giữa màn hình và chạy thử
        const sprite = this.add.sprite(this.scale.width / 2, this.scale.height / 2, 'goblin', frameNames[0]);
        sprite.setScale(3); 
        sprite.play('goblin_walk_');

       
        this.add.rectangle(sprite.x, sprite.y, sprite.width * sprite.scaleX, sprite.height * sprite.scaleY)
            .setStrokeStyle(1, 0x00ff00);
    }
}