import { GameObjects, Scene } from "phaser";


export class LobbyScenet extends Scene {
  private hud?: GameObjects.DOMElement;
  private readonly margin = 16;

  constructor() {
    super({ key: 'LobbyScenet' });
  }

  preload(): void {
    this.load.html('lobby', '/assets/ui/lobby.html');
  }

  create(): void {
    // Trường hợp A: dùng HTML đã preload trong cache
  }
}