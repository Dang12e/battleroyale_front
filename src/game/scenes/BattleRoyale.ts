import { Predict, Room } from "@colyseus/sdk";
import { Events, Scene } from "phaser";
import { ClientPrediction } from "../ClientPrediction/ClientPrediction";
import { AnimRegistry } from "../Animation/AnimRegistery";
import { PlayerMap } from "../gamedata/PlayerMap";
import { InputHandler } from "../input/InputHandler";
import { PlayerCallBacks } from "../colyseusCallback/schema-callbacks/PlayerstateCallback";
import { ItemStateCallback } from "../colyseusCallback/schema-callbacks/ItemStateCallback";
import { GridData } from "../gamedata/GridData";
import { ItemRenderer } from "../Render/Items/ItemRenderer";
import { PlayerRenderer } from "../Render/Player/PlayerRender";
import { ChestSpritePool } from "../SpritePools/ChestSpritePool";
import { MyRoomState } from "../../schemas/MyRoomState";
import { StatusBarsUI } from "../ui/StatsUI";
import { DropListUI } from "../ui/DropList";
import { HotbarData } from "../gamedata/HotbarData";
import { HotbarUI } from "../ui/HotbarUI";
import { DragController } from "../ui/DragController";
import { ExplosionVfxPool } from "../Render/vfx/VFXRenderer";
import { StateMachine } from "../LocalSimulation/StateMachine";
import { IdleState } from "../LocalSimulation/IdleState";
import { MoveState } from "../LocalSimulation/MoveState";
import { Run } from "../LocalSimulation/Run";
import { DashState } from "../LocalSimulation/DashState";
import { UseItemState } from "../LocalSimulation/UseItemState";
import { DeathState } from "../LocalSimulation/DeathState";
import { MessageHandler } from "../colyseusCallback/message-handlers/MessageHandler";
import { GameLayers } from "../cameras-and-containers/GameLayers";
import { TileMapLoader } from "../Tilemap/TilemapLoader";
import { HoverTargetUI } from "../ui/HoverTargetUI";
import { CollisionGrid, TiledMapJson } from "../mapCollisionLoader/CollisionGrid";
import { SafeZoneView } from "../entities/SafeZoneView";
import { SafeZoneBinder } from "../colyseusCallback/schema-callbacks/SafeZoneBind";
import { GameStateCode } from "../../schemas/MyRoomState";
import { LoadingOverlay } from "../ui/LoadingOverlay";
import { EliminationEffect } from "../ui/EliminationEffect";
import { MatchHudAlerts } from "../ui/MatchHudAlerts";
import { CombatScreenEffects } from "../ui/CombatScreenEffects";
import { WinnerBanner } from "../ui/WinnerBanner";
import { ItemUseProgressBar } from "../ui/ItemUseProgressBar";
import type { GameSceneData, LobbySceneData } from "./LobbyScene";
import { DataEventEmitter } from "../eventEmitter/EventEmiter";


export class BattleRoyale extends Scene {
  private clientPredict!:ClientPrediction;
  private animRegister!:AnimRegistry;
  private playerMap:PlayerMap=new PlayerMap();
  private predict!:Predict;
  private InputHandler!:InputHandler;
  private map!:GridData;
  private itemrenderer!:ItemRenderer;
  private playerRenderer!:PlayerRenderer;
  private room!:Room<MyRoomState>;
  private statsUI!:StatusBarsUI;
  private droplistUI!:DropListUI;
  private hotbarUI!:HotbarUI;
  private dragController!:DragController;
  private vfxRenderer!:ExplosionVfxPool;

  private stateMachine!:StateMachine;
  private hotBarData!:HotbarData;
  private gamelayers:GameLayers;

  private tilemapLoader!:TileMapLoader;
  private hoverTargetUI?:HoverTargetUI;
  private safezoneView!:SafeZoneView;
  private loadingOverlay!: LoadingOverlay;
  public eliminationEffect!: EliminationEffect;
  public matchHudAlerts!: MatchHudAlerts;
  public combatEffects!: CombatScreenEffects;
  public winnerBanner!: WinnerBanner;
  public itemUseBar!: ItemUseProgressBar;
  private isMatchEnded = false;
  private isReturningToLobby = false;
  private returnLobbyTimer?: number;
  private roomStateChangeHandler?: (state: MyRoomState) => void;
  
  constructor() {
    super("BattleRoyale");
  }

  create(data: GameSceneData) {
    DataEventEmitter.reset();
    this.isMatchEnded = false;
    this.isReturningToLobby = false;
    this.resetCanvasTransitionStyle();
    this.input.enabled = true;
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
    


    this.gamelayers=new GameLayers(this,'UI',{zoom:3});
    this.loadingOverlay = new LoadingOverlay(this, this.gamelayers.getUiRoot());
    this.eliminationEffect = new EliminationEffect(this, {
      room,
      parent: this.gamelayers.getUiRoot(),
    });
    this.matchHudAlerts = new MatchHudAlerts(this, {
      room,
      parent: this.gamelayers.getUiRoot(),
    });
    this.combatEffects = new CombatScreenEffects(this, {
      room,
      parent: this.gamelayers.getUiRoot(),
    });
    this.winnerBanner = new WinnerBanner(this, {
      room,
      onMatchEnded: () => this.stopCurrentMatchState(),
      onReturnLobby: () => this.returnToLobby(),
    });
    this.loadingOverlay.show("Preparing match...", "Binding room state...");
    this.roomStateChangeHandler = (state) => this.handleGameState(state.gamestate);
    room.onStateChange(this.roomStateChangeHandler);
    this.handleGameState(room.state.gamestate);
    this.tilemapLoader=new TileMapLoader(this,this.gamelayers.getWorldRoot());
    this.tilemapLoader.init('map','terrain-img','sunny_side');
    
    this.hotBarData=new HotbarData();
    this.hotBarData.init();
   
    const hotbarWidth=64*5+8*4;
    this.hotbarUI=new HotbarUI({
      scene:this,
      bgKey:'slot',
      iconEmptyKey:'none',
      parent:this.gamelayers.getUiRoot(),
      x:(this.scale.width-hotbarWidth)/2,
      y:this.scale.height-72
    });
    this.hotbarUI.init();
    this.statsUI=new StatusBarsUI({
      scene:this,
      parent:this.gamelayers.getUiRoot(),
      x:16,
      y:16
    });
    this.statsUI.init();
    const tilemapCacheEntry = this.cache.tilemap.get("map") as { data?: TiledMapJson } | undefined;
    const mapJson = tilemapCacheEntry?.data;
    if (!mapJson) {
      throw new Error('[BattleRoyale] Tilemap data "map" is missing from the tilemap cache.');
    }
    const collisionGrid = new CollisionGrid(mapJson, "collision");
    this.map=new GridData({
      width:mapJson.width,
      height:mapJson.height,
      cellSize:mapJson.tilewidth,
      collision:collisionGrid.grid
    })
    this.itemrenderer=new ItemRenderer(this.map,new ChestSpritePool(
      this,
      'chest',
      10,
      undefined,
      this.gamelayers.getWorldRoot()
    ));
    this.animRegister=new AnimRegistry(this.game);
    this.animRegister.load();
    this.safezoneView=new SafeZoneView(this,this.map.width*this.map.cellSize,this.map.height*this.map.cellSize,this.gamelayers.getWorldRoot(),
    this.gamelayers.getUiRoot(),1000
      
    );
    SafeZoneBinder.bind(room,this.safezoneView);
    this.dragController=new DragController(this,room,this.gamelayers.getUiRoot());
    this.dragController.init();
    
    this.clientPredict=new ClientPrediction(room,(state,cmd,dt)=>{
      this.stateMachine.update(state,cmd,dt);
    })
    
    ItemStateCallback.init(this.map,room);
    PlayerCallBacks.init(
      room,
      this.playerMap,
      this,
      this.clientPredict,
      this.gamelayers,
      (localPlayer,playerState)=>{
        
        this.hoverTargetUI=new HoverTargetUI({
          scene:this,
          gridData:this.map,
          localPlayer,
          direction:playerState.dir,
          parent:this.gamelayers.getWorldRoot()
        });
        
        const idleState=new IdleState();
        this.stateMachine=new StateMachine(
          idleState,
          idleState,
          {
            input:this.clientPredict.getRoomInput().data,
            state:playerState,
            player:localPlayer,
            hotbar:this.hotBarData,
            gridData:this.map
          },
          [idleState,new MoveState(),new Run(),new DashState(),new UseItemState(),new DeathState()]
        );
        this.vfxRenderer=new ExplosionVfxPool(
          'explosion',
          'vfx-explosion',
          16,
          this,
          localPlayer,
          16,
          this.map.cellSize * 5 * Math.SQRT2,
          this.gamelayers.getWorldRoot()
        );
        MessageHandler.init(room,this.hotBarData,this.vfxRenderer);
        this.droplistUI=new DropListUI({
          scene:this,
          bgKey:'none',
          iconEmptyKey:'none',
          gridData:this.map,
          localPlayer,
          parent:this.gamelayers.getUiRoot(),
          x:this.scale.width-196,
          y:16
        });
        this.droplistUI.init();
      }
    );
    this.predict=this.clientPredict.getPredict();
    this.playerRenderer=new PlayerRenderer(room,this.predict,this.clientPredict,this.playerMap,this.map);
    this.itemUseBar = new ItemUseProgressBar(this, {
      room,
      playerMap: this.playerMap,
      worldCamera: this.gamelayers.getWorldCamera(),
      parent: this.gamelayers.getUiRoot(),
      clientPredict: this.clientPredict,
    });
    this.InputHandler=new InputHandler(this,room,this.clientPredict.getRoomInput(),this.predict);
    this.InputHandler.init();

    this.events.once("shutdown", this.cleanupRoomStateListener, this);
    room.send("ready");
    if (room.state.gamestate === GameStateCode.WAITING_CLIENT) {
      this.loadingOverlay.show("Waiting for players...", "All clients are preparing the match.");
    }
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

  private stopCurrentMatchState(): void {
    if (this.isMatchEnded) return;
    this.isMatchEnded = true;
    this.input.enabled = false;
    if (this.input.keyboard) {
      this.input.keyboard.enabled = false;
    }
  }

  private returnToLobby(): void {
    if (this.isReturningToLobby) return;
    this.isReturningToLobby = true;

    const activeRoom = this.room;
    const shrinkMs = 380;
    const canvas = this.game.canvas;

    // Pha 1: Thu hình tròn (iris close) màn hình game về tâm + làm mờ hộp Winner
    this.winnerBanner?.playExitShrink(220);
    if (canvas) {
      canvas.style.transition = "none";
      canvas.style.transformOrigin = "center center";
      canvas.style.clipPath = "circle(75% at 50% 50%)";
      canvas.style.transform = "scale(1)";
      canvas.style.willChange = "clip-path, transform";
      void canvas.offsetWidth;
      canvas.style.transition = `clip-path ${shrinkMs}ms cubic-bezier(0.45, 0, 0.2, 1), transform ${shrinkMs}ms cubic-bezier(0.45, 0, 0.2, 1)`;
      canvas.style.clipPath = "circle(0% at 50% 50%)";
      canvas.style.transform = "scale(0.92)";
    }

    // Pha 2: Chuyển sang LobbyScene để mở vòng tròn (iris open) ra màn hình Lobby
    this.returnLobbyTimer = window.setTimeout(() => {
      this.returnLobbyTimer = undefined;
      this.input.enabled = true;
      if (this.input.keyboard) {
        this.input.keyboard.enabled = true;
      }
      this.winnerBanner?.destroy();
      if (activeRoom) {
        void activeRoom.leave(true);
      }
      this.scene.start("LobbyScene", { animateEnter: true } satisfies LobbySceneData);
    }, shrinkMs);
  }

  private resetCanvasTransitionStyle(): void {
    const canvas = this.game.canvas;
    if (!canvas) return;
    canvas.style.transition = "";
    canvas.style.clipPath = "";
    canvas.style.transform = "";
    canvas.style.opacity = "";
    canvas.style.borderRadius = "";
    canvas.style.boxShadow = "";
    canvas.style.transformOrigin = "";
    canvas.style.willChange = "";
  }

  private cleanupRoomStateListener(): void {
    if (this.returnLobbyTimer !== undefined) {
      window.clearTimeout(this.returnLobbyTimer);
      this.returnLobbyTimer = undefined;
    }
    if (!this.isReturningToLobby) {
      this.resetCanvasTransitionStyle();
    }
    if (this.roomStateChangeHandler) {
      this.room.onStateChange.remove(this.roomStateChangeHandler);
      this.roomStateChangeHandler = undefined;
    }
    this.input.enabled = true;
    if (this.input.keyboard) {
      this.input.keyboard.enabled = true;
    }
  }
  
  update(_time: number, delta: number): void {
    if (this.isMatchEnded) {
      // Vẫn đồng bộ state cuối & render animation (giữ death_ anim chạy hết 9 frame) nhưng khóa toàn bộ input/gameplay
      this.predict.tick(_time);
      this.playerRenderer.update();
      this.vfxRenderer?.update(_time);
      this.itemUseBar?.hideImmediate();
      return;
    }
    
    this.InputHandler.update(_time,delta);
    this.playerRenderer.update();
    this.hoverTargetUI?.update();
    this.droplistUI?.update(_time,delta);
    this.vfxRenderer?.update(_time);
    this.safezoneView.update(_time);
    this.matchHudAlerts?.update(delta);
    this.combatEffects?.update(delta);
    this.itemUseBar?.update(delta);

  }

  
}