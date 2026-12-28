export class ChestSpritePool {
  private readonly scene: Phaser.Scene;
  private readonly pool: Phaser.GameObjects.Sprite[] = [];
  private readonly textureKey: string;
  private readonly frame?: string | number;
  private readonly parent?: Phaser.GameObjects.Layer;
  private destroyed = false;

  constructor(
    scene: Phaser.Scene,
    textureKey: string,
    initialCount = 10,
    frame?: string | number,
    parent?: Phaser.GameObjects.Layer
  ) {
    this.scene = scene;
    this.textureKey = textureKey;
    this.frame = frame;
    this.parent = parent;

    for (let i = 0; i < initialCount; i++) {
      this.pool.push(this.createSprite());
    }
  }

  public acquire(x: number, y: number, frame?: string | number): Phaser.GameObjects.Sprite | undefined {
    // 🛡️ Guard: scene đã shutdown hoặc pool đã destroy
    if (this.destroyed || !this.scene?.sys?.isActive()) {
      console.warn('[ChestSpritePool] acquire() called after scene shutdown');
      return undefined;
    }

    // 🛡️ Chỉ tái sử dụng sprite còn thuộc scene hiện tại (loại sprite zombie)
    let chest = this.pool.find(
      (item) => !item.active && item.scene === this.scene
    );

    if (!chest) {
      chest = this.createSprite();
      this.pool.push(chest);
    }

    chest.setPosition(x, y);
    chest.setDepth(y);
    chest.setTexture(this.textureKey, frame ?? this.frame);
    chest.setActive(true);
    chest.setVisible(true);

    return chest;
  }

  public release(chest: Phaser.GameObjects.Sprite): void {
    if (!chest || !chest.scene) return; // sprite đã chết → no-op
    chest.stop();
    chest.removeAllListeners();
    chest.disableInteractive();
    chest.setActive(false);
    chest.setVisible(false);
  }

  /** Gọi khi scene shutdown để dọn pool */
  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const sprite of this.pool) {
      sprite?.destroy();
    }
    this.pool.length = 0;
  }

  private createSprite(): Phaser.GameObjects.Sprite {
    const sprite = this.scene.add.sprite(0, 0, this.textureKey, this.frame);
    sprite.setDepth(0);
    this.parent?.add(sprite);
    sprite.setActive(false);
    sprite.setVisible(false);
    return sprite;
  }
}