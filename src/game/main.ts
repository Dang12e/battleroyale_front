
import { AUTO, Game, Scale, Types } from 'phaser';



import { Boot } from './scenes/Boot';
import { GameOver } from './scenes/GameOver';
import { Game as MainGame } from './scenes/Game';
import { MainMenu } from './scenes/MainMenu';
import { Preloader } from './scenes/Preloader';
import { BattleRoyale } from './scenes/BattleRoyale';
import { AtlasTestScene } from './scenes/AtlasTestScene';
import { LobbyScene } from './scenes/LobbyScene';

import LobbyScenet from './scenes/LobbyScenet';



const config: Types.Core.GameConfig = {
  type: AUTO,
  width: 1024,
  height: 768,
  parent: 'game-container',
  backgroundColor: '#000000',
  pixelArt: true,
  scale: {
    mode: Scale.RESIZE,
    autoCenter: Scale.CENTER_BOTH,
  },
  fps: {
    target: 60,
    forceSetTimeOut: false,
  },
  physics: {
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
   dom: {
        createContainer: true
    },
  scene: [
    LobbyScenet,
    Boot,
    Preloader,
    LobbyScene,
    BattleRoyale,
    AtlasTestScene,
    MainMenu,
    MainGame,
    GameOver,
  ],
 
};

const StartGame = (parent: string) => {
  return new Game({ ...config, parent });
};

export default StartGame;