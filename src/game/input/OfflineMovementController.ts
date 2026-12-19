import * as Phaser from 'phaser';
import { Player } from '../entities/Player';
import { AnyTilemapLayer, TilemapHelper } from '../../helpers/TileMapHelper';

export interface OfflineMovementConfig {
    worldWidth: number;
    worldHeight: number;
    tileSize: number;
    walkSpeed?: number;
    runSpeed?: number;
    collisionLayer?: AnyTilemapLayer | null;
    tilemapHelper?: TilemapHelper;
}

export class OfflineMovementController {
    private readonly keys: {
        W: Phaser.Input.Keyboard.Key;
        A: Phaser.Input.Keyboard.Key;
        S: Phaser.Input.Keyboard.Key;
        D: Phaser.Input.Keyboard.Key;
        SHIFT: Phaser.Input.Keyboard.Key;
    } | null = null;

    private readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys | null = null;
    private readonly walkSpeed: number;
    private readonly runSpeed: number;
    private readonly worldWidth: number;
    private readonly worldHeight: number;
    private readonly tileSize: number;
    private readonly collisionLayer: AnyTilemapLayer | null;
    private readonly tilemapHelper?: TilemapHelper;

    constructor(
        scene: Phaser.Scene,
        private readonly player: Player,
        config: OfflineMovementConfig
    ) {
        this.worldWidth = config.worldWidth;
        this.worldHeight = config.worldHeight;
        this.tileSize = config.tileSize;
        this.walkSpeed = config.walkSpeed ?? 65;
        this.runSpeed = config.runSpeed ?? 105;
        this.collisionLayer = config.collisionLayer ?? null;
        this.tilemapHelper = config.tilemapHelper;

        if (scene.input.keyboard) {
            this.keys = scene.input.keyboard.addKeys('W,A,S,D,SHIFT') as {
                W: Phaser.Input.Keyboard.Key;
                A: Phaser.Input.Keyboard.Key;
                S: Phaser.Input.Keyboard.Key;
                D: Phaser.Input.Keyboard.Key;
                SHIFT: Phaser.Input.Keyboard.Key;
            };
            this.cursors = scene.input.keyboard.createCursorKeys();
        }
    }

    public update(deltaMs: number): void {
        if (!this.keys) return;

        let mx = 0;
        let my = 0;
        if (this.keys.A.isDown || this.cursors?.left.isDown) mx -= 1;
        if (this.keys.D.isDown || this.cursors?.right.isDown) mx += 1;
        if (this.keys.W.isDown || this.cursors?.up.isDown) my -= 1;
        if (this.keys.S.isDown || this.cursors?.down.isDown) my += 1;

        if (mx === 0 && my === 0) {
            this.player.playAnim('idle');
            return;
        }

        const len = Math.hypot(mx, my);
        if (len > 1) {
            mx /= len;
            my /= len;
        }

        const isRunning = this.keys.SHIFT.isDown;
        const speed = isRunning ? this.runSpeed : this.walkSpeed;
        const dt = deltaMs / 1000;
        const margin = 4;

        const nextX = Phaser.Math.Clamp(this.player.x + mx * speed * dt, margin, this.worldWidth - margin);
        const nextY = Phaser.Math.Clamp(this.player.y + my * speed * dt, margin, this.worldHeight - margin);

        // Kiểm tra va chạm từng trục (trượt mượt quanh gốc cây)
        if (!this.isBlockedAt(nextX, this.player.y)) {
            this.player.x = nextX;
        }
        if (!this.isBlockedAt(this.player.x, nextY)) {
            this.player.y = nextY;
        }

        this.player.gridPos.x = Math.floor(this.player.x / this.tileSize);
        this.player.gridPos.y = Math.floor(this.player.y / this.tileSize);
        this.player.setFacingByDelta(mx);
        this.player.playAnim(isRunning ? 'run' : 'move');
    }

    private isBlockedAt(worldX: number, worldY: number): boolean {
        if (!this.collisionLayer || !this.tilemapHelper) return false;
        const col = Math.floor(worldX / this.tileSize);
        const row = Math.floor(worldY / this.tileSize);
        return this.tilemapHelper.isTileBlocked(this.collisionLayer, col, row);
    }
}
