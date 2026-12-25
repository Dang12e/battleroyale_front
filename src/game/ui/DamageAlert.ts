import { Callbacks, Room } from "@colyseus/sdk";
import { GameObjects, Scale, Scene, Scenes, Structs } from "phaser";
import type { MyRoomState } from "../../schemas/MyRoomState";
import {
  DefaultPlayerStats,
  StateCode,
  StatsEnum,
  type PlayerState,
} from "../../schemas/PlayerState";

export interface DamageAlertOptions {
  room: Room<MyRoomState>;
  parent?: GameObjects.Layer | GameObjects.Container;
}

export class DamageAlert {
  private readonly container: GameObjects.Container;
  private readonly border: GameObjects.Graphics;
  private readonly heart: GameObjects.Text;
  private readonly roomUnsubs: Array<() => void> = [];
  private readonly playerUnsubs: Array<() => void> = [];

  private currentHp = 100;
  private maxHp = 100;
  private isDead = false;
  private isLowHealth = false;
  private beatPhase = 0;
  private isDestroyed = false;

  constructor(private readonly scene: Scene, options: DamageAlertOptions) {
    this.container = scene.add.container(0, 0).setScrollFactor(0).setDepth(850);
    this.border = scene.add.graphics().setScrollFactor(0).setVisible(false);
    this.heart = scene.add.text(246, 25, "♥", {
      fontFamily: "monospace",
      fontSize: "14px",
      fontStyle: "bold",
      color: "#ff6b78",
      stroke: "#26060a",
      strokeThickness: 3,
    }).setOrigin(0.5).setScrollFactor(0).setVisible(false);
    this.container.add([this.border, this.heart]);
    if (options.parent) {
      options.parent.add(this.container);
    } else {
      scene.add.existing(this.container);
    }

    this.redrawBorder(scene.scale.width, scene.scale.height);
    scene.scale.on(Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);
    this.bindRoom(options.room);
  }

  public update(deltaMs: number): void {
    if (this.isDestroyed || !this.isLowHealth || this.isDead) {
      this.border.setVisible(false).setAlpha(0);
      this.heart.setVisible(false);
      return;
    }

    this.beatPhase = (this.beatPhase + Math.max(0, deltaMs) / 1000 * 1.8) % 1;
    const pulse = (Math.sin(this.beatPhase * Math.PI * 2) + 1) / 2;
    this.border.setVisible(true).setAlpha(0.25 + pulse * 0.55);
    this.heart.setVisible(true).setScale(0.9 + pulse * 0.3).setAlpha(0.65 + pulse * 0.35);
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    for (const unsubscribe of this.playerUnsubs) unsubscribe();
    for (const unsubscribe of this.roomUnsubs) unsubscribe();
    this.playerUnsubs.length = 0;
    this.roomUnsubs.length = 0;
    this.scene.scale.off(Scale.Events.RESIZE, this.handleResize, this);
    this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);
    this.container.destroy(true);
  }

  private bindRoom(room: Room<MyRoomState>): void {
    const callbacks = Callbacks.get(room);
    this.roomUnsubs.push(
      callbacks.onAdd("players", (player) => {
        if (player.sessionId === room.sessionId) this.trackPlayer(callbacks, player);
      }, false),
      callbacks.onRemove("players", (player) => {
        if (player.sessionId === room.sessionId) this.untrackPlayer();
      })
    );

    for (const player of room.state.players) {
      if (player.sessionId === room.sessionId) {
        this.trackPlayer(callbacks, player);
        break;
      }
    }
  }

  private trackPlayer(
    callbacks: ReturnType<typeof Callbacks.get<MyRoomState>>,
    player: PlayerState
  ): void {
    for (const unsubscribe of this.playerUnsubs) unsubscribe();
    this.playerUnsubs.length = 0;
    this.syncPlayer(player);

    this.playerUnsubs.push(
      callbacks.listen(player, "hp", () => this.syncPlayer(player), false),
      callbacks.listen(player, "modifiers", () => this.syncPlayer(player), false),
      callbacks.listen(player, "state", () => this.syncPlayer(player), false)
    );
  }

  private untrackPlayer(): void {
    for (const unsubscribe of this.playerUnsubs) unsubscribe();
    this.playerUnsubs.length = 0;
    this.isLowHealth = false;
  }

  private syncPlayer(player: PlayerState): void {
    this.currentHp = player.hp;
    this.maxHp = Math.max(
      1,
      DefaultPlayerStats.stats[StatsEnum.maxHp] + (player.modifiers?.[StatsEnum.maxHp] ?? 0)
    );
    this.isDead = player.state === StateCode.death || this.currentHp <= 0;
    this.isLowHealth = !this.isDead && this.currentHp / this.maxHp <= 0.3;
  }

  private readonly handleResize = (size: Structs.Size): void => {
    this.redrawBorder(size.width, size.height);
  };

  private redrawBorder(width: number, height: number): void {
    this.border
      .clear()
      .lineStyle(12, 0xd63a48, 0.8)
      .strokeRect(6, 6, Math.max(0, width - 12), Math.max(0, height - 12));
  }
}
