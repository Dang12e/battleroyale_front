import Phaser from 'phaser';

export interface WorldContainers {
  root: Phaser.GameObjects.Container;
  map: Phaser.GameObjects.Container;
  obstacles: Phaser.GameObjects.Container;
  players: Phaser.GameObjects.Container;
  chests: Phaser.GameObjects.Container;
  vfx: Phaser.GameObjects.Container;
}

export interface UiContainers {
  root: Phaser.GameObjects.Container;
}

export class GameLayers {
  private readonly scene: Phaser.Scene;

  private readonly world: WorldContainers;
  private readonly ui: UiContainers;

  public readonly worldCamera: Phaser.Cameras.Scene2D.Camera;
  public readonly uiCamera: Phaser.Cameras.Scene2D.Camera;

  constructor(scene: Phaser.Scene, uiCameraName = 'ui') {
    this.scene = scene;
    const worldRoot = scene.add.container(0, 0).setName('world_root');
    const map = scene.add.container(0, 0).setName('world_map');
    const obstacles = scene.add.container(0, 0).setName('world_obstacles');
    const chests = scene.add.container(0, 0).setName('world_chests');
    const players = scene.add.container(0, 0).setName('world_players');
    const vfx = scene.add.container(0, 0).setName('world_vfx');

    worldRoot.add([map, obstacles, chests, players, vfx]);

    this.world = {
      root: worldRoot,
      map,
      obstacles,
      players,
      chests,
      vfx,
    };

    // 2. Tạo UI container
    const uiRoot = scene.add.container(0, 0).setName('ui_root');
    this.ui = { root: uiRoot };

    // 3. Thiết lập Cameras
    this.worldCamera = scene.cameras.main;
    this.uiCamera = scene.cameras
      .add(0, 0, scene.scale.width, scene.scale.height, false, uiCameraName)
      .setScroll(0, 0);

    this.setupCameraCulling();
  }

  private setupCameraCulling(): void {
    // World camera bỏ qua toàn bộ UI
    this.worldCamera.ignore(this.ui.root);

    // UI camera bỏ qua toàn bộ World
    this.uiCamera.ignore(this.world.root);
  }

  /** Gọi trong resize event của Scene nếu có responsive UI */
  public resize(width: number, height: number): void {
    this.uiCamera.setViewport(0, 0, width, height);
  }

  // --- Getters cho World containers ---
  public getWorldRoot(): Phaser.GameObjects.Container {
    return this.world.root;
  }

  public getMapContainer(): Phaser.GameObjects.Container {
    return this.world.map;
  }

  public getObstaclesContainer(): Phaser.GameObjects.Container {
    return this.world.obstacles;
  }

  public getPlayersContainer(): Phaser.GameObjects.Container {
    return this.world.players;
  }

  public getChestsContainer(): Phaser.GameObjects.Container {
    return this.world.chests;
  }

  public getVfxContainer(): Phaser.GameObjects.Container {
    return this.world.vfx;
  }

  public getWorldContainers(): Readonly<WorldContainers> {
    return this.world;
  }

  // --- Getters cho UI containers ---
  public getUiRoot(): Phaser.GameObjects.Container {
    return this.ui.root;
  }

  public getUiContainers(): Readonly<UiContainers> {
    return this.ui;
  }

  // --- Getters cho Cameras ---
  public getWorldCamera(): Phaser.Cameras.Scene2D.Camera {
    return this.worldCamera;
  }

  public getUiCamera(): Phaser.Cameras.Scene2D.Camera {
    return this.uiCamera;
  }

  /** Helper thêm object vào layer và tự đồng bộ ignore cho camera còn lại */
  public addToWorld(
    layer: keyof Omit<WorldContainers, 'root'>,
    obj: Phaser.GameObjects.GameObject | Phaser.GameObjects.GameObject[],
  ): void {
    this.world[layer].add(obj);
    this.uiCamera.ignore(obj);
  }

  public addToUi(obj: Phaser.GameObjects.GameObject | Phaser.GameObjects.GameObject[]): void {
    this.ui.root.add(obj);
    this.worldCamera.ignore(obj);
  }

  
}