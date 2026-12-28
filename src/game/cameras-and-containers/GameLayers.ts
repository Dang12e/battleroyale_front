import Phaser, { Scale, Scenes, Structs } from 'phaser';

export interface WorldLayers {
  root: Phaser.GameObjects.Layer;
}

export interface UiLayers {
  root: Phaser.GameObjects.Layer;
}

export interface CameraFollowOptions {
  roundPixels?: boolean;
  lerpX?: number;
  lerpY?: number;
  bounds?: Phaser.Geom.Rectangle | { x: number; y: number; width: number; height: number };
  deadzone?: { width: number; height: number };
  offset?: { x: number; y: number };
  zoom?: number;
}

export class GameLayers {
  private readonly world: WorldLayers;
  private readonly ui: UiLayers;

  public readonly worldCamera: Phaser.Cameras.Scene2D.Camera;
  public readonly uiCamera: Phaser.Cameras.Scene2D.Camera;

  constructor(
    private readonly scene: Phaser.Scene,
    uiCameraName = 'ui',
    followOptions?: CameraFollowOptions,
    playerContainer?: Phaser.GameObjects.Container,
  ) {
    const worldRoot = scene.add.layer().setName('world_layer');
    this.world = { root: worldRoot };

    const uiRoot = scene.add.layer().setName('ui_layer');
    this.ui = { root: uiRoot };

    this.worldCamera = scene.cameras.main;
    this.worldCamera.setZoom(followOptions?.zoom ?? 1);
    this.uiCamera = scene.cameras
      .add(0, 0, scene.scale.width, scene.scale.height, false, uiCameraName)
      .setScroll(0, 0);

    this.setupCameraCulling();

    if (playerContainer) {
      this.followPlayer(playerContainer, followOptions);
    }

    scene.scale.on(Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Scenes.Events.SHUTDOWN, this.removeResizeListener, this);
  }

  public followPlayer(
    playerContainer: Phaser.GameObjects.Container,
    options: CameraFollowOptions = {},
  ): void {
    const {
      roundPixels = true,
      lerpX = 0.12,
      lerpY = 0.12,
      bounds,
      deadzone,
      offset,
    } = options;

    if (playerContainer.displayList !== this.world.root) {
      this.addToWorld(playerContainer);
    } else {
      this.uiCamera.ignore(playerContainer);
    }

    if (bounds) {
      this.worldCamera.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
    }

    if (deadzone) {
      this.worldCamera.setDeadzone(deadzone.width, deadzone.height);
    }

    if (offset) {
      this.worldCamera.setFollowOffset(offset.x, offset.y);
    }

    this.worldCamera.startFollow(playerContainer, roundPixels, lerpX, lerpY);
  }

  public stopFollowPlayer(): void {
    this.worldCamera.stopFollow();
  }

  private setupCameraCulling(): void {
    this.worldCamera.ignore(this.ui.root);
    this.uiCamera.ignore(this.world.root);
  }

  public resize(width: number, height: number): void {
    this.uiCamera.setViewport(0, 0, width, height);
  }

  private readonly handleResize = (size: Structs.Size): void => {
    this.resize(size.width, size.height);
  };

  private removeResizeListener(): void {
    this.scene.scale.off(Scale.Events.RESIZE, this.handleResize, this);
  }

  public getWorldRoot(): Phaser.GameObjects.Layer {
    return this.world.root;
  }

  public getWorldContainers(): Readonly<WorldLayers> {
    return this.world;
  }

  public getUiRoot(): Phaser.GameObjects.Layer {
    return this.ui.root;
  }

  public getUiContainers(): Readonly<UiLayers> {
    return this.ui;
  }

  public getWorldCamera(): Phaser.Cameras.Scene2D.Camera {
    return this.worldCamera;
  }

  public getUiCamera(): Phaser.Cameras.Scene2D.Camera {
    return this.uiCamera;
  }

  public addToWorld(
    obj: Phaser.GameObjects.GameObject | Phaser.GameObjects.GameObject[],
  ): void {
    this.world.root.add(obj);
    //this.uiCamera.ignore(obj);
  }

  public addToUi(obj: Phaser.GameObjects.GameObject | Phaser.GameObjects.GameObject[]): void {
    this.ui.root.add(obj);
    //this.worldCamera.ignore(obj);
  }
}
