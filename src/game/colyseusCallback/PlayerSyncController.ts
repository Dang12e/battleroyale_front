import { Callbacks, Predict, Room } from "@colyseus/sdk";
import type { Scene } from "phaser";
import { MyRoomState } from "../../schemas/MyRoomState";
import {
  DefaultPlayerStats,
  PlayerState,
  StatsEnum,
} from "../../schemas/PlayerState";
import { ClientPrediction } from "../ClientPrediction/ClientPrediction";
import { BotVisualController } from "../bots/BotVisualController";
import { HitboxRenderer, SyncedAttackHitbox } from "../combat/HitboxRenderer";
import { Player } from "../entities/Player";
import { ui } from "../eventEmitter/EventEmiter";
import { GridData } from "../gamedata/GridData";
import { PlayerMap } from "../gamedata/PlayerMap";

export interface LocalPlayerStatsSnapshot {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  lives: number;
  speed: number;
  armor: number;
  armorDurability: number;
  armorMaxDurability: number;
  hpRegen: number;
  staminaRegen: number;
  actionState: string;
}

export interface PlayerSyncControllerConfig {
  localTexture?: string;
  remoteTexture?: string;
  playerDepth?: number;
  playerScale?: number;
  coordScale?: number;
  centerOnCell?: boolean;
  hitboxRenderer?: HitboxRenderer;
  botVisualController?: BotVisualController;
  onLocalPlayerSpawned?: (player: Player, state: PlayerState) => void;
  onLocalStatsChanged?: (stats: LocalPlayerStatsSnapshot) => void;
  onServerNotice?: (message: string, color?: string, durationMs?: number) => void;
  onWorldObjectCreated?: (obj: Phaser.GameObjects.GameObject) => void;
}

export class PlayerSyncController {
  private readonly localTexture: string;
  private readonly remoteTexture: string;
  private readonly playerDepth: number;
  private readonly playerScale: number;
  private readonly coordScale: number;
  private readonly centerOnCell: boolean;
  private readonly hitboxRenderer?: HitboxRenderer;
  private readonly botVisualController?: BotVisualController;
  private readonly onLocalPlayerSpawned?: (player: Player, state: PlayerState) => void;
  private readonly onLocalStatsChanged?: (stats: LocalPlayerStatsSnapshot) => void;
  private readonly onServerNotice?: (message: string, color?: string, durationMs?: number) => void;
  private readonly onWorldObjectCreated?: (obj: Phaser.GameObjects.GameObject) => void;

  private readonly playersBySession = new Map<string, Player>();
  private readonly statesBySession = new Map<string, PlayerState>();
  private predict: Predict | null = null;
  private localSessionId: string | null = null;
  private lastModifierSig = "";

  constructor(
    private readonly scene: Scene,
    private readonly gridData: GridData,
    private readonly playerMap: PlayerMap,
    config: PlayerSyncControllerConfig = {}
  ) {
    this.localTexture = config.localTexture ?? "human";
    this.remoteTexture = config.remoteTexture ?? "goblin";
    this.playerDepth = config.playerDepth ?? 10;
    this.playerScale = config.playerScale ?? 0.65;
    this.coordScale = config.coordScale ?? 16;
    this.centerOnCell = config.centerOnCell ?? false;
    this.hitboxRenderer = config.hitboxRenderer;
    this.botVisualController = config.botVisualController;
    this.onLocalPlayerSpawned = config.onLocalPlayerSpawned;
    this.onLocalStatsChanged = config.onLocalStatsChanged;
    this.onServerNotice = config.onServerNotice;
    this.onWorldObjectCreated = config.onWorldObjectCreated;
  }

  public bindRoom(room: Room<MyRoomState>, clientPredict: ClientPrediction): void {
    this.predict = clientPredict.getPredict();
    this.localSessionId = room.sessionId;
    const callbacks = Callbacks.get(room);

    callbacks.onAdd("players", (playerState, index) => {
      const sessionId = playerState.sessionId;
      const isLocal = sessionId === room.sessionId;
      const textureKey = this.botVisualController
        ? this.botVisualController.resolveTextureKey(
            sessionId,
            isLocal,
            this.localTexture,
            this.remoteTexture
          )
        : isLocal
          ? this.localTexture
          : this.remoteTexture;
      const worldPos = this.toWorldPos(playerState.x, playerState.y);
      const maxHp = this.getMaxHp(playerState);
      const maxStamina = this.getMaxStamina(playerState);

      const player = new Player(
        this.scene,
        worldPos.x,
        worldPos.y,
        maxHp,
        textureKey,
        this.playerDepth,
        this.playerScale,
        maxStamina
      );
      player.setHealth(playerState.hp, maxHp);
      player.setStamina(playerState.stamina, maxStamina);
      this.botVisualController?.decorateEntity(player, playerState, isLocal);

      this.playersBySession.set(sessionId, player);
      this.statesBySession.set(sessionId, playerState);
      this.playerMap.player.set(index, player);
      this.updateGridPos(player, worldPos.x, worldPos.y);
      this.onWorldObjectCreated?.(player);

      if (isLocal) {
        clientPredict.init(playerState);
        this.onLocalPlayerSpawned?.(player, playerState);
        this.emitLocalStats(playerState);
      }

      callbacks.listen(playerState, "hp", (newHp) => {
        player.setHealth(newHp, this.getMaxHp(playerState));
        if (isLocal) {
          this.emitLocalStats(playerState);
        }
      });

      callbacks.listen(playerState, "stamina", (newStamina) => {
        player.setStamina(newStamina, this.getMaxStamina(playerState));
        if (isLocal) {
          this.emitLocalStats(playerState);
        }
      });

      callbacks.listen(playerState, "actionState", () => {
        if (isLocal) {
          this.emitLocalStats(playerState);
        }
      });

      callbacks.listen(playerState, "lives", () => {
        if (isLocal) {
          this.emitLocalStats(playerState);
        }
      });

      callbacks.listen(playerState, "moveSpeed", () => {
        if (isLocal) {
          this.emitLocalStats(playerState);
        }
      });

      callbacks.listen(playerState, "armorDurability", () => {
        if (isLocal) {
          this.emitLocalStats(playerState);
        }
      });

      callbacks.listen(playerState, "armorMaxDurability", () => {
        if (isLocal) {
          this.emitLocalStats(playerState);
        }
      });

      callbacks.listen(playerState, "hpRegen", () => {
        if (isLocal) {
          this.emitLocalStats(playerState);
        }
      });

      callbacks.listen(playerState, "staminaRegen", () => {
        if (isLocal) {
          this.emitLocalStats(playerState);
        }
      });
    });

    callbacks.onRemove("players", (removedState, index) => {
      const sessionId = removedState.sessionId;
      const existing =
        this.playersBySession.get(sessionId) ?? this.playerMap.player.get(index);
      if (existing) {
        existing.destroy();
      }
      this.playersBySession.delete(sessionId);
      this.statesBySession.delete(sessionId);
      this.playerMap.player.delete(index);
    });

    this.bindRoomMessages(room);
    this.botVisualController?.bindRoom(room, (sid) => this.playersBySession.get(sid));
  }

  private bindRoomMessages(room: Room<MyRoomState>): void {
    room.onMessage("welcome", (payload: { message?: string }) => {
      if (payload?.message) {
        this.onServerNotice?.(payload.message, "#4ade80");
      }
    });

    room.onMessage(
      "player:attack",
      (payload: {
        sessionId: string;
        weaponType?: string;
        x: number;
        y: number;
        dirX?: number;
        dirY?: number;
        hitbox?: SyncedAttackHitbox;
      }) => {
        const attacker = this.playersBySession.get(payload.sessionId);
        attacker?.playAttackAnim(payload.dirX, payload.weaponType);

        if (payload.hitbox && this.hitboxRenderer) {
          this.hitboxRenderer.showHitbox(payload.hitbox, payload.weaponType ?? "Unarmed");
        }
      }
    );

    room.onMessage(
      "player:damaged",
      (payload: {
        sessionId: string;
        attackerSessionId?: string;
        damage: number;
        hp: number;
        maxHp: number;
      }) => {
        const victim = this.playersBySession.get(payload.sessionId);
        if (victim) {
          victim.setHealth(payload.hp, payload.maxHp);
          victim.playHurtFlash();
        }
        if (payload.sessionId === this.localSessionId) {
          this.onServerNotice?.(`Bị tấn công -${payload.damage} HP`, "#f87171");
        } else if (payload.attackerSessionId === this.localSessionId) {
          this.onServerNotice?.(`Gây ${payload.damage} sát thương!`, "#fbbf24");
        }
      }
    );

    room.onMessage("player:died", (payload: { sessionId: string }) => {
      const victim = this.playersBySession.get(payload.sessionId);
      victim?.playDeathOnce();
      if (payload.sessionId === this.localSessionId) {
        this.onServerNotice?.(
          "Bạn đã bị hạ gục! Nhấn R để hồi sinh",
          "#ef4444",
          4000
        );
      }
    });

    room.onMessage("player:respawned", (payload: { sessionId: string }) => {
      const player = this.playersBySession.get(payload.sessionId);
      if (player) {
        player.resetFromDeath();
      }
      if (payload.sessionId === this.localSessionId) {
        this.onServerNotice?.("Đã hồi sinh!", "#4ade80");
      }
    });

    room.onMessage("game:restarted", (payload: { message?: string }) => {
      this.playersBySession.forEach((player, sessionId) => {
        player.resetFromDeath();
        const state = this.statesBySession.get(sessionId);
        if (state) {
          player.setHealth(state.hp, this.getMaxHp(state));
          player.setStamina(state.stamina, this.getMaxStamina(state));
          if (sessionId === this.localSessionId) {
            this.emitLocalStats(state);
          }
        }
      });
      this.onServerNotice?.(payload?.message ?? "Đã khởi động lại trận đấu!", "#38bdf8", 3000);
    });

    room.onMessage("armor:broken", (payload?: { message?: string }) => {
      this.onServerNotice?.(payload?.message ?? "Giáp đã vỡ!", "#f87171", 2500);
    });

    room.onMessage("error", (payload: { message?: string }) => {
      if (payload?.message) {
        this.onServerNotice?.(`Server: ${payload.message}`, "#facc15");
      }
    });

    const handledServerEvents = [
      "state_entered:idle",
      "state_entered:move",
      "state_exited:move",
      "state_entered:run",
      "state_exited:run",
      "state_entered:dash",
      "state_exited:dash",
      "state_entered:attack",
      "state_exited:attack",
      "state_entered:useItem",
      "state_entered:death",
      "state_exited:death",
      "gun shot",
      "eliminated!",
    ];
    for (const eventName of handledServerEvents) {
      room.onMessage(eventName, () => {});
    }
  }

  public isLocalAttacking(): boolean {
    if (!this.localSessionId) return false;
    return this.statesBySession.get(this.localSessionId)?.actionState === "attack";
  }

  public syncVisuals(): void {
    this.statesBySession.forEach((state, sessionId) => {
      const player = this.playersBySession.get(sessionId);
      if (!player) return;

      const rawX = this.predict ? this.predict.value(state, "x") : state.x;
      const rawY = this.predict ? this.predict.value(state, "y") : state.y;
      const nextPos = this.toWorldPos(rawX, rawY);
      const dx = nextPos.x - player.x;
      const dy = nextPos.y - player.y;
      const isMoving = dx * dx + dy * dy > 0.0004;

      if (isMoving) {
        player.setFacingByDelta(dx);
        player.setPosition(nextPos.x, nextPos.y);
        this.updateGridPos(player, nextPos.x, nextPos.y);
      }

      const baseDefaultSpeed = DefaultPlayerStats.stats[StatsEnum.speed];
      const speedRatio = this.getSpeed(state) / Math.max(1, baseDefaultSpeed);
      player.applyActionState(state.actionState || "idle", isMoving, speedRatio);

      // Cập nhật thanh máu/stamina max nếu modifiers thay đổi (nhặt/thả Giày, Nhẫn, Vòng cổ, Giáp)
      const maxHp = this.getMaxHp(state);
      const maxStamina = this.getMaxStamina(state);
      if (player.healthBar.getMaxHealth() !== maxHp) {
        player.setHealth(state.hp, maxHp);
      }
      if (player.staminaBar.getMaxStamina() !== maxStamina) {
        player.setStamina(state.stamina, maxStamina);
      }

      if (sessionId === this.localSessionId) {
        const modSig = [
          state.modifiers?.[StatsEnum.armor] ?? 0,
          state.modifiers?.[StatsEnum.speed] ?? 0,
          state.modifiers?.[StatsEnum.maxHp] ?? 0,
          state.modifiers?.[StatsEnum.maxStamina] ?? 0,
        ].join(",");
        if (modSig !== this.lastModifierSig) {
          this.lastModifierSig = modSig;
          this.emitLocalStats(state);
        }
      }
    });
  }

  private emitLocalStats(playerState: PlayerState): void {
    const maxHp = this.getMaxHp(playerState);
    const maxStamina = this.getMaxStamina(playerState);
    const speed = this.getSpeed(playerState);
    const armor = this.getArmor(playerState);
    ui.emit("healthbar:change", playerState.hp, maxHp);
    ui.emit("staminabar:change", playerState.stamina, maxStamina);
    this.onLocalStatsChanged?.({
      hp: playerState.hp,
      maxHp,
      stamina: playerState.stamina,
      maxStamina,
      lives: playerState.lives ?? 3,
      speed,
      armor,
      armorDurability: playerState.armorDurability ?? 0,
      armorMaxDurability: playerState.armorMaxDurability ?? 0,
      hpRegen: playerState.hpRegen ?? 0,
      staminaRegen: playerState.staminaRegen ?? 0,
      actionState: playerState.actionState || "idle",
    });
  }

  private getMaxHp(playerState: PlayerState): number {
    return (
      DefaultPlayerStats.stats[StatsEnum.maxHp] +
      (playerState.modifiers?.[StatsEnum.maxHp] ?? 0)
    );
  }

  private getMaxStamina(playerState: PlayerState): number {
    return (
      DefaultPlayerStats.stats[StatsEnum.maxStamina] +
      (playerState.modifiers?.[StatsEnum.maxStamina] ?? 0)
    );
  }

  private getSpeed(playerState: PlayerState): number {
    if (typeof playerState.moveSpeed === "number" && playerState.moveSpeed > 0) {
      return playerState.moveSpeed;
    }
    return (
      DefaultPlayerStats.stats[StatsEnum.speed] +
      (playerState.modifiers?.[StatsEnum.speed] ?? 0)
    );
  }

  private getArmor(playerState: PlayerState): number {
    return Math.min(
      0.85,
      Math.max(
        0,
        DefaultPlayerStats.stats[StatsEnum.armor] +
          (playerState.modifiers?.[StatsEnum.armor] ?? 0)
      )
    );
  }

  private toWorldPos(rawX: number, rawY: number): { x: number; y: number } {
    const offset = this.centerOnCell ? this.coordScale / 2 : 0;
    return {
      x: rawX * this.coordScale + offset,
      y: rawY * this.coordScale + offset,
    };
  }

  private updateGridPos(player: Player, worldX: number, worldY: number): void {
    const col = Math.floor((worldX - this.gridData.offsetX) / this.gridData.cellSize);
    const row = Math.floor((worldY - this.gridData.offsetY) / this.gridData.cellSize);
    player.gridPos.x = col;
    player.gridPos.y = row;
    player.gridPositionInitialized = true;
  }
}
