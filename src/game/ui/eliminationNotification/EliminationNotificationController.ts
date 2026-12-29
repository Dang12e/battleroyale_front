
import type { Room } from "@colyseus/sdk";
import type { GameObjects, Scene } from "phaser";
import { EliminationNotificationText } from "./EliminationNotificationText";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { LOCAL_PRESET, OTHER_PRESET } from "./NotificationPreset";





interface EliminatePayload {
  player?: string;
  victim?: string;
  by?: string;
  playerid?: string;
  victimid?: string;
}

interface EliminationNotificationOptions {
  parent?: GameObjects.Layer | GameObjects.Container;
  depth?: number;
  durationMs?: number;

  onPlayerEliminated?: (info: {
    victimName: string;
    killerName?: string;
    isLocal: boolean;
  }) => void;
}

export class EliminationNotification {
  private readonly notification: EliminationNotificationText;

  private readonly durationMs: number;

  private readonly onPlayerEliminated?: EliminationNotificationOptions["onPlayerEliminated"];

  private room: Room<MyRoomState> | null = null;
  private unsubscribe?: () => void;

  private isDestroyed = false;

  constructor(
    private readonly scene: Scene,
    room: Room<MyRoomState>,
    options: EliminationNotificationOptions = {}
  ) {
    this.durationMs = options.durationMs ?? 5000;
    this.onPlayerEliminated = options.onPlayerEliminated;

    // Tạo bảng đúng một lần.
    this.notification = new EliminationNotificationText(
      scene,
      options.parent,
      options.depth
    );

    this.setRoom(room);

    scene.events.once("shutdown", this.destroy, this);
  }

  public setRoom(room: Room<MyRoomState> | null): void {
    if (this.isDestroyed || this.room === room) return;

    this.unsubscribe?.();
    this.unsubscribe = undefined;

    this.room = room;

    if (!room) return;

    this.unsubscribe = room.onMessage<EliminatePayload>(
      "eliminate",
      (payload) => {
        if (this.isDestroyed || this.room !== room || !payload) return;
        
        const victimName = payload.victim?.trim() || "Player";

        // Tìm người bị loại để xác định có phải local player không.
        const victimId=payload.victimid?.trim()||'';

        

        const isLocal = victimId === room.sessionId;

        const killerName =
          payload.by === "the zone"
            ? "Vòng bo"
            : payload.player?.trim() || payload.by?.trim() || undefined;
        console.log(`EliminationNotification: victim=${victimName}, killer=${killerName}, isLocal=${isLocal}`);
        const title = isLocal
          ? killerName
            ? `Bạn đã bị loại bởi "${killerName}"`
            : "Bạn đã bị loại!"
          : killerName
            ? `${victimName} bị loại bởi "${killerName}"`
            : `${victimName} đã bị loại`;

        const subtitle = isLocal
          ? "Bạn đã bị loại khỏi trận đấu"
          : "Trận đấu đang tiếp diễn";

        this.onPlayerEliminated?.({
          victimName,
          killerName,
          isLocal,
        });

        this.notification.show(
          title,
          subtitle,
          isLocal ? LOCAL_PRESET : OTHER_PRESET,
          this.durationMs
        );
      }
    );
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.unsubscribe?.();
    this.unsubscribe = undefined;
    this.room = null;

    this.scene.events.off("shutdown", this.destroy, this);

    this.notification.destroy();
  }
}
