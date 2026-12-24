import { Animations, GameObjects, Scene } from "phaser";


export interface SpawnExplosionOptions {
  /** Tỉ lệ scale, mặc định 1 */
  scale?: number;
  /** Độ sâu hiển thị (z-index), mặc định theo tọa độ Y */
  depth?: number;
  /** Màu tint (vd: 0xffaa00), null để bỏ tint */
  tint?: number | null;
  /** Thời gian sống tối đa fallback (ms) để tránh kẹt pool, mặc định 1500 */
  ttlMs?: number;
  /** Bỏ qua kiểm tra visibleRadius nếu true */
  ignoreRadius?: boolean;
  /** Nếu spawnGrid: true = lấy tâm ô, false = góc trên-trái, mặc định true */
  center?: boolean;
}

export interface ExplosionTileMessage {
  x: number;
  y: number;
  ttlMs?: number;
}

export class ExplosionVfxPool {
  private readonly keyAnimation: string;
  private readonly keyTexture: string;
  private readonly size: number;
  private readonly scene: Scene;
  private player: GameObjects.Container | null;
  private readonly cellSize: number;
  private readonly visibleRadius: number;
  private readonly parent?: GameObjects.Layer;

  private readonly radiusSq: number;
  private readonly pool: GameObjects.Sprite[] = [];
  private cursor = 0;

  private static readonly DATA_EXPIRE_AT = 'expireAt';
  private static readonly DATA_SPAWNED_AT = 'spawnedAt';

  constructor(
    keyAnimation: string,
    keyTexture: string,
    size: number,
    scene: Scene,
    player: GameObjects.Container | null,
    cellSize: number,
    visibleRadius: number,
    parent?: GameObjects.Layer
  ) {
    this.keyAnimation = keyAnimation;
    this.keyTexture = keyTexture;
    this.size = Math.max(1, Math.trunc(size));
    this.scene = scene;
    this.player = player;
    this.cellSize = cellSize;
    this.visibleRadius = visibleRadius;
    this.parent = parent;

    this.radiusSq =
      Number.isFinite(visibleRadius) && visibleRadius > 0
        ? visibleRadius * visibleRadius
        : Number.POSITIVE_INFINITY;

    for (let i = 0; i < this.size; i++) {
      const sprite = scene.add
        .sprite(0, 0, keyTexture)
        .setActive(false)
        .setVisible(false)
        .setDepth(0);
      this.parent?.add(sprite);

      sprite.setData(ExplosionVfxPool.DATA_EXPIRE_AT, 0);
      sprite.setData(ExplosionVfxPool.DATA_SPAWNED_AT, 0);

      sprite.on(
        Animations.Events.ANIMATION_COMPLETE,
        (anim: Animations.Animation) => {
          if (anim.key === this.keyAnimation) {
            this.release(sprite);
          }
        }
      );

      this.pool.push(sprite);
    }
  }

  public setPlayer(player: GameObjects.Container | null): void {
    this.player = player;
  }

  public isInVisibleRadius(worldX: number, worldY: number): boolean {
    if (!Number.isFinite(this.radiusSq)) return true;
    if (!this.player || !this.player.active) return false;

    const dx = worldX - this.player.x;
    const dy = worldY - this.player.y;
    return dx * dx + dy * dy <= this.radiusSq;
  }

  public spawnGrid(
    col: number,
    row: number,
    options: SpawnExplosionOptions = {}
  ): GameObjects.Sprite | null {
    const centerOffset = options.center !== false ? this.cellSize * 0.5 : 0;
    const worldX = col * this.cellSize + centerOffset;
    const worldY = row * this.cellSize + centerOffset;
    return this.spawnWorld(worldX, worldY, options);
  }

  public spawnWorld(
    worldX: number,
    worldY: number,
    options: SpawnExplosionOptions = {}
  ): GameObjects.Sprite | null {
    const {
      scale = 1,
      depth = worldY + 1,
      tint = null,
      ttlMs = 1500,
      ignoreRadius = false,
    } = options;

    if (!ignoreRadius && !this.isInVisibleRadius(worldX, worldY)) {
      return null;
    }

    if (!this.scene.anims.exists(this.keyAnimation)) {
      return null;
    }

    const sprite = this.acquire();
    const now = this.scene.time.now;

    sprite.stop();
    sprite.setTexture(this.keyTexture,0);
    sprite.setPosition(worldX, worldY);
    sprite.setRotation(0);
    sprite.setScale(scale);
    sprite.setDepth(depth);

    if (tint !== null) {
      sprite.setTint(tint);
    } else {
      sprite.clearTint();
    }

    sprite.setData(ExplosionVfxPool.DATA_SPAWNED_AT, now);
    sprite.setData(ExplosionVfxPool.DATA_EXPIRE_AT, now + ttlMs);
    sprite.setActive(true);
    sprite.setVisible(true);

    sprite.play({
      key: this.keyAnimation,
      repeat: 0,
      hideOnComplete: false,
    });

    return sprite;
  }

  public update(time: number): void {
    for (let i = 0; i < this.pool.length; i++) {
      const sprite = this.pool[i];
      const expireAt = (sprite.getData(ExplosionVfxPool.DATA_EXPIRE_AT) as number) ?? 0;
      if (sprite.active && time >= expireAt) {
        this.release(sprite);
      }
    }
  }

  public release(sprite: GameObjects.Sprite): void {
    sprite.stop();
    sprite.clearTint();
    sprite.setActive(false);
    sprite.setVisible(false);
    sprite.setData(ExplosionVfxPool.DATA_EXPIRE_AT, 0);
  }

  public releaseAll(): void {
    for (let i = 0; i < this.pool.length; i++) {
      const sprite = this.pool[i];
      if (sprite.active) {
        this.release(sprite);
      }
    }
  }

  public destroy(): void {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].destroy();
    }
    this.pool.length = 0;
  }

  private acquire(): GameObjects.Sprite {
    for (let i = 0; i < this.size; i++) {
      const idx = (this.cursor + i) % this.size;
      const candidate = this.pool[idx];
      if (!candidate.active) {
        this.cursor = (idx + 1) % this.size;
        return candidate;
      }
    }

    let oldest = this.pool[0];
    let oldestSpawnedAt =
      (oldest.getData(ExplosionVfxPool.DATA_SPAWNED_AT) as number) ?? 0;

    for (let i = 1; i < this.pool.length; i++) {
      const candidate = this.pool[i];
      const spawnedAt =
        (candidate.getData(ExplosionVfxPool.DATA_SPAWNED_AT) as number) ?? 0;
      if (spawnedAt < oldestSpawnedAt) {
        oldest = candidate;
        oldestSpawnedAt = spawnedAt;
      }
    }

    return oldest;
  }
}