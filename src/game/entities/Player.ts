import { GameObjects } from 'phaser';
import { HealthBar } from '../ui/Healthbar';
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
  public healthBar: HealthBar;
  public gridPos: GridPos={x:0,y:0};
  public gridPositionInitialized = false;
  

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    maxHp = 100,
    
  ) {
    super(scene, x, y);
    this.healthBar = new HealthBar(scene, 0, -20, 24, 5, maxHp);
    this.add([this.sprite, this.healthBar]);
    this.setDepth(20);
    scene.add.existing(this);
    this.sprite.play('goblin_idle_')
  }
  public playAnim(animKey:string)
  {
    this.sprite.play(animKey);
  }
  
}