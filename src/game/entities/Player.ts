import { GameObjects } from 'phaser';
import { GridPos } from '../gamedata/GridData';


export interface PlayerViewState {
  x: number;
  y: number;
  hp: number;
  maxHp?: number;
  facingLeft?: boolean;
}

export class Player extends GameObjects.Container {
  public sprite: GameObjects.Sprite;
  private readonly nameTag: GameObjects.Text;
  public gridPos: GridPos={x:0,y:0};
  public gridPositionInitialized = false;
  private currentAnim:string;
  private damageFlashTimer?: Phaser.Time.TimerEvent;

  
  
  

  constructor(
    private texturePrefix :string,
    scene: Phaser.Scene,
    x: number,
    y: number,
    name: string,
    nameColor = '#ffffff',
    depth = 20,
  ) {
    super(scene, x, y);
    this.sprite=scene.add.sprite(0,0,'goblin');
    this.nameTag=scene.add.text(0,-10,name,{
      fontFamily:'VT323, monospace',
      fontSize:'10px',
      color:nameColor,
      stroke:'#101820',
      strokeThickness:3,
      align:'center',
    }).setOrigin(0.5,1);
    this.setDepth(depth);
    this.add([this.sprite,this.nameTag]);
    scene.add.existing(this);
    this.sprite.play('goblin_idle_');

  }
  public playAnim(animKey: string, duration = 0, repeat = -1) {
   const anim=this.texturePrefix+animKey;
   if(this.currentAnim!=anim){
   this.sprite.play(anim,true)
   this.currentAnim=anim;
   }

}

  public flashDamage(): void {
    this.damageFlashTimer?.remove();
    this.sprite.setTint(0xff3b3b);
    this.damageFlashTimer = this.scene.time.delayedCall(120, () => {
      this.sprite.clearTint();
      this.damageFlashTimer = undefined;
    });
  }

}