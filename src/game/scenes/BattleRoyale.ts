import { Predict, Room } from "@colyseus/sdk";
import { Scene, Scenes } from "phaser";
import { ClientPrediction } from "../ClientPrediction/ClientPrediction";
import { AnimRegistry } from "../Animation/AnimRegistery";
import { InputHandler } from "../input/InputHandler";
import { GridData } from "../gamedata/GridData";
import { ItemRenderer } from "../Render/Items/ItemRenderer";
import { PlayerRenderer } from "../Render/Player/PlayerRender";
import { ChestSpritePool } from "../SpritePools/ChestSpritePool";
import { MyRoomState } from "../../schemas/MyRoomState";
import { StatusBarsUI } from "../ui/statsbar/StatsUI";
import { DropListUI } from "../ui/droplist/DropList";
import { HotbarData } from "../gamedata/HotbarData";
import { HotbarUI } from "../ui/HotbarUI";
import { DragController } from "../ui/DragController";
import { ExplosionVfxPool } from "../Render/vfx/VFXRenderer";
import { StateMachine } from "../LocalSimulation/StateMachine";
import { IdleState } from "../LocalSimulation/IdleState";
import { GameLayers } from "../cameras-and-containers/GameLayers";
import { TileMapLoader } from "../Tilemap/TilemapLoader";
import { HoverTargetUI } from "../ui/HoverTargetUI";
import { CollisionGrid, TiledMapJson } from "../mapCollisionLoader/CollisionGrid";
import { SafeZoneView } from "../entities/SafeZoneView";
import { GameStateCode } from "../../schemas/MyRoomState";
import { LoadingOverlay } from "../ui/LoadingOverlay";



import { GameSceneData } from "./LobbyScene";
import { VignetteController } from "../ui/damagevignette/VignetteController";
import { DropListController } from "../ui/droplist/DropListController";
import { EliminationNotification } from "../ui/eliminationNotification/EliminationNotificationController";
import { ItemProgressBarController } from "../ui/itemprogressBar/ItemProgressBarController";
import { HealthAleartController } from "../ui/lowhealthAleart/HealAleartController";
import { ResultController } from "../ui/resultOverlay/ResultController";
import { StatsBarController } from "../ui/statsbar/StatsBarController";
import { ToastController } from "../ui/toastMessage/ToastMessageController";
import { ScreenVignette } from "../ui/damagevignette/ScreenVignette";
import { ItemProgressBar } from "../ui/itemprogressBar/ItemUseProgressBar";
import { LowHealthAlert } from "../ui/lowhealthAleart/LowHealthAleart";
import { ResultOverlay } from "../ui/resultOverlay/ResultOverlay";
import { GameStateListener } from "../gamestatelistener/GameStateListener";
import { KillAliveDisplay } from "../ui/KillAliveDisplay/KillAliveDisplay";
import { KillAliveController } from "../ui/KillAliveDisplay/KillAliveDisplayController";
import { SafeZonePointerController } from "../ui/safeZonePointer/SafeZonePoinerController";
import { DataEventEmitter } from "../eventEmitter/EventEmiter";


export class BattleRoyale extends Scene {
  private clientPredict!:ClientPrediction;
  private animRegister!:AnimRegistry;
  private predict!:Predict;
  private InputHandler!:InputHandler;
  private map!:GridData;
  private itemrenderer!:ItemRenderer;
  private playerRenderer!:PlayerRenderer;
  private room!:Room<MyRoomState>;
  private dragController!:DragController;
  private vfxRenderer!:ExplosionVfxPool;

  private stateMachine!:StateMachine;
  private hotBarData!:HotbarData;
  private gamelayers:GameLayers;
  private gridData!:GridData;
  private collisionGrid!:CollisionGrid;
  private tilemapLoader!:TileMapLoader;
  private hoverTargetUI?:HoverTargetUI;
  private safezoneView!:SafeZoneView;
  private loadingOverlay!: LoadingOverlay;
  private vignette!:VignetteController;
  private droplistUI!:DropListUI;
  private droplistController!:DropListController;
  private elimNotifyController!:EliminationNotification;
  private itemprogressController!:ItemProgressBarController;
  private lowhealthAleart!:HealthAleartController;
  private resultOverlayController:ResultController;
  private statsbar!:StatsBarController;
  private toast!:ToastController;
  private hotbarUI!:HotbarUI;
  private gameStateListener:GameStateListener;
  private killAliveController:KillAliveController;
  private safeZonePointerController!:SafeZonePointerController;
  
  constructor() {
    super("BattleRoyale");
  }

  create(data: GameSceneData) {
   
    
    DataEventEmitter.reset();
    this.gamelayers=new GameLayers(this,'UI',{zoom:3});
    if (!data?.room) {
      throw new Error("[BattleRoyale] A joined room must be passed from LobbyScene.");
    }
    const room = data.room;
    this.room = room;
    const animConfig: Phaser.Types.Animations.Animation = {
      key: 'explosion',
      frames: this.anims.generateFrameNumbers('vfx-explosion', { start: 0, end: 7 }),
      frameRate: 25,
      repeat: 0,
    };
    
    this.anims.create(animConfig);
    const cachedMap = this.cache.tilemap.get('map') as { data?: TiledMapJson } | undefined;
  const tilemapJson = cachedMap?.data;

  if (!tilemapJson) {
    throw new Error('Tilemap "map" chưa được load hoặc không có data');
  }

  this.collisionGrid = new CollisionGrid(tilemapJson, 'collision');
    this.elimNotifyController=new EliminationNotification(this,room);
    this.itemprogressController=new ItemProgressBarController(new ItemProgressBar({scene:this,layer:this.gamelayers.getWorldRoot()

    }),room)
    this.lowhealthAleart=new HealthAleartController(new LowHealthAlert(this,this.gamelayers.getUiRoot()),room,20);
    this.resultOverlayController=new ResultController(new ResultOverlay(document.body),room,this);
    this.statsbar=new StatsBarController(new StatusBarsUI({scene:this,parent:this.gamelayers.getUiRoot()}),room);
    this.toast=new ToastController(this,{room:room});
    this.gridData=new GridData({room:room,collision:this.collisionGrid.grid,height:50,width:50,cellSize:16});
    
    this.vignette=new VignetteController(new ScreenVignette(this,{layer:this.gamelayers.getUiRoot()}),room);
    
    this.loadingOverlay = new LoadingOverlay(this, this.gamelayers.getUiRoot());
    room.onDrop((code, reason) => {
      this.loadingOverlay.show("Disconnected", `Mất kết nối với server: ${code} - ${reason}`);
    });
    room.onReconnect(() => {
      this.loadingOverlay.hide();
      console.log("[BattleRoyale] Reconnected to the room.");
    });
    
    
    this.loadingOverlay.show("Preparing match...", "Binding room state...");
    
    
    this.handleGameState(room.state.gamestate);
    this.tilemapLoader=new TileMapLoader(this,this.gamelayers.getWorldRoot());
    this.tilemapLoader.init('map','terrain-img','sunny_side');
    
    this.hotBarData=new HotbarData(room);
    this.hotBarData.init();
   
    
const slotSize = 64;
const gap = 8;

this.hotbarUI = new HotbarUI({
  scene: this,
  iconEmptyKey: "none",
  bgKey: "slot",
  parent: this.gamelayers.getUiRoot(),
  slotSize,
  gap,
});
this.hotbarUI.init(); // nếu class của bạn có hàm init()
    
    const tilemapCacheEntry = this.cache.tilemap.get("map") as { data?: TiledMapJson } | undefined;
    const mapJson = tilemapCacheEntry?.data;
    if (!mapJson) {
      throw new Error('[BattleRoyale] Tilemap data "map" is missing from the tilemap cache.');
    }
    const collisionGrid = new CollisionGrid(mapJson, "collision");
    this.map=new GridData({
      room,
      width:mapJson.width,
      height:mapJson.height,
      cellSize:mapJson.tilewidth,
      collision:collisionGrid.grid
    })
    const spritepool=new ChestSpritePool(
      this,
      'chest',
      10,
      undefined,
      this.gamelayers.getWorldRoot()
    )
    this.itemrenderer=new ItemRenderer(this.map,spritepool);
    this.animRegister=new AnimRegistry(this.game);
    this.animRegister.load();
    this.safezoneView=new SafeZoneView(room,this,this.map.width*this.map.cellSize,this.map.height*this.map.cellSize,this.gamelayers.getWorldRoot(),
    this.gamelayers.getUiRoot(),1000
      
    );
    
    this.dragController=new DragController(this,room,this.gamelayers.getUiRoot());
    this.dragController.init();
    
    this.stateMachine=new StateMachine(
      IdleState.getInstance(),
      IdleState.getInstance(),
      this.hotBarData,
      this.map
    );
    this.clientPredict=new ClientPrediction(room,(state,cmd,dt)=>{
      this.stateMachine.update(state,cmd,dt);
    })
    this.predict=this.clientPredict.getPredict();
    this.playerRenderer=new PlayerRenderer(
      room,
      this,
      this.predict,
      this.clientPredict,
      this.map,
      this.gamelayers
    );
    this.hoverTargetUI=new HoverTargetUI({
      scene:this,
      room,
      gridData:this.map,
      parent:this.gamelayers.getWorldRoot()
    });
    this.vfxRenderer=new ExplosionVfxPool(
      'explosion',
      'vfx-explosion',
      16,
      this,
      room,
      16,
      this.map.cellSize * 5 * Math.SQRT2,
      this.gamelayers.getWorldRoot()
    );
    

    
    this.InputHandler=new InputHandler(this,room,this.clientPredict.getRoomInput(),this.predict);
    this.InputHandler.init();
this.droplistUI = new DropListUI({
  scene: this,
  parent: this.gamelayers.getUiRoot(),
  bgKey: "none",
  iconEmptyKey: "",
});
this.droplistUI.init();
this.droplistController = new DropListController(this.droplistUI, this.gridData, this.hotBarData, room, this);
    this.gameStateListener=new GameStateListener(room,this.loadingOverlay);
    const display = new KillAliveDisplay(this, {
            width: 240,
            height: 92,
            padding: 16,
            anchor: 'bottom-right',
            layer: this.gamelayers.getUiRoot(),
        });

        this.killAliveController = new KillAliveController(display, this.room);

    this.safeZonePointerController =
    new SafeZonePointerController({
        scene: this,
        layer: this.gamelayers.getWorldRoot(),
        room: this.room,
        orbitRadius: 45,
        minTargetDistance: 200,
        size: 12,
        color: 0xffcc33
    });
    
   
    room.send("ready");
    if (room.state.gamestate === GameStateCode.WAITING_CLIENT) {
      this.loadingOverlay.show("Waiting for players...", "All clients are preparing the match.");
    }
    this.events.once(Scenes.Events.SHUTDOWN,()=>
    {
      this.room.leave();
      this.itemrenderer.destroy();
      this.gridData.destroy();
      spritepool.destroy();
    })
    
  }

  private handleGameState(gameState: number): void {
    if (gameState === GameStateCode.DATA_LOADING) {
      this.loadingOverlay.show("Building world...", "Creating characters and items.");
    } else if (gameState === GameStateCode.COUNT_DOWN) {
      this.loadingOverlay.show("Match starting...", "Đếm ngược 5s trước khi chiến đấu...");
    } else if (gameState === GameStateCode.PLAYING) {
      this.loadingOverlay.hide();
    }

  }

  

  
  
  
  update(_time: number, delta: number): void {

     
    
    this.playerRenderer.update();
    this.vfxRenderer?.update(_time);
    this.InputHandler.update(_time,delta);
    this.hoverTargetUI?.update();
    this.vfxRenderer?.update(_time);
    this.safezoneView.update(_time);
    this.droplistController.update();
    this.lowhealthAleart.update(delta);
    this.itemprogressController.update(delta,this.playerRenderer.getLocalPlayer());
    this.gameStateListener.update();
    this.killAliveController.update();
    this.safeZonePointerController.update();






















    
  }
  

  
}