import { GameObjects, Scale, Scene, Scenes, Time } from "phaser";


type Player = {
  username: string;
  avatar: string;
  ready: boolean;
};

export default class LobbyScene extends Scene {
  

  constructor() {
    super("LobbyScenet");
  }

  create(): void {
    
  }

}