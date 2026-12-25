import { Scene, Scenes } from "phaser";
import { Client, Room } from "@colyseus/sdk";
import type { MyRoomState } from "../../schemas/MyRoomState";
import { RoomMenu } from "../ui/RoomMenu";

export interface GameSceneData {
  room: Room<MyRoomState>;
}

export interface LobbySceneData {
  animateEnter?: boolean;
}

export class LobbyScene extends Scene {
  private client!: Client;
  private roomMenu?: RoomMenu;
  private hasTransitioned = false;

  private readonly serverUrl = "ws://localhost:2567";
  private readonly roomName = "my_room";

  constructor() {
    super({ key: "LobbyScene" });
  }

  create(data?: LobbySceneData): void {
    this.client = new Client(this.serverUrl);
    this.hasTransitioned = false;

    this.roomMenu = new RoomMenu(this, {
      maxPlayers: 4,
      animateEnter: Boolean(data?.animateEnter),
      callbacks: {
        onJoin: async ({ playerName, roomId }) => {
          if (roomId) {
            return this.client.joinById<MyRoomState>(roomId, { name: playerName });
          }
          return this.client.joinOrCreate<MyRoomState>(this.roomName, { name: playerName });
        },
        onCreate: async ({ playerName }) => {
          return this.client.create<MyRoomState>(this.roomName, { name: playerName });
        },
        onBackHome: () => {
          if (this.textures.exists("background")) {
            this.scene.start("MainMenu");
          } else {
            this.roomMenu?.setHint("Đang ở trang chủ KMA BattleRoyale.");
          }
        },
        onEnterBattle: (activeRoom) => {
          this.transitionToGame(activeRoom);
        },
      },
    });

    // Khôi phục style canvas sau khi nền tối của RoomMenu đã che kín (tránh chớp 1 frame)
    const canvas = this.game.canvas;
    if (canvas) {
      canvas.style.transition = "";
      canvas.style.clipPath = "";
      canvas.style.transform = "";
      canvas.style.opacity = "";
      canvas.style.borderRadius = "";
      canvas.style.boxShadow = "";
      canvas.style.transformOrigin = "";
      canvas.style.willChange = "";
    }

    this.events.once(Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  private transitionToGame(activeRoom: Room<MyRoomState>): void {
    if (this.hasTransitioned) return;
    this.hasTransitioned = true;

    this.roomMenu?.destroy();
    this.roomMenu = undefined;
    this.scene.start("BattleRoyale", { room: activeRoom } satisfies GameSceneData);
  }

  private cleanup(): void {
    const activeRoom = this.roomMenu?.getRoom() ?? null;
    this.roomMenu?.destroy();
    this.roomMenu = undefined;

    if (!this.hasTransitioned && activeRoom) {
      void activeRoom.leave(true);
    }
  }
}
