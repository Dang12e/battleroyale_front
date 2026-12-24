import { Boot } from './scenes/Boot';
import { GameOver } from './scenes/GameOver';
import { Game as MainGame } from './scenes/Game';
import { MainMenu } from './scenes/MainMenu';
import { AUTO, Game } from 'phaser';
import { Preloader } from './scenes/Preloader';
import { BattleRoyale } from './scenes/BattleRoyale';

import * as Phaser from 'phaser';
import { AtlasTestScene } from './scenes/AtlasTestScene';
import { LobbyScene } from './scenes/LobbyScene';



// ... các import scene giữ nguyên

const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: 1024,
    height: 768,
    parent: "game-container",
    backgroundColor: "#000000",
    pixelArt: true,
    scale: {
        mode: Phaser.Scale.RESIZE,        // Vừa khít màn hình khi F11, giữ đúng tỷ lệ 1024x768 & pixelArt
        autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    fps: {
        target: 60,
        forceSetTimeOut: false
    },
    physics: {
        arcade: {
            gravity: { x: 0, y: 0 },
            debug: false,
        },
    },
    scene: [
        Boot,
        Preloader,
        LobbyScene,
        BattleRoyale,
        AtlasTestScene,
        MainMenu,
        MainGame,
        GameOver
        
        
    ]
    
};

const StartGame = (parent: string) => {

    return new Game({ ...config, parent });

}

export default StartGame;
