import * as Phaser from "phaser";

export interface SyncedAttackHitbox {
  cx: number;
  cy: number;
  width: number;
  height: number;
  rangeTiles: number;
}

/**
 * Hiển thị hitbox đồng bộ từ backend (Kiếm = 1 ô, Búa = 2 ô)
 * để trực quan hóa chính xác vùng gây sát thương.
 */
export class HitboxRenderer {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly coordScale: number,
    private readonly depth = 15,
    private readonly onWorldObjectCreated?: (obj: Phaser.GameObjects.GameObject) => void
  ) {}

  public showHitbox(hitbox: SyncedAttackHitbox, weaponType: string): void {
    const worldX = hitbox.cx * this.coordScale;
    const worldY = hitbox.cy * this.coordScale;
    const worldW = hitbox.width * this.coordScale;
    const worldH = hitbox.height * this.coordScale;

    let fillColor = 0xe2e8f0;
    let strokeColor = 0xffffff;
    let duration = 180;

    if (weaponType === "Sword") {
      fillColor = 0x38bdf8;
      strokeColor = 0xbae6fd;
      duration = 200;
    } else if (weaponType === "Hammer") {
      fillColor = 0xf97316;
      strokeColor = 0xfed7aa;
      duration = 320;
    }

    const rect = this.scene.add
      .rectangle(worldX, worldY, worldW, worldH, fillColor, 0.28)
      .setStrokeStyle(1.5, strokeColor, 0.95)
      .setDepth(this.depth);

    this.onWorldObjectCreated?.(rect);

    this.scene.tweens.add({
      targets: rect,
      alpha: 0,
      scaleX: 1.04,
      scaleY: 1.04,
      duration,
      ease: "Quad.easeOut",
      onComplete: () => {
        rect.destroy();
      },
    });
  }
}
