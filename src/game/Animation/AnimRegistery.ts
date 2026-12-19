import { Game, Types } from "phaser";

export interface AnimClipConfig {
    textureKey: string;
    prefix: string;
    key?: string;       // Tên anim tùy chọn (mặc định: `${textureKey}_${prefix}`)
    frameRate?: number;
    repeat?: number;    // -1: lặp vô hạn, 0: chạy 1 lần
    yoyo?: boolean;
}

export class AnimRegistry {
    private game: Game;

    constructor(game: Game) {
        this.game = game;
    }

    /**
     * Hàm load() gọn nhẹ: khai báo toàn bộ animation ở một nơi duy nhất
     */
    public load(): void {
        const clips: AnimClipConfig[] = [
            // Goblin
            { textureKey: "goblin", prefix: "idle_",  frameRate: 8,  repeat: -1 },
            { textureKey: "goblin", prefix: "walk_", frameRate: 10, repeat: -1 },
            { textureKey: "goblin", prefix: "run_",  frameRate: 12, repeat: -1 },
            { textureKey: "goblin", prefix: "roll_", frameRate: 15, repeat: 0  },

            // Human
            { textureKey: "human", prefix: "idle_",    frameRate: 8,  repeat: -1 },
            { textureKey: "human", prefix: "walking_", frameRate: 10, repeat: -1 },
            { textureKey: "human", prefix: "run_",     frameRate: 12, repeat: -1 },
            { textureKey: "human", prefix: "attack_",  frameRate: 30, repeat: 0  },
            { textureKey: "human", prefix: "hammer_",  frameRate: 20, repeat: 0  },
            { textureKey: "human", prefix: "hurt_",    frameRate: 10, repeat: 0  },
            { textureKey: "human", prefix: "death_",   frameRate: 10, repeat: 0  },

            // Sau này thêm nhân vật/quái mới chỉ cần thêm dòng vào đây
            // { textureKey: "knight", prefix: "idle_", frameRate: 8, repeat: -1 },
        ];

        for (const cfg of clips) {
            this.register(cfg);
        }
    }

    private register(cfg: AnimClipConfig): void {
        const animKey = cfg.key ?? `${cfg.textureKey}_${cfg.prefix}`;
        console.log(`key:${cfg.textureKey}_${cfg.prefix}`);

        if (this.game.anims.exists(animKey)) return;

        if (!this.game.textures.exists(cfg.textureKey)) {
            console.warn(`[AnimRegistry] Texture "${cfg.textureKey}" chưa được preload!`);
            return;
        }

        const frames: Types.Animations.AnimationFrame[] = this.game.textures
            .get(cfg.textureKey)
            .getFrameNames()
            .filter((name) => name.startsWith(cfg.prefix))
            .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
            .map((frame) => ({ key: cfg.textureKey, frame }));

        if (frames.length === 0) {
            console.warn(`[AnimRegistry] Không tìm thấy frame "${cfg.prefix}" trong "${cfg.textureKey}"`);
            return;
        }

        this.game.anims.create({
            key: animKey,
            frames,
            frameRate: cfg.frameRate ?? 10,
            repeat: cfg.repeat ?? -1,
            yoyo: cfg.yoyo ?? false
        });
    }
}