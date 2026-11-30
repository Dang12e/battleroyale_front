import { GameObjects, TintModes } from 'phaser';
import { HealthBar } from './Healthbar';
import { GridPos } from '../GridData';
import { animKey, charKey, FONT, PIXEL_SCALE, TILE } from '../../art/PixelArt';


export interface PlayerViewState {
  x: number;
  y: number;
  hp: number;
  maxHp?: number;
  facingLeft?: boolean;
}

const STEP_MS = 160; // thời gian đi qua một ô

export class Player extends GameObjects.Container {
  public sprite: GameObjects.Sprite;
  public healthBar: HealthBar;
  public gridPos: GridPos={x:0,y:0};
  private dir = 0; // 0 xuống, 1 phải, 2 lên, 3 trái
  private readonly team: 'ally' | 'foe';
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    maxHp = 100,
    team: 'ally' | 'foe' = 'ally'
  ) {
    super(scene, x, y);
    this.team = team;

    this.sprite = scene.add.sprite(0, 0, charKey(team), 0).setScale(PIXEL_SCALE);
    this.healthBar = new HealthBar(scene, 0, -17, 18, 3, maxHp);

    this.add([this.sprite, this.healthBar]);
    this.setDepth(20);
    scene.add.existing(this);
    this.playAnim('idle');
  }

  private playAnim(kind: 'idle' | 'walk') {
    this.sprite.play(animKey(this.team, kind, this.dir), true);
  }

  /** Đi tới toạ độ world: theo trục X trước rồi tới trục Y, mỗi ô 160 ms. */
  public walkTo(x: number, y: number, onDone?: () => void): void {
    this.scene.tweens.killTweensOf(this);
    const leg = (axis: 'x' | 'y', to: number, next: () => void) => {
      const dist = Math.abs(to - this[axis]);
      if (dist < 0.5) { next(); return; }
      this.dir = axis === 'x' ? (to > this.x ? 1 : 3) : (to > this.y ? 0 : 2);
      this.playAnim('walk');
      this.scene.tweens.add({ targets: this, [axis]: to, duration: dist / (TILE * PIXEL_SCALE) * STEP_MS, ease: 'Sine.easeInOut', onComplete: next });
    };
    leg('x', x, () => leg('y', y, () => { this.playAnim('idle'); onDone?.(); }));
  }

  /** Nháy trắng và hiện số máu mất phía trên đầu. */
  public hit(damage: number): void {
    this.sprite.setTint(0xffffff).setTintMode(TintModes.FILL);
    this.scene.time.delayedCall(90, () => this.sprite.clearTint().setTintMode(TintModes.MULTIPLY));
    const text = this.scene.add.text(0, -22, `-${damage}`, {
      fontFamily: FONT, fontSize: '18px', color: '#ffffff', stroke: '#14121c', strokeThickness: 4,
    }).setOrigin(0.5);
    this.add(text); // nằm trong container để chỉ camera world vẽ
    this.scene.tweens.add({ targets: text, y: -40, alpha: 0, duration: 700, ease: 'Cubic.easeOut', onComplete: () => text.destroy() });
  }
}
