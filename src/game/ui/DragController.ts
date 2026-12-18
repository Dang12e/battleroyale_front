import { GameObjects, Input, Scene } from "phaser";
import { HitZoneMeta } from "./HitzoneMeta";

export interface DragIntent {
  from: HitZoneMeta | undefined;
  to: HitZoneMeta | undefined;
}

export class DragController {
  private dragIntent: DragIntent = { from: undefined, to: undefined };
  private ghost: GameObjects.Image | null = null;

  constructor(
    public scene: Scene,
    private readonly onIntent?: (intent: DragIntent) => void
  ) {}

  public init(): void {
    // 1. Bắt đầu kéo: lưu `from` và tạo ghost
    this.scene.input.on(
      Input.Events.DRAG_START,
      (pointer: Input.Pointer, gameObject: GameObjects.GameObject) => {
        const meta = gameObject.getData("meta") as HitZoneMeta | undefined;
        if (!meta?.textureKey) return; // ô trống hoặc không có icon thì bỏ qua

        this.dragIntent.from = meta;
        this.dragIntent.to = undefined;

        this.ghost?.destroy();
        this.ghost = this.scene.add
          .image(pointer.worldX, pointer.worldY, meta.textureKey)
          .setDisplaySize(46, 46)
          .setAlpha(0.75)
          .setDepth(9999);
      }
    );

    // 2. Đang kéo: cho ghost chạy theo con trỏ
    this.scene.input.on(Input.Events.DRAG, (pointer: Input.Pointer) => {
      if (!this.ghost) return;
      this.ghost.setPosition(pointer.worldX, pointer.worldY);
    });

    // 3. Thả trúng một dropZone: lưu `to`
    this.scene.input.on(
      Input.Events.DROP,
      (
        _pointer: Input.Pointer,
        _gameObject: GameObjects.GameObject,
        dropZone: GameObjects.GameObject
      ) => {
        this.dragIntent.to = dropZone.getData("meta") as HitZoneMeta | undefined;
      }
    );

    // 4. Kết thúc kéo (trúng dropZone hay thả ra ngoài đều chạy vào đây)
    this.scene.input.on(Input.Events.DRAG_END, () => {
      if (this.dragIntent.from) {
        this.onIntent?.({ ...this.dragIntent });
      }
      this.cleanup();
    });
  }

  private cleanup(): void {
    this.ghost?.destroy();
    this.ghost = null;
    this.dragIntent = { from: undefined, to: undefined };
  }
}