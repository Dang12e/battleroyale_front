import { Scene, Input, Cameras, GameObjects, Scale, Scenes } from "phaser";
import { CameraController } from "../objects/CameraController";
import { GridData } from "../objects/GridData";
import { GridHoverRenderer } from "../objects/GridHoverRenderer";
import { Client, Room, Callbacks } from "@colyseus/sdk";
import { Player } from "../objects/Presentation/Player";
import { ChestSpritePool } from "../objects/ObjPools/ChestSpritePool";
import { DefaultPlayerStats } from "../../schemas/PlayerState";
import { MyRoomState } from "../../schemas/MyRoomState";
import { ItemState } from "../../schemas/ItemState";
import { RangeOverlay } from "../objects/RangeOverlay";
import { InputHandlerManager } from "../objects/InputHandler/InputHandlerManager";
import { MoveInput } from "../objects/InputHandler/MoveInput";
import { DefaultInputHandler } from "../objects/InputHandler/DefaultInputHandler";
import { TilemapHelper } from "../../helpers/TileMapHelper";
import { DropListView } from "../objects/DropList";
import { LootInput } from "../objects/InputHandler/LootInput";
import { HotBar } from "../objects/HotBar";
import { ItemDragController } from "../objects/ItemDragController";

export class BattleRoyale extends Scene {
  worldContainer!: GameObjects.Container;
  uiContainer!: GameObjects.Container;
  mapContainer!: GameObjects.Container;
  chestContainer!: GameObjects.Container;
  playerContainer!: GameObjects.Container;
  overlayContainer!: GameObjects.Container;
  uiCamera!: Cameras.Scene2D.Camera;
  player!: Player;
  cameraController!: CameraController;
  gridData!: GridData;
  hoverRenderer!: GridHoverRenderer;
  rangeOverlay!: RangeOverlay;
  client!: Client;
  room!: Room<MyRoomState>;
  chestSpritePool!: ChestSpritePool;
  inputHandlerManager!: InputHandlerManager<BattleRoyale>;
  dropList!: DropListView;
  hotBar!: HotBar;
  itemDragController!: ItemDragController; // Bộ điều khiển kéo thả item

  constructor() {
    super("BattleRoyale");
  }

  preload() {
    this.load.spritesheet("player", "assets/PNG/Players/pchar-ally.png",
    {frameWidth: 20, frameHeight: 20});
    this.load.image("chest", "assets/PNG/Tiles/Tiles/tile_0216.png");
    this.load.spritesheet(
      "maptiles",
      "public/assets/PNG/Tiles/Tilemap/tilemap_packed.png",
      { frameWidth: 16, frameHeight: 16 }
    );
    this.load.image("AK36", "/assets/PNG/Weapons/Tiles/tile_0005.png");
    this.load.image("Kelvet", "/assets/PNG/Armor/kevlar_24x24.png");
    this.load.image("Medkit","/assets/PNG/MedKit/medkit_24x24.png");
  }

  create() {
    this.initMap();
    this.initPlayerAnimation();
    this.initPlayer();
    this.initCameraAndContainers();

    this.initChestSpritePool();
    this.initColyseusCallback();
    this.initInputHandlerManager();
    this.initHotBar();
    this.initDropList();
    // Khởi tạo ItemDragController SAU khi đã có hotBar và dropList
    this.itemDragController = new ItemDragController(this);
    this.initInput();

    this.hoverRenderer = new GridHoverRenderer(
      this,
      this.gridData,
      this.overlayContainer
    );
    this.rangeOverlay = new RangeOverlay(
      this,
      this.gridData.cellSize,
      15,
      this.overlayContainer
    );
    this.refreshCameraIgnores();
  }

  private refreshCameraIgnores() {
    this.cameras.main.ignore(this.uiContainer);
    this.uiCamera.ignore(this.worldContainer);
  }

  private initCameraAndContainers() {
    this.worldContainer = this.add.container(0, 0).setName("worldContainer");
    this.mapContainer = this.add.container(0, 0).setName("mapContainer");
    this.chestContainer = this.add.container(0, 0).setName("chestContainer");
    this.playerContainer = this.add.container(0, 0).setName("playerContainer");
    this.overlayContainer = this.add.container(0, 0).setName("overlayContainer");
    this.worldContainer.add([
      this.mapContainer,
      this.chestContainer,
      this.playerContainer,
      this.overlayContainer,
    ]);
    this.uiContainer = this.add.container(0, 0).setName("uiContainer");

    const worldCamera = this.cameras.main;
    this.uiCamera = this.cameras.add(
      0,
      0,
      this.scale.width,
      this.scale.height,
      false,
      "uiCamera"
    );
    worldCamera.ignore(this.uiContainer);
    this.uiCamera.ignore(this.worldContainer);

    this.playerContainer.add(this.player);

    const cellSize = this.gridData.cellSize;
    const worldWidth = cellSize * this.gridData.width;
    const worldHeight = cellSize * this.gridData.height;
    this.cameraController = new CameraController(this, {
      minZoom: 0.5,
      maxZoom: 2.5,
      zoomStep: 0.1,
      edgeMargin: 20,
      panSpeed: 300,
      worldWidth,
      worldHeight,
    });
    this.cameraController.centerOn(this.player.x, this.player.y);

    const resizeUiCamera = (gameSize: Phaser.Structs.Size) => {
      this.uiCamera.setViewport(0, 0, gameSize.width, gameSize.height);
    };
    this.scale.on(Scale.Events.RESIZE, resizeUiCamera);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Scale.Events.RESIZE, resizeUiCamera);
    });
  }

  update(_time: number, delta: number): void {
    this.cameraController.update(delta);
    const mouseWorld = this.cameraController.getPointerWorldPosition();
    this.hoverRenderer.updateHover(mouseWorld.x, mouseWorld.y);
  }

  initInputHandlerManager() {
    this.inputHandlerManager = new InputHandlerManager();
    const defaultInput = new DefaultInputHandler(
      "default",
      this,
      this.inputHandlerManager
    );
    this.inputHandlerManager.init(defaultInput, defaultInput);
  }

  async initMap() {
    this.gridData = new GridData({
      offsetX: 0,
      offsetY: 0,
      width: 90,
      height: 90,
      cellSize: 24,
    });
    const tilemaphelper = new TilemapHelper(this);
    const data = await tilemaphelper.loadJsonGrid(
      "public/assets/json/ground.json"
    );
    const layer = tilemaphelper.createTileLayer(data, "maptiles", 16, 0, 1.5);
    if (layer) {
      this.mapContainer.add(layer);
      this.refreshCameraIgnores();
    }
  }

  initPlayer() {
    const cellSize = this.gridData.cellSize;
    this.player = new Player(
      this,
      0 * cellSize + cellSize / 2,
      0 * cellSize + cellSize / 2,
      100,
      "player"
    );
  }

  initPlayerAnimation(){ //animation của player nhé
  const animsConfig = [
    { key: "player_idle_down",  start: 0,  end: 0,  frameRate: 1 },
    { key: "player_idle_right", start: 5,  end: 5,  frameRate: 1 },
    { key: "player_idle_up",    start: 10, end: 10, frameRate: 1 },
    { key: "player_idle_left",  start: 15, end: 15, frameRate: 1 },

    { key: "player_move_down",  start: 0,  end: 3,  frameRate: 8 },
    { key: "player_move_right", start: 5,  end: 8,  frameRate: 8 },
    { key: "player_move_up",    start: 10, end: 13, frameRate: 8 },
    { key: "player_move_left",  start: 15, end: 18, frameRate: 8 },
  ];

  animsConfig.forEach(({ key, start, end, frameRate }) => {
    if (!this.anims.exists(key)) {
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers("player", { start, end }),
        frameRate,
        repeat: -1,
      });
    }
  });
}
  

  initInput() {
    const AKey = this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.A);
    AKey?.on("down", () => {
      this.cameraController.setZoom(1);
      this.cameraController.centerOn(this.player.x, this.player.y);
    });

    const qKey = this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.Q);
    qKey?.on("down", () => {
      this.cameraController.setZoom(1);
      this.cameraController.centerOn(this.player.x, this.player.y);
      this.inputHandlerManager.changeInputHandler(
        new MoveInput("move", this, this.inputHandlerManager)
      );
    });

    // Phím E: Bật/Tắt chế độ Loot (mở bảng đồ dưới chân + bật kéo thả)
    const eKey = this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.E);
    eKey?.on("down", () => {
      if (this.inputHandlerManager.getCurrentId() === "loot") {
        this.inputHandlerManager.exitcurrentHandler();
        return;
      }
      this.inputHandlerManager.changeInputHandler(
        new LootInput("loot", this, this.inputHandlerManager)
      );
    });

    const xKey = this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.X);
    xKey?.on("down", () => {
      this.inputHandlerManager.exitcurrentHandler();
    });
  }

  initChestSpritePool() {
    this.chestSpritePool = new ChestSpritePool(
      this,
      "chest",
      5,
      0,
      this.chestContainer
    );
    this.refreshCameraIgnores();
  }

  async initColyseusCallback() {
    try {
      this.client = new Client("ws://localhost:2567");
      this.room = await this.client.joinOrCreate<MyRoomState>("my_room");

      this.room.onMessage("welcome", (payload) => {
        console.log("Received welcome:", payload);
      });

      // Nhận thông báo cập nhật túi đồ từ server -> cập nhật đúng ô trên HotBar
      this.room.onMessage(
        "inventorychange",
        (payload: { index: number; item: ItemState }) => {
          const item =
            payload.item && payload.item.itemId !== "none" ? payload.item : null;
          this.hotBar.setSlot(payload.index, item);
        }
      );

      const callbacks = Callbacks.get(this.room);
      const cellSize = this.gridData.cellSize;

      callbacks.onAdd("players", (player, sessionID) => {
        if (sessionID === this.room.sessionId) {
          this.player.setPosition(
            player.x * cellSize + cellSize / 2,
            player.y * cellSize + cellSize / 2
          );
          this.player.gridPos.x = player.x;
          this.player.gridPos.y = player.y;
          this.gridData.getCell(player.x, player.y)?.setPlayer(this.player);
          this.player.healthBar.setHealth(player.hp);

          const onLocalPlayerMoved = () => {
            this.gridData
              .getCell(this.player.gridPos.x, this.player.gridPos.y)
              ?.removePlayer();
            this.gridData.getCell(player.x, player.y)?.setPlayer(this.player);
            this.player.walkTo(
              player.x * cellSize + cellSize / 2,
              player.y * cellSize + cellSize / 2
            );
            this.player.gridPos.x = player.x;
            this.player.gridPos.y = player.y;

            
            if (this.inputHandlerManager.getCurrentId() === "loot") {
              this.inputHandlerManager.exitcurrentHandler();
            }
          };

          callbacks.listen(player, "x", onLocalPlayerMoved);
          callbacks.listen(player, "y", onLocalPlayerMoved);
          callbacks.listen(player, "hp", () => {
            this.player.healthBar.setHealth(player.hp);
          });
          return;
        }

        const newplayer = new Player(
          this,
          player.x * cellSize + cellSize / 2,
          player.y * cellSize + cellSize / 2,
          DefaultPlayerStats.stats[3],
          "player"
        );
        this.playerContainer.add(newplayer);
        this.refreshCameraIgnores();
        newplayer.gridPos.x = player.x;
        newplayer.gridPos.y = player.y;
        this.gridData.getCell(player.x, player.y)?.setPlayer(newplayer);
        newplayer.healthBar.setHealth(player.hp);

        const onOtherPlayerMoved = () => {
          this.gridData
            .getCell(newplayer.gridPos.x, newplayer.gridPos.y)
            ?.removePlayer();
          this.gridData.getCell(player.x, player.y)?.setPlayer(newplayer);
          newplayer.gridPos.x = player.x;
          newplayer.gridPos.y = player.y;
          newplayer.walkTo(
            player.x * cellSize + cellSize / 2,
            player.y * cellSize + cellSize / 2
          );
        };

        callbacks.listen(player, "x", onOtherPlayerMoved);
        callbacks.listen(player, "y", onOtherPlayerMoved);
        callbacks.listen(player, "hp", () => {
          newplayer.healthBar.setHealth(player.hp);
        });
        callbacks.onRemove("players", (_removedPlayer, removedId) => {
          if (removedId === sessionID) {
            this.gridData
              .getCell(newplayer.gridPos.x, newplayer.gridPos.y)
              ?.removePlayer();
            newplayer.destroy();
          }
        });
      });

      
      callbacks.onAdd("droppedItems", (item, _key) => {
        const cell = this.gridData.getCell(item.x, item.y);
        if (cell) {
          cell.getChest(this.chestSpritePool);
          cell.pushItem(item);
          this.refreshDropListIfOpenAt(item.x, item.y);
        }
      });

      // Khi item bị xóa khỏi map (có player đã nhặt vào HotBar)
      callbacks.onRemove("droppedItems", (item, _key) => {
        const cell = this.gridData.getCell(item.x, item.y);
        if (cell) {
          cell.removeItemById(item.itemId);
          cell.releaseChestIfEmpty(this.chestSpritePool);
          this.refreshDropListIfOpenAt(item.x, item.y);
        }
      });
    } catch (e: any) {
      console.log("Lỗi kết nối colyseus", e);
    }
  }

  // Nếu bảng DropList đang mở đúng tại ô (gx, gy) thì vẽ lại danh sách mới nhất
  private refreshDropListIfOpenAt(gx: number, gy: number): void {
    if (!this.dropList.getIsOpen()) return;
    const current = this.dropList.getCurrentCell();
    if (current && current.gx === gx && current.gy === gy) {
      const cell = this.gridData.getCell(gx, gy);
      if (cell) {
        this.dropList.onEnter(gx, gy, cell.itemsList);
      }
    }
  }

  initDropList() {
    this.dropList = new DropListView(this, 30, this.uiContainer);
  }

  initHotBar() {
    this.hotBar = new HotBar(this, this.uiContainer);
  }
}