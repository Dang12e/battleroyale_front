import { Room } from "@colyseus/sdk";
import * as Phaser from "phaser";
import { MyRoomState } from "../../schemas/MyRoomState";
import { PlayerState } from "../../schemas/PlayerState";
import { Player } from "../entities/Player";

const BOT_TINTS = [0xfde68a, 0x93c5fd, 0xf9a8d4, 0x86efac];

/**
 * Module riêng xử lý hiển thị & hiệu ứng cho Bot AI phía Frontend
 * (dùng atlas human để Bot chém kiếm & đập búa đầy đủ animation, gắn nhãn [BOT] và màu phân biệt).
 */
export class BotVisualController {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onWorldObjectCreated?: (obj: Phaser.GameObjects.GameObject) => void
  ) {}

  public isBotSession(sessionId: string): boolean {
    return sessionId.startsWith("bot_");
  }

  public resolveTextureKey(
    sessionId: string,
    isLocal: boolean,
    localTexture: string,
    remoteTexture: string
  ): string {
    if (isLocal) return localTexture;
    if (this.isBotSession(sessionId)) return "human";
    return remoteTexture;
  }

  public decorateEntity(player: Player, state: PlayerState, isLocal: boolean): void {
    if (isLocal) return;

    if (this.isBotSession(state.sessionId)) {
      const botIndex = Math.max(0, Number(state.sessionId.replace("bot_", "")) - 1);
      const tint = BOT_TINTS[botIndex % BOT_TINTS.length];
      player.setBaseTint(tint);
      player.setNameLabel(state.name || `Bot ${botIndex + 1}`, "#fde047");
    } else {
      player.setNameLabel(state.name || "Player", "#e2e8f0");
    }
  }

  public bindRoom(
    room: Room<MyRoomState>,
    getPlayerBySession: (sessionId: string) => Player | undefined
  ): void {
    room.onMessage(
      "player:heal",
      (payload: { sessionId: string; amount: number; hp: number; maxHp: number }) => {
        const target = getPlayerBySession(payload.sessionId);
        if (!target) return;
        target.setHealth(payload.hp, payload.maxHp);
        target.playHealFlash();

        if (payload.amount > 0) {
          this.spawnFloatingText(target.x, target.y - 18, `+${payload.amount} HP`, "#4ade80");
        }
      }
    );
  }

  private spawnFloatingText(x: number, y: number, label: string, color: string): void {
    const txt = this.scene.add
      .text(x, y, label, {
        fontFamily: "monospace",
        fontSize: "7px",
        color,
        stroke: "#000000",
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(25);

    this.onWorldObjectCreated?.(txt);

    this.scene.tweens.add({
      targets: txt,
      y: y - 12,
      alpha: 0,
      duration: 650,
      ease: "Quad.easeOut",
      onComplete: () => {
        txt.destroy();
      },
    });
  }
}
