export interface TiledLayer {
  name: string;
  type: string;
  width?: number;
  height?: number;
  data?: number[];
}

export interface TiledMapJson {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayer[];
}

export class CollisionGrid {
  public readonly width: number;
  public readonly height: number;
  public readonly tileWidth: number;
  public readonly tileHeight: number;
  public readonly grid: boolean[][];

  constructor(map: TiledMapJson, collisionLayerName = "collision") {
    this.width = map.width;
    this.height = map.height;
    this.tileWidth = map.tilewidth;
    this.tileHeight = map.tileheight;

    const layer = map.layers.find(
      (l) => l.type === "tilelayer" && l.name === collisionLayerName
    );
    if (!layer?.data) {
      throw new Error(`Missing tilelayer "${collisionLayerName}"`);
    }

    this.grid = Array.from({ length: this.height }, (_, y) =>
      Array.from({ length: this.width }, (_, x) => layer.data![y * this.width + x] !== 0)
    );
  }

  public isTileBlocked(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= this.width || ty >= this.height) {
      return true;
    }
    return this.grid[ty][tx];
  }

  
}