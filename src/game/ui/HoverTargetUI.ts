import { GameObjects, Scene } from "phaser";
import { Player } from "../entities/Player";
import { GridData } from "../gamedata/GridData";
import { DataEventEmitter } from "../eventEmitter/EventEmiter";

export interface HoverTargetUIOptions {
  scene: Scene;
  gridData: GridData;
  localPlayer: Player;
  direction?: boolean;
  parent?: GameObjects.Layer;
}

export class HoverTargetUI extends GameObjects.Container {
  private readonly gridData: GridData;
  private readonly localPlayer: Player;
  private readonly highlight: GameObjects.Graphics;
  private direction: boolean;
  private targetKey?: string;

  private readonly handleDirectionChange = (direction: boolean): void => {
    this.direction = direction;
  };

  public constructor(options: HoverTargetUIOptions) {
    super(options.scene);
    this.gridData = options.gridData;
    this.localPlayer = options.localPlayer;
    this.direction = options.direction ?? false;
    this.highlight = this.scene.add.graphics();
    this.add(this.highlight);
    this.setDepth(15);

    if (options.parent) {
      options.parent.add(this);
    } else {
      options.scene.add.existing(this);
    }

    DataEventEmitter.emiiter.on("dir:change", this.handleDirectionChange);
  }

  public override update(): void {
    const playerGridPos = this.localPlayer.gridPos;
    const targetX = playerGridPos.x + (this.direction ? -1 : 1);
    const targetY = playerGridPos.y;

    if (
      targetX < 0 ||
      targetX >= this.gridData.width ||
      targetY < 0 ||
      targetY >= this.gridData.height
    ) {
      this.clearTarget();
      return;
    }

    const key = `${targetX},${targetY}`;
    if (key === this.targetKey) {
      return;
    }

    this.targetKey = key;
    const cell = this.gridData.getCell({ x: targetX, y: targetY });
    this.highlight
      .clear()
      .fillStyle(0xf4511e, 0.2)
      .fillRect(cell.x, cell.y, this.gridData.cellSize, this.gridData.cellSize)
      .lineStyle(2, 0xf4511e, 0.9)
      .strokeRect(cell.x + 1, cell.y + 1, this.gridData.cellSize - 2, this.gridData.cellSize - 2);
  }

  public override destroy(fromScene?: boolean): void {
    DataEventEmitter.emiiter.off("dir:change", this.handleDirectionChange);
    super.destroy(fromScene);
  }

  private clearTarget(): void {
    if (this.targetKey === undefined) {
      return;
    }
    this.targetKey = undefined;
    this.highlight.clear();
  }
}
