import type { Room } from "@colyseus/sdk";
import { PlayerMap } from "../../gamedata/PlayerMap";

const animationByEvent = {
  "state_entered:idle": "idle",
  "state_entered:move": "move",
  "state_entered:run": "run",
  "state_entered:dash": "dash",
  "state_entered:useItem": "item_sword",
} as const;

export class MessageHandler {
  private readonly unsubscribe: Array<() => void>;

  constructor(room: Room, playerMap: PlayerMap) {
    this.unsubscribe = Object.entries(animationByEvent).map(([event, animation]) =>
      room.onMessage(event, (sessionId: string) => {
        const player = playerMap.player.get(sessionId);
        if (!player) {
          console.warn(`[MessageHandler] No player found for session "${sessionId}".`);
          return;
        }

        player.playAnim(animation);
      })
    );
  }

  dispose(): void {
    this.unsubscribe.forEach((removeListener) => removeListener());
  }
}
