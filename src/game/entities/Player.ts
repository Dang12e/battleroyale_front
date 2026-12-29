import { GameObjects } from "phaser";
import { GridPos } from "../gamedata/GridData";

export class Player extends GameObjects.Container {
  public sprite: GameObjects.Sprite;
  private readonly nameTag: GameObjects.Text;
  public gridPos: GridPos = { x: 0, y: 0 };
  public gridPositionInitialized = false;

  private currentAnim = '';
  private currentRepeat = -1;
  private damageFlashTimer?: Phaser.Time.TimerEvent;
  private readonly onAnimCompleteBound: (anim: Phaser.Animations.Animation) => void;

  constructor(
    
    private texturePrefix: string,
    scene: Phaser.Scene,
    x: number,
    y: number,
    name: string,
    nameColor = '#ffffff',
    depth = 20,
    
  ) {
    super(scene, x, y);
    this.sprite = scene.add.sprite(0, 0, 'goblin');
    this.nameTag = scene.add.text(0, -10, name, {
      fontFamily: 'VT323, monospace',
      fontSize: '10px',
      color: nameColor,
      stroke: '#101820',
      strokeThickness: 3,
      align: 'center',
    }).setOrigin(0.5, 1);
    this.setDepth(depth);
    this.add([this.sprite, this.nameTag]);
    scene.add.existing(this);

    // Replay one-shot animations when they finish so they never
    // sit on their last frame while the state is still active.
 this.onAnimCompleteBound = (anim) => {
    if (this.currentRepeat !== 0) return;
    if (anim.key !== this.currentAnim) return;
    this.currentAnim = this.texturePrefix + 'idle_';
    this.currentRepeat = -1;
    this.sprite.play({ key: this.currentAnim, repeat: -1 });
  };
  this.sprite.on('animationcomplete', this.onAnimCompleteBound);


}

  /**
   * @param animKey  state/item anim key (without texture prefix)
   * @param _timer   reserved for state timing (currently unused)
   * @param repeat   -1 = loop, 0 = one-shot
   */
  public playAnim(animKey: string, _timer = 0, repeat = -1): void {
  const anim = this.texturePrefix + animKey;
  const same = this.currentAnim === anim && this.currentRepeat === repeat;

  // Loops: skip if already running with the same key.
  // One‑shots: skip only while they are still playing.
  if (same && (repeat !== 0 || this.sprite.anims.isPlaying)) return;

  this.currentAnim = anim;
  this.currentRepeat = repeat;
  this.sprite.stop();
  this.sprite.play({ key: anim, repeat });

  if (repeat !== 0) return;
  const dur = this.sprite.anims.duration;
  this.sprite.anims.timeScale = dur > 0 && _timer > 0
    ? dur / (_timer * 1000)
    : 1;
}

  public flashDamage(): void {
    this.damageFlashTimer?.remove();
    this.sprite.setTint(0xff3b3b);
    this.damageFlashTimer = this.scene.time.delayedCall(120, () => {
      this.sprite.clearTint();
      this.damageFlashTimer = undefined;
    });
  }

  public destroy(fromScene?: boolean): void {
    this.sprite.off('animationcomplete', this.onAnimCompleteBound);
    this.damageFlashTimer?.remove();
    super.destroy(fromScene);
  }
}