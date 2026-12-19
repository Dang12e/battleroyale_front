import * as Phaser from 'phaser';

export interface CameraControllerConfig {
    worldWidth: number;
    worldHeight: number;
    zoom?: number;
    minZoom?: number;
    maxZoom?: number;
    zoomStep?: number;
    followLerp?: number;
    enableWheelZoom?: boolean;
}

export class CameraController {
    private readonly scene: Phaser.Scene;
    private readonly camera: Phaser.Cameras.Scene2D.Camera;
    private readonly worldWidth: number;
    private readonly worldHeight: number;
    private readonly minZoom: number;
    private readonly maxZoom: number;
    private readonly zoomStep: number;
    private readonly defaultLerp: number;
    private wheelHandler?: (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[],
        deltaX: number,
        deltaY: number
    ) => void;
    private resizeHandler?: () => void;

    constructor(scene: Phaser.Scene, config: CameraControllerConfig) {
        this.scene = scene;
        this.camera = scene.cameras.main;
        this.worldWidth = config.worldWidth;
        this.worldHeight = config.worldHeight;
        this.minZoom = config.minZoom ?? 2;
        this.maxZoom = config.maxZoom ?? 6;
        this.zoomStep = config.zoomStep ?? 0.5;
        this.defaultLerp = config.followLerp ?? 0.15;

        this.camera.setBounds(0, 0, this.worldWidth, this.worldHeight);
        this.camera.roundPixels = true;
        this.setZoom(config.zoom ?? 4);

        if (config.enableWheelZoom ?? true) {
            this.bindWheelZoom();
        }

        // Khi đổi kích thước cửa sổ, tự kẹp lại zoom để không bao giờ lộ vùng ngoài map
        this.resizeHandler = () => {
            this.setZoom(this.camera.zoom);
        };
        this.scene.scale.on(Phaser.Scale.Events.RESIZE, this.resizeHandler);

        this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.destroy();
        });
    }

    public follow(
        target: Phaser.GameObjects.GameObject | object,
        lerpX = this.defaultLerp,
        lerpY = this.defaultLerp
    ): void {
        this.camera.startFollow(target, true, lerpX, lerpY);
    }

    public stopFollow(): void {
        this.camera.stopFollow();
    }

    public centerOn(worldX: number, worldY: number): void {
        this.camera.centerOn(worldX, worldY);
    }

    public setZoom(zoom: number): void {
        const effectiveMin = this.getEffectiveMinZoom();
        const effectiveMax = Math.max(this.maxZoom, effectiveMin);
        const clamped = Phaser.Math.Clamp(zoom, effectiveMin, effectiveMax);
        this.camera.setZoom(clamped);
    }

    public getZoom(): number {
        return this.camera.zoom;
    }

    public getPointerWorldPosition(
        pointer: Phaser.Input.Pointer = this.scene.input.activePointer
    ): Phaser.Math.Vector2 {
        return this.camera.getWorldPoint(pointer.x, pointer.y);
    }

    /**
     * Mức zoom tối thiểu để khung nhìn camera luôn nằm gọn bên trong map (không hở viền đen)
     */
    private getEffectiveMinZoom(): number {
        const fitWidthZoom = this.camera.width / this.worldWidth;
        const fitHeightZoom = this.camera.height / this.worldHeight;
        const fitMapZoom = Math.max(fitWidthZoom, fitHeightZoom);
        return Math.max(this.minZoom, fitMapZoom);
    }

    private bindWheelZoom(): void {
        this.wheelHandler = (_pointer, _over, _deltaX, deltaY) => {
            const nextZoom =
                deltaY > 0
                    ? this.camera.zoom - this.zoomStep
                    : this.camera.zoom + this.zoomStep;
            this.setZoom(nextZoom);
        };
        this.scene.input.on('wheel', this.wheelHandler);
    }

    public destroy(): void {
        if (this.wheelHandler) {
            this.scene.input.off('wheel', this.wheelHandler);
            this.wheelHandler = undefined;
        }
        if (this.resizeHandler) {
            this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.resizeHandler);
            this.resizeHandler = undefined;
        }
    }
}
