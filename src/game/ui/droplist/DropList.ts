import { GameObjects, Scale, Scene, Scenes, Structs } from "phaser";
import { HitZoneMeta } from "../HitzoneMeta";
import { ItemState } from "../../../schemas/ItemState";
import { ItemLogicRegistery } from "../../items/ItemLogicRegistery";

export interface DropCardView {
  root: GameObjects.Container;
  bg: GameObjects.Image;
  icon: GameObjects.Image;
  label: GameObjects.Text;
  hitZone: GameObjects.Zone;
}

export interface DropListUIOptions {
  scene: Scene;
  bgKey: string;
  iconEmptyKey: string;
  parent?: GameObjects.Layer;
  x?: number;
  y?: number;
  poolSize?: number;
  cardWidth?: number;
  cardHeight?: number;
  gap?: number;
}

export class DropListUI extends GameObjects.Container {
  public readonly pool: DropCardView[] = [];
  private readonly bgKey: string;
  private readonly iconEmptyKey: string;
  private readonly cardWidth: number;
  private readonly cardHeight: number;
  private readonly gap: number;
  private readonly quickPickupHint: GameObjects.Text;
  private readonly sceneRef: Scene;

  public constructor(options: DropListUIOptions) {
    super(options.scene, options.x ?? 0, options.y ?? 0);
    this.sceneRef = options.scene;
    this.bgKey = options.bgKey;
    this.iconEmptyKey = options.iconEmptyKey;
    this.cardWidth = options.cardWidth ?? 180;
    this.cardHeight = options.cardHeight ?? 52;
    this.gap = options.gap ?? 6;

    if (options.parent) {
      options.parent.add(this);
    } else {
      options.scene.add.existing(this);
    }

    this.quickPickupHint = options.scene.add.text(0, 0, "Nhấn E để nhặt nhanh", {
      fontFamily: '"Be Vietnam Pro", system-ui, -apple-system, sans-serif',
      fontSize: "13px",
      fontStyle: "bold",
      color: "#ffd979",
      stroke: "#1d1411",
      strokeThickness: 4,
      resolution: 2,
    }).setOrigin(0, 0);
    this.quickPickupHint.setVisible(false);
    this.add(this.quickPickupHint);

    this.resize(options.scene.scale.width);
    options.scene.scale.on(Scale.Events.RESIZE, this.handleResize, this);
    options.scene.events.once(Scenes.Events.SHUTDOWN, this.removeResizeListener, this);
  }
  init()
  {
    this.createPool(10);
  }

  public render(items: readonly ItemState[]): void {
    this.quickPickupHint.setY(items.length * (this.cardHeight + this.gap) + 4);

    if (items.length > this.pool.length) {
      this.createPool(items.length - this.pool.length);
    }

    for (let i = 0; i < this.pool.length; i++) {
      const card = this.pool[i];
      const item = items[i];
      const meta = card.hitZone.getData("meta") as HitZoneMeta;

      if (item) {
        const iconKey = ItemLogicRegistery.getItemLogic(item.code)?.iconKey ?? "";

        card.root.setVisible(true);
        card.root.setPosition(0, i * (this.cardHeight + this.gap));

        card.icon
          .setTexture(iconKey)
          .setDisplaySize(this.cardHeight - 12, this.cardHeight - 12)
          .setVisible(true);

        const text = item.durability !== undefined ? `${iconKey} (${item.durability})` : iconKey;
        card.label.setText(text);

        meta.tag = "droplist";
        meta.index = i;
        meta.itemId = item.itemId;
        meta.textureKey = iconKey;

        card.hitZone.setInteractive({ useHandCursor: true });
        this.scene.input.setDraggable(card.hitZone, true);
      } else {
        card.root.setVisible(false);
        card.icon.setVisible(false);
        card.label.setText("");

        meta.itemId = undefined;
        meta.textureKey = undefined;

        card.hitZone.disableInteractive();
        this.scene.input.setDraggable(card.hitZone, false);
      }
    }
  }

  public clear(): void {
    this.render([]);
  }

  public setQuickPickupHintVisible(visible: boolean): void {
    this.quickPickupHint.setVisible(visible);
  }

  public resize(width: number): void {
    this.setPosition(width - this.cardWidth - 16, 16);
  }

  private readonly handleResize = (size: Structs.Size): void => {
    this.resize(size.width);
  };

  private removeResizeListener(): void {
    this.sceneRef.scale.off(Scale.Events.RESIZE, this.handleResize, this);
  }

  private createPool(count: number): void {
    const startIndex = this.pool.length;

    for (let i = 0; i < count; i++) {
      const index = startIndex + i;
      const root = this.scene.add.container(0, index * (this.cardHeight + this.gap));
      root.setVisible(false);

      const bg = this.scene.add
        .image(0, 0, this.bgKey)
        .setOrigin(0)
        .setDisplaySize(this.cardWidth, this.cardHeight);

      const icon = this.scene.add
        .image(this.cardHeight / 2, this.cardHeight / 2, this.iconEmptyKey)
        .setOrigin(0.5)
        .setDisplaySize(this.cardHeight - 12, this.cardHeight - 12);

      const label = this.scene.add
        .text(this.cardHeight + 6, this.cardHeight / 2, "", {
          fontFamily: '"Be Vietnam Pro", system-ui, -apple-system, sans-serif',
          fontSize: "13px",
          fontStyle: "bold",
          color: "#fffcf5",
          stroke: "#1d1411",
          strokeThickness: 3,
          resolution: 2,
        })
        .setOrigin(0, 0.5);

      const metadata: HitZoneMeta = {
        tag: "droplist",
        index,
      };

      const hitZone = this.scene.add
        .zone(this.cardWidth / 2, this.cardHeight / 2, this.cardWidth, this.cardHeight)
        .setData("meta", metadata)
        .setInteractive({ useHandCursor: true ,draggable:false});

      hitZone.disableInteractive();
      
      this.scene.input.setDraggable(hitZone, false);

      root.add([bg, icon, label, hitZone]);
      this.add(root);
      this.pool.push({ root, bg, icon, label, hitZone });
    }
  }
}