import { Scene, Tilemaps } from 'phaser';

export type AnyTilemapLayer = Tilemaps.TilemapLayer | Tilemaps.TilemapGPULayer;

export interface TiledTilesetConfig {
    tilesetName: string; // Tên tileset khai báo trong file JSON của Tiled
    imageKey: string;    // Key đã load trong preload()
}

export interface TiledLayerConfig {
    name: string;
    depth: number;
    visible?: boolean;
    alpha?: number;
}

export interface TiledMapConfig {
    mapKey: string;
    tilesets: TiledTilesetConfig[];
    layers: TiledLayerConfig[];
    collisionLayerName?: string;
    scale?: number;
}

export interface TiledMapResult {
    map: Tilemaps.Tilemap;
    layers: Record<string, AnyTilemapLayer>;
    collisionLayer: AnyTilemapLayer | null;
    tileWidth: number;
    tileHeight: number;
    worldWidth: number;
    worldHeight: number;
}

export class TilemapHelper {
    constructor(private scene: Scene) {}

    // 1. Load JSON (ưu tiên lấy từ cache đã preload, nếu chưa có thì fetch theo path/url)
    async loadJsonGrid(keyOrUrl: string): Promise<number[][]> {
        const cached = this.scene.cache.json.get(keyOrUrl);
        if (cached) return cached as number[][];

        const res = await fetch(keyOrUrl);
        return (await res.json()) as number[][];
    }

    // 2. Tạo TilemapLayer từ mảng 2D index + spritesheet/image key
    createTileLayer(
        data: number[][],
        sheetKey: string,
        tileSize: number,
        depth = 0,
        scale = 1
    ): AnyTilemapLayer | null {
        const map = this.scene.make.tilemap({
            data,
            tileWidth: tileSize,
            tileHeight: tileSize
        });

        const tileset = map.addTilesetImage(sheetKey, sheetKey, tileSize, tileSize);
        if (!tileset) return null;

        const layer = map.createLayer(0, tileset, 0, 0);
        layer?.setScale(scale);
        layer?.setDepth(depth);
        return layer;
    }

    // 3. Dựng Tiled Tilemap JSON nhiều layer + tileset (ví dụ land_map.json)
    createTiledMap(config: TiledMapConfig): TiledMapResult {
        const scale = config.scale ?? 1;
        const map = this.scene.make.tilemap({ key: config.mapKey });

        const tilesets: Tilemaps.Tileset[] = [];
        for (const tsCfg of config.tilesets) {
            const ts = map.addTilesetImage(tsCfg.tilesetName, tsCfg.imageKey);
            if (ts) {
                tilesets.push(ts);
            } else {
                console.warn(
                    `[TilemapHelper] Không gắn được tileset "${tsCfg.tilesetName}" với image "${tsCfg.imageKey}"`
                );
            }
        }

        const layers: Record<string, AnyTilemapLayer> = {};
        for (const layerCfg of config.layers) {
            const layer = map.createLayer(layerCfg.name, tilesets, 0, 0);
            if (!layer) {
                console.warn(`[TilemapHelper] Không tìm thấy layer "${layerCfg.name}"`);
                continue;
            }
            layer.setDepth(layerCfg.depth);
            layer.setScale(scale);
            if (layerCfg.visible !== undefined) layer.setVisible(layerCfg.visible);
            if (layerCfg.alpha !== undefined) layer.setAlpha(layerCfg.alpha);
            layers[layerCfg.name] = layer;
        }

        const collisionName = config.collisionLayerName ?? 'Collision';
        const collisionLayer = layers[collisionName] ?? null;
        if (collisionLayer) {
            collisionLayer.setCollisionByExclusion([-1]);
        }

        return {
            map,
            layers,
            collisionLayer,
            tileWidth: map.tileWidth * scale,
            tileHeight: map.tileHeight * scale,
            worldWidth: map.widthInPixels * scale,
            worldHeight: map.heightInPixels * scale
        };
    }

    // 4. Kiểm tra 1 ô (col, row) có bị chặn bởi layer Collision hay không
    isTileBlocked(
        collisionLayer: AnyTilemapLayer | null,
        col: number,
        row: number
    ): boolean {
        if (!collisionLayer) return false;
        const tile = collisionLayer.getTileAt(col, row);
        return tile !== null && tile.index !== -1;
    }
}
