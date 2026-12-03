import { GameObjects } from "phaser";
import { HealthBar } from "./Healthbar";
import { GridPos } from "../GridData";

export interface PlayerViewState {
  x: number;
  y: number;
  hp: number;
  maxHp?: number;
  facingLeft?: boolean;
}

export class Player extends GameObjects.Container {
  public sprite: GameObjects.Sprite;
  public healthBar: HealthBar;
  public gridPos: GridPos = { x: 0, y: 0 };

  private facing: "down" | "up" | "left" | "right" = "down";
  private moveTween?: Phaser.Tweens.Tween;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    maxHp = 100,
    textureKey = "player"
  ) {
    super(scene, x, y);

    this.sprite = scene.add.sprite(0, 0, textureKey);
    this.healthBar = new HealthBar(scene, 0, -20, 24, 5, maxHp);

    this.add([this.sprite, this.healthBar]);
    this.setDepth(20);
    scene.add.existing(this);

    this.playAnim("player_idle_down");
  }

  public playAnim(key: string): void {
    if (this.scene.anims.exists(key)) {
      this.sprite.play(key, true);
    }
  }

  public walkTo(targetX: number, targetY: number, duration = 180): void {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    if (dx === 0 && dy === 0) return;

    if (Math.abs(dx) >= Math.abs(dy)) {
      this.facing = dx > 0 ? "right" : "left";
    } else {
      this.facing = dy > 0 ? "down" : "up";
    }
    //Xac dinh xem nhan vat dang di huong nao

    this.moveTween?.stop();
    this.playAnim(`player_move_${this.facing}`); //Bat animation khi Math.abs() xac dinh xong facing

    this.moveTween = this.scene.tweens.add({
      targets: this,
      x: targetX,
      y: targetY,
      duration,
      ease: "Linear",
      onComplete: () => {
        this.playAnim(`player_idle_${this.facing}`);
      },
    });//Lam muot animation khi di chuyen giua cac o
  }
}