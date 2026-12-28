import Phaser from 'phaser';

export class AnimHelper {
  static create(
    scene: Phaser.Scene,
    key: string,
    texture: string,
    start: number,
    end: number,
    frameRate = 10,
    repeat = -1
  ): string {
    if (!scene.anims.exists(key)) {
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(texture, { start, end }),
        frameRate,
        repeat,
      });
    }
    return key;
  }

  static remove(scene: Phaser.Scene, ...keys: string[]): void {
    keys.forEach((k) => scene.anims.remove(k));
  }
}