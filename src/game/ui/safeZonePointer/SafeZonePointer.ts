
import { GameObjects, Scene } from "phaser";

export interface SafeZonePointerConfig {
    scene: Scene;
    layer: GameObjects.Layer | GameObjects.Container;

    orbitRadius?: number;
    minTargetDistance?: number;

    size?: number;
    color?: number;
    alpha?: number;
}

export class SafeZonePointer {
    private readonly scene: Scene;
    private readonly pointer: GameObjects.Graphics;

    private playerX = 0;
    private playerY = 0;

    private targetX = 0;
    private targetY = 0;

    private orbitRadius: number;
    private minTargetDistance: number;

    private size: number;
    private color: number;
    private alpha: number;

    private visible = false;

    constructor(config: SafeZonePointerConfig) {
        this.scene = config.scene;

        this.orbitRadius = config.orbitRadius ?? 45;
        this.minTargetDistance = config.minTargetDistance ?? 200;

        this.size = config.size ?? 12;
        this.color = config.color ?? 0xffffff;
        this.alpha = config.alpha ?? 1;

        this.pointer = this.scene.add.graphics();

        config.layer.add(this.pointer);

        this.pointer.setDepth(100);
        this.pointer.setVisible(false);
    }

    /**
     * Update player world position.
     */
    setPlayerPosition(x: number, y: number): void {
        this.playerX = x;
        this.playerY = y;
    }

    /**
     * Update target world position.
     */
    setTarget(x: number, y: number): void {
        this.targetX = x;
        this.targetY = y;
    }

    /**
     * Configure minimum distance before showing pointer.
     */
    setMinTargetDistance(distance: number): void {
        this.minTargetDistance = Math.max(0, distance);
    }

    /**
     * Configure orbit radius.
     */
    setOrbitRadius(radius: number): void {
        this.orbitRadius = Math.max(0, radius);
    }

    /**
     * Update pointer position and direction.
     */
    update(): void {
        const dx = this.targetX - this.playerX;
        const dy = this.targetY - this.playerY;

        const distanceSquared = dx * dx + dy * dy;

        if (distanceSquared <= this.minTargetDistance ** 2) {
            this.hide();
            return;
        }

        this.show();

        const angle = Math.atan2(dy, dx);

        // Pointer position around player.
        const x = this.playerX + Math.cos(angle) * this.orbitRadius;
        const y = this.playerY + Math.sin(angle) * this.orbitRadius;

        this.pointer.setPosition(x, y);

        // Triangle points toward target.
        this.pointer.clear();

        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const tipX = cos * this.size;
        const tipY = sin * this.size;

        const backX = -cos * this.size * 0.7;
        const backY = -sin * this.size * 0.7;

        const sideX = -sin * this.size * 0.65;
        const sideY = cos * this.size * 0.65;

        this.pointer.fillStyle(this.color, this.alpha);

        this.pointer.fillTriangle(
            tipX,
            tipY,
            backX + sideX,
            backY + sideY,
            backX - sideX,
            backY - sideY
        );
    }

    show(): void {
        if (this.visible) return;

        this.visible = true;
        this.pointer.setVisible(true);
    }

    hide(): void {
        if (!this.visible) return;

        this.visible = false;
        this.pointer.setVisible(false);
    }

    destroy(): void {
        this.pointer.destroy();
    }
}

