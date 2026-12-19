import * as Phaser from "phaser";
import { AnimRegistry } from "../Animation/AnimRegistery";
import { CameraController } from "../camera/CameraController";
import { ClientPrediction } from "../ClientPrediction/ClientPrediction";
import { PlayerMovementPredictor } from "../ClientPrediction/PlayerMovementPredictor";
import { BotVisualController } from "../bots/BotVisualController";
import { HitboxRenderer } from "../combat/HitboxRenderer";
import { ColyseusClient } from "../colyseusCallback/ColyseusClient";
import { PlayerSyncController } from "../colyseusCallback/PlayerSyncController";
import { Player } from "../entities/Player";
import { GridData } from "../gamedata/GridData";
import { PlayerMap } from "../gamedata/PlayerMap";
import { InputHandler } from "../input/InputHandler";
import { DroppedItemsController } from "../items/DroppedItemsController";
import { InventoryController } from "../items/InventoryController";
import { ItemIconGenerator } from "../items/ItemIconGenerator";
import { PlayerStatsHUD } from "../ui/PlayerStatsHUD";
import { RestartButton } from "../ui/RestartButton";
import { TilemapHelper, TiledMapResult } from "../../helpers/TileMapHelper";
import type { Room } from "@colyseus/sdk";
import type { MyRoomState } from "../../schemas/MyRoomState";

const DEPTH = {
  ground: 0,
  dirt: 1,
  sand: 2,
  decor: 4,
  objects: 5,
  droppedItem: 7,
  player: 10,
  hitbox: 15,
  above: 20,
  collision: 30,
};

export class AtlasTestScene extends Phaser.Scene {
  private animRegistry!: AnimRegistry;
  private tilemapHelper!: TilemapHelper;
  private mapResult!: TiledMapResult;
  private gridData!: GridData;
  private cameraController!: CameraController;
  private colyseusClient!: ColyseusClient;
  private clientPredict?: ClientPrediction;
  private playerMap: PlayerMap = new PlayerMap();
  private playerSyncController!: PlayerSyncController;
  private droppedItemsController!: DroppedItemsController;
  private inventoryController!: InventoryController;
  private hitboxRenderer!: HitboxRenderer;
  private botVisualController!: BotVisualController;
  private inputHandler?: InputHandler;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private uiContainer!: Phaser.GameObjects.Container;
  private statsHUD!: PlayerStatsHUD;
  private restartButton!: RestartButton;
  private activeRoom: Room<MyRoomState> | null = null;
  public localPlayer: Player | null = null;

  constructor() {
    super("AtlasTestScene");
  }

  preload() {
    // Character atlases
    this.load.atlas("goblin", "assets/goblin/goblin.png", "assets/goblin/goblin.json");
    this.load.atlas("human", "assets/human/human.png", "assets/human/human.json");

    // Item icons có sẵn
    this.load.image("Armor", "assets/PNG/Armor/kevlar_24x24.png");
    this.load.image("Medkit", "assets/PNG/MedKit/medkit_24x24.png");

    // Tiled map 50x50 (16x16 px/tile)
    this.load.tilemapTiledJSON("land_map", "assets/Map/land_map.json");
    this.load.image("sunnyside_atlas", "assets/Map/sunnyside_atlas.png");
    this.load.image("sunnyside_extras", "assets/Map/sunnyside_extras.png");
  }

  create() {
    this.animRegistry = new AnimRegistry(this.game);
    this.animRegistry.load();
    ItemIconGenerator.ensureTextures(this);

    this.tilemapHelper = new TilemapHelper(this);
    this.mapResult = this.tilemapHelper.createTiledMap({
      mapKey: "land_map",
      tilesets: [
        { tilesetName: "sunnyside_atlas", imageKey: "sunnyside_atlas" },
        { tilesetName: "sunnyside_extras", imageKey: "sunnyside_extras" },
      ],
      layers: [
        { name: "Ground", depth: DEPTH.ground },
        { name: "Dirt", depth: DEPTH.dirt },
        { name: "Sand", depth: DEPTH.sand },
        { name: "Decor", depth: DEPTH.decor },
        { name: "Objects", depth: DEPTH.objects },
        { name: "Above", depth: DEPTH.above },
        { name: "Collision", depth: DEPTH.collision, visible: false, alpha: 0.5 },
      ],
      collisionLayerName: "Collision",
      scale: 1,
    });

    this.gridData = new GridData({
      width: this.mapResult.map.width,
      height: this.mapResult.map.height,
      cellSize: this.mapResult.tileWidth,
    });

    this.cameraController = new CameraController(this, {
      worldWidth: this.mapResult.worldWidth,
      worldHeight: this.mapResult.worldHeight,
      zoom: 4,
      minZoom: 2.5,
      maxZoom: 6,
      zoomStep: 0.5,
    });

    // Dedicated 1x UI camera + container (HUD, HotBar, DropList, RestartButton)
    this.uiContainer = this.add.container(0, 0).setDepth(100);
    this.statsHUD = new PlayerStatsHUD(this, this.uiContainer);
    this.restartButton = new RestartButton(this, this.uiContainer, () => {
      if (this.activeRoom) {
        this.activeRoom.send("restart_game");
      } else {
        this.scene.restart();
      }
    });

    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.cameras.main.ignore(this.uiContainer);
    this.uiCamera.ignore(Object.values(this.mapResult.layers));

    const ignoreOnUiCam = (obj: Phaser.GameObjects.GameObject) => {
      this.uiCamera.ignore(obj);
    };

    const onResize = (gameSize: Phaser.Structs.Size) => {
      this.uiCamera.setSize(gameSize.width, gameSize.height);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });

    // Khởi tạo các module rời: Hitbox, DroppedItems, Inventory/HotBar, PlayerSync
    this.hitboxRenderer = new HitboxRenderer(
      this,
      this.mapResult.tileWidth,
      DEPTH.hitbox,
      ignoreOnUiCam
    );

    this.botVisualController = new BotVisualController(this, ignoreOnUiCam);

    this.droppedItemsController = new DroppedItemsController(this, this.gridData, {
      coordScale: this.mapResult.tileWidth,
      depth: DEPTH.droppedItem,
      onWorldObjectCreated: ignoreOnUiCam,
      onItemsChanged: () => {
        this.inventoryController.updateNearby(this.localPlayer, true);
      },
    });

    this.inventoryController = new InventoryController(this, {
      uiParent: this.uiContainer,
      droppedItems: this.droppedItemsController,
      onNotice: (msg, color) => {
        this.statsHUD.showNotice(msg, color);
      },
    });

    this.playerSyncController = new PlayerSyncController(this, this.gridData, this.playerMap, {
      localTexture: "human",
      remoteTexture: "goblin",
      playerDepth: DEPTH.player,
      playerScale: 0.65,
      coordScale: this.mapResult.tileWidth,
      centerOnCell: false,
      hitboxRenderer: this.hitboxRenderer,
      botVisualController: this.botVisualController,
      onWorldObjectCreated: ignoreOnUiCam,
      onLocalPlayerSpawned: (player) => {
        this.localPlayer = player;
        this.cameraController.follow(player);
        this.inventoryController.updateNearby(player, true);
      },
      onLocalStatsChanged: (stats) => {
        this.statsHUD.setLives(stats.lives, 3);
        this.statsHUD.setActionState(stats.actionState);
        this.statsHUD.setCombatStats(
          stats.speed,
          stats.armor,
          stats.armorDurability,
          stats.armorMaxDurability,
          stats.hpRegen,
          stats.staminaRegen
        );
      },
      onServerNotice: (message, color, durationMs) => {
        this.statsHUD.showNotice(message, color, durationMs);
      },
    });

    this.colyseusClient = new ColyseusClient();
    void this.connectColyseus();
  }

  update(time: number, delta: number): void {
    if (this.inputHandler) {
      this.inputHandler.update(time, delta);
      this.playerSyncController.syncVisuals();
      this.inventoryController.updateNearby(this.localPlayer);
    }
  }

  private async connectColyseus(): Promise<void> {
    this.statsHUD.setStatus("Đang kết nối Colyseus (localhost:2567)...", "#facc15");
    try {
      const room = await this.colyseusClient.init();
      this.activeRoom = room;
      this.statsHUD.setStatus(`ONLINE • my_room (${room.sessionId})`, "#4ade80");

      const predictor = new PlayerMovementPredictor({
        minX: 0.5,
        minY: 0.5,
        maxX: this.mapResult.map.width - 0.5,
        maxY: this.mapResult.map.height - 0.5,
      });

      this.clientPredict = new ClientPrediction(room, (state, cmd, dt, authState) => {
        predictor.applyInput(state, cmd, dt, authState);
      });

      this.droppedItemsController.bindRoom(room);
      this.inventoryController.bindRoom(room);
      this.playerSyncController.bindRoom(room, this.clientPredict);

      this.inputHandler = new InputHandler(
        this,
        room,
        this.clientPredict.getRoomInput(),
        this.clientPredict.getPredict(),
        {
          getSelectedSlot: () => this.inventoryController.getSelectedSlot(),
          isPointerOverUI: (x, y) =>
            this.inventoryController.isPointerOverUI(x, y) ||
            this.restartButton.containsScreenPoint(x, y),
          precheckAttack: () => this.inventoryController.precheckAttack(),
          isServerAttackLocked: () => this.playerSyncController.isLocalAttacking(),
          onNotice: (msg, color) => this.statsHUD.showNotice(msg, color),
        }
      );
      this.inputHandler.init();

      room.onLeave(() => {
        this.activeRoom = null;
        this.inputHandler = undefined;
        this.statsHUD.setStatus("Mất kết nối server Colyseus", "#ef4444");
        this.statsHUD.showNotice("Đã ngắt kết nối khỏi phòng.", "#ef4444", 5000);
      });
    } catch (err) {
      console.error("[AtlasTestScene] Không kết nối được Colyseus backend:", err);
      this.statsHUD.setStatus("OFFLINE • Không kết nối được localhost:2567", "#ef4444");
      this.statsHUD.showNotice(
        "Hãy bật server backend (npm start) rồi tải lại trang!",
        "#ef4444",
        10000
      );
    }
  }
}
