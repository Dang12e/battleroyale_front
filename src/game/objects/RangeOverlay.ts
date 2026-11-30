import { GridPos } from "./GridData";

export class RangeOverlay {
  private graphics: Phaser.GameObjects.Graphics;
  private tileSize: number;
  

  constructor(scene: Phaser.Scene, tileSize: number, depth = 15,parent?: Phaser.GameObjects.Container) {
    this.tileSize = tileSize;
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(depth);
    parent?.add(this.graphics);
  }

  // Vẽ danh sách các ô
  public drawTiles(
    tiles: GridPos[],
    fillColor = 0xfacc15, // vàng: cùng màu "đang chọn" trong bảng màu pixel
    fillAlpha = 0.12,
    strokeColor = 0xfacc15,
    strokeAlpha = 0.5
  ): void {
    this.clear();

    this.graphics.fillStyle(fillColor, fillAlpha);
    this.graphics.lineStyle(2, strokeColor, strokeAlpha);

    const padding = 2; // Tạo khe hở nhỏ giữa các ô cho đẹp
    const size = this.tileSize - padding * 2;

    for (const tile of tiles) {
      const worldX = tile.x * this.tileSize + padding;
      const worldY = tile.y * this.tileSize + padding;

      // Vẽ nền ô và viền ô (có thể dùng fillRoundedRect để bo góc nhẹ)
      this.graphics.fillRect(worldX, worldY, size, size);
      this.graphics.strokeRect(worldX, worldY, size, size);
    }
    // chấm giữa ô như bản demo
    this.graphics.fillStyle(strokeColor, 1);
    for (const tile of tiles) {
      this.graphics.fillRect(tile.x * this.tileSize + this.tileSize / 2 - 2, tile.y * this.tileSize + this.tileSize / 2 - 2, 4, 4);
    }
  }

  public clear(): void {
    this.graphics.clear();
  }
}