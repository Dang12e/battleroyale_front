import { Callbacks, Room } from "@colyseus/sdk";
import { GameObjects, Scene } from "phaser";
import { MyRoomState } from "../../schemas/MyRoomState";
import type { PlayerState } from "../../schemas/PlayerState";
import { GridData } from "../gamedata/GridData";

export interface HoverTargetUIOptions {
  scene: Scene;
  room: Room<MyRoomState>;
  gridData: GridData;
  parent?: GameObjects.Layer;
}

export class HoverTargetUI extends GameObjects.Container {
  private readonly gridData: GridData;
  private localPlayerState?: PlayerState;
  private readonly highlight: GameObjects.Graphics;
  private targetKey?: string;

  public constructor(options: HoverTargetUIOptions) {
    super(options.scene);
    this.gridData = options.gridData;
    this.highlight = this.scene.add.graphics();
    this.add(this.highlight);
    this.setDepth(15);

    if (options.parent) {
      options.parent.add(this);
    } else {
      options.scene.add.existing(this);
    }

    const callbacks = Callbacks.get(options.room);
    callbacks.onAdd("players", (playerState) => {
      if (playerState.sessionId === options.room.sessionId) {
        this.localPlayerState = playerState;
      }
    });
    callbacks.onRemove("players", (playerState) => {
      if (playerState.sessionId === options.room.sessionId) {
        this.localPlayerState = undefined;
        this.clearTarget();
      }
    });
  }

  public override update(): void {
    if (!this.localPlayerState) {
      return;
    }
    const playerGridPos = this.gridData.getGridPos(this.localPlayerState.x, this.localPlayerState.y);
    const targetX = playerGridPos.x + (this.localPlayerState.dir ? -1 : 1);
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
