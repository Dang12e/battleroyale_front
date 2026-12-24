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
  public gridPos: GridPos={x:0,y:0};
  public gridPositionInitialized = false;
  private currentAnim:string;

  
  
  

  constructor(
    private texturePrefix :string,
    scene: Phaser.Scene,
    x: number,
    y: number,
    depth = 20,
  ) {
    super(scene, x, y);
    this.sprite=scene.add.sprite(0,0,'goblin');
    this.setDepth(depth);
    this.add(this.sprite);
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

}