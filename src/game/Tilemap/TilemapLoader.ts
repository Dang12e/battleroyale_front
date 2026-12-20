import Phaser, { Scene, Tilemaps } from "phaser";

export type TilemapLayerAny = Tilemaps.TilemapLayer | Tilemaps.TilemapGPULayer;

export class TileMapLoader {
  private map!: Tilemaps.Tilemap;
  private layers: Record<string, TilemapLayerAny> = {};

  constructor(
    private readonly scene: Scene,
    private readonly parent?: Phaser.GameObjects.Layer,
  ) {}

  public init(
    tiledJsonKey: string,
    tilesetKey: string,
    tilesetName?: string,
  ) {
    this.destroy();

    this.map = this.scene.make.tilemap({ key: tiledJsonKey });
    const resolvedTilesetName = tilesetName ?? this.map.tilesets[0]?.name;

    if (!resolvedTilesetName) {
      throw new Error(`[TileMapLoader] Không tìm thấy tileset trong ${tiledJsonKey}`);
    }

    const tileset = this.map.addTilesetImage(resolvedTilesetName, tilesetKey);
    if (!tileset) {
      throw new Error(
        `[TileMapLoader] Không khớp tên tileset "${resolvedTilesetName}" với ${tiledJsonKey}`
      );
    }

    this.map.layers.forEach((layerData, index) => {
      const layer = this.map.createLayer(layerData.name, tileset, 0, 0);
      if (!layer) return;

      layer.setDepth(index);console.log(`tilelayer depth: ${index}`);
      this.parent?.add(layer);
      this.layers[layerData.name] = layer;
      
    });

    const worldWidth = this.map.widthInPixels;
    const worldHeight = this.map.heightInPixels;

    this.scene.physics?.world.setBounds(0, 0, worldWidth, worldHeight);

    const camera = this.scene.cameras?.main;
    if (!camera) {
      throw new Error("[TileMapLoader] No main camera detected");
    }
    camera.setBounds(0, 0, worldWidth, worldHeight);
  }

  public getMap(): Tilemaps.Tilemap {
    return this.map;
  }

  public getLayer(name: string): TilemapLayerAny | undefined {
    return this.layers[name];
  }

  public destroy(): void {
    Object.values(this.layers).forEach((layer) => layer.destroy());
    this.layers = {};
  }
}