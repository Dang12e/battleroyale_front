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
  public currentAnim:string;
  

  constructor(
    private texturePrefix :string,
    scene: Phaser.Scene,
    x: number,
    y: number
    
  ) {
    super(scene, x, y);
    this.add(this.sprite);
    this.setDepth(20);
    scene.add.existing(this);
    this.sprite.play('goblin_idle_');
    this.currentAnim='goblin_idle_';
  }
  public playAnim(animKey:string)
  {
    this.sprite.play(this.texturePrefix+animKey);
    this.currentAnim=this.texturePrefix+animKey;
  }
  
}