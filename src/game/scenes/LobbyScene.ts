import { GameObjects, Scene, Scenes } from "phaser";
import { Client, Room } from "@colyseus/sdk";
import { GameStateCode, MyRoomState } from "../../schemas/MyRoomState";



export interface GameSceneData {
  room: Room<MyRoomState>;
}

export class LobbyScene extends Scene {
  private client!: Client;
  private room: Room<MyRoomState> | null = null;

  private isSearching = false;
  private hasTransitioned = false;
  private roomStateChangeHandler?: (state: MyRoomState) => void;
  private roomLeaveHandler?: (code: number) => void;
  private roomErrorHandler?: (code: number, message?: string) => void;

  private quickMatchBtn!: GameObjects.Text;
  private statusText!: GameObjects.Text;
  private playerCountText!: GameObjects.Text;

  private readonly serverUrl = "ws://localhost:2567";
  private readonly roomName = "my_room";

  constructor() {
    super({ key: "LobbyScene" });
  }

  create(): void {
    this.client = new Client(this.serverUrl);
    this.isSearching = false;
    this.hasTransitioned = false;
    this.room = null;

    const { width, height } = this.scale;

    this.add
      .text(width / 2, height * 0.25, "LOBBY", {
        fontSize: "40px",
        color: "#ffffff",
        fontStyle: "bold",
      })
      .setOrigin(0.5);

    this.quickMatchBtn = this.add
      .text(width / 2, height * 0.45, "Quick Match", {
        fontSize: "28px",
        color: "#ffffff",
        backgroundColor: "#2563eb",
        padding: { x: 28, y: 14 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    this.statusText = this.add
      .text(width / 2, height * 0.6, "", {
        fontSize: "22px",
        color: "#facc15",
      })
      .setOrigin(0.5);

    this.playerCountText = this.add
      .text(width / 2, height * 0.68, "", {
        fontSize: "20px",
        color: "#e2e8f0",
      })
      .setOrigin(0.5);

    this.quickMatchBtn.on("pointerdown", () => {
      void this.startQuickMatch();
    });

    this.events.once(Scenes.Events.SHUTDOWN, this.cleanup, this);
  }
  
  private async startQuickMatch(): Promise<void> {
    if (this.isSearching || this.hasTransitioned) return;

    this.isSearching = true;
    this.setButtonEnabled(false);
    this.statusText.setText("Đang tìm trận...");
    this.playerCountText.setText("Người chơi: 0");

    try {
      const room = await this.client.joinOrCreate<MyRoomState>(this.roomName);
      this.room = room;

      this.bindRoomEvents(room);
      this.syncState(room.state);
    } catch (err) {
      console.error("QuickMatch error:", err);
      this.isSearching = false;
      this.setButtonEnabled(true);
      this.statusText.setText("Tìm trận thất bại, thử lại.");
    }
  }

  private bindRoomEvents(room: Room<MyRoomState>): void {
    this.roomStateChangeHandler = (state) => {
      this.syncState(state);
    };
    room.onStateChange(this.roomStateChangeHandler);

    this.roomLeaveHandler = (code) => {
      if (this.hasTransitioned) return;
      console.warn("Left lobby room with code:", code);
      this.isSearching = false;
      this.room = null;
      this.setButtonEnabled(true);
      this.statusText.setText("Đã rời phòng chờ.");
      this.playerCountText.setText("");
    };
    room.onLeave(this.roomLeaveHandler);

    this.roomErrorHandler = (code, message) => {
      console.error("Room error:", code, message);
      this.statusText.setText(`Lỗi phòng (${code}).`);
    };
    room.onError(this.roomErrorHandler);
  }

  private syncState(state: MyRoomState | undefined): void {
    if (!state || this.hasTransitioned) return;

    const playerNumber = state.playernumber ?? 0;
    if (this.isSearching) {
      this.statusText.setText("Đang tìm trận...");
      this.playerCountText.setText(`Người chơi: ${playerNumber}`);
    }

    if (state.gamestate === GameStateCode.WAITING_CLIENT) {
      this.transitionToGame();
    }
  }

  private transitionToGame(): void {
    if (this.hasTransitioned || !this.room) return;
    this.hasTransitioned = true;

    const activeRoom = this.room;
    this.unbindRoomEvents(activeRoom);
    this.scene.start("BattleRoyale", { room: activeRoom } satisfies GameSceneData);
  }

  private setButtonEnabled(enabled: boolean): void {
    if (enabled) {
      this.quickMatchBtn.setInteractive({ useHandCursor: true });
      this.quickMatchBtn.setAlpha(1);
    } else {
      this.quickMatchBtn.disableInteractive();
      this.quickMatchBtn.setAlpha(0.6);
    }
  }

  private cleanup(): void {
    this.quickMatchBtn?.removeAllListeners();
    if (this.room) {
      this.unbindRoomEvents(this.room);
    }
    if (!this.hasTransitioned && this.room) {
      void this.room.leave();
      this.room = null;
    }
  }

  private unbindRoomEvents(room: Room<MyRoomState>): void {
    if (this.roomStateChangeHandler) {
      room.onStateChange.remove(this.roomStateChangeHandler);
      this.roomStateChangeHandler = undefined;
    }
    if (this.roomLeaveHandler) {
      room.onLeave.remove(this.roomLeaveHandler);
      this.roomLeaveHandler = undefined;
    }
    if (this.roomErrorHandler) {
      room.onError.remove(this.roomErrorHandler);
      this.roomErrorHandler = undefined;
    }
  }
}