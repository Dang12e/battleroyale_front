import * as Phaser from 'phaser';

export type CornerAnchor = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface KillAliveDisplayOptions {
    width?: number;
    height?: number;
    padding?: number;
    anchor?: CornerAnchor;
    /** Layer/Container UI mà display sẽ được add vào ngay trong constructor */
    layer?: Phaser.GameObjects.Layer | Phaser.GameObjects.Container;
}

export class KillAliveDisplay {
    public readonly container: Phaser.GameObjects.Container;

    private readonly scene: Phaser.Scene;
    private readonly bg: Phaser.GameObjects.Rectangle;
    private readonly killText: Phaser.GameObjects.Text;
    private readonly aliveText: Phaser.GameObjects.Text;

    private readonly width: number;
    private readonly height: number;
    private readonly padding: number;
    private readonly anchor: CornerAnchor;

    private readonly handleResize = (gameSize: Phaser.Structs.Size): void => {
        this.reposition(gameSize.width, gameSize.height);
    };

    constructor(scene: Phaser.Scene, options: KillAliveDisplayOptions = {}) {
        this.scene = scene;
        this.width = options.width ?? 240;
        this.height = options.height ?? 92;
        this.padding = options.padding ?? 16;
        this.anchor = options.anchor ?? 'top-left';

        this.container = scene.add.container(0, 0);

        this.bg = scene.add
            .rectangle(0, 0, this.width, this.height, 0x111111, 0.75)
            .setOrigin(0, 0)
            .setStrokeStyle(2, 0xffffff, 0.85);
        this.container.add(this.bg);

        const pixelFont: Phaser.Types.GameObjects.Text.TextStyle = {
            fontFamily: '"Press Start 2P", "Courier New", monospace',
            fontSize: '14px',
            color: '#ffffff',
            padding: { x: 6, y: 4 },
            resolution: 1,
        };

        this.killText = scene.add.text(14, 16, 'HẠ: 0', pixelFont);
        this.aliveText = scene.add.text(14, 50, 'SỐNG: ...', {
            ...pixelFont,
            fontSize: '12px',
            color: '#33ff66',
        });

        this.container.add([this.killText, this.aliveText]);

        // Gắn vào UI layer ngay trong constructor nếu có truyền vào
        if (options.layer) {
            options.layer.add(this.container);
        }

        this.reposition(scene.scale.width, scene.scale.height);

        scene.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            scene.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize);
        });
    }

    private reposition(gameWidth: number, gameHeight: number): void {
        let x = this.padding;
        let y = this.padding;

        switch (this.anchor) {
            case 'top-right':
                x = gameWidth - this.width - this.padding;
                break;
            case 'bottom-left':
                y = gameHeight - this.height - this.padding;
                break;
            case 'bottom-right':
                x = gameWidth - this.width - this.padding;
                y = gameHeight - this.height - this.padding;
                break;
            case 'top-left':
            default:
                break;
        }

        this.container.setPosition(x, y);
    }

    /** Cập nhật số kill */
    public setKill(count: number): void {
        this.killText.setText(`HẠ: ${count}`);
    }

    /**
     * Cập nhật SỐ PLAYER CÒN SỐNG trong phòng (không phải alive của local player).
     * @param aliveCount tổng số player có `alive === true`
     */
    public setAlive(aliveCount: number): void {
        this.aliveText.setText(`SỐNG: ${aliveCount}`);
        this.aliveText.setColor(aliveCount > 0 ? '#33ff66' : '#ff3333');
    }

    /** Gắn vào UI layer (Container hoặc Layer) — có thể gọi thêm nếu muốn đổi layer */
    public addTo(parent: Phaser.GameObjects.Container | Phaser.GameObjects.Layer): this {
        parent.add(this.container);
        return this;
    }
}