import { Scene } from "phaser";
import { clearAllAction, PlayerInput, PlayerInputType } from "../../schemas/PlayerInput";
import { InputHandle, Predict, Room } from "@colyseus/sdk";
import { KeyboardInput, KeyboardInputHooks } from "./Keyboard/KeyboardInput";
import { InputModule } from "./InputModle";

export class InputHandler {
  private lastestInput: PlayerInputType = new PlayerInput();
  private snapshotInput: PlayerInputType = new PlayerInput();
  private inputModules: InputModule[] = [];

  constructor(
    private scene: Scene,
    private room: Room,
    private roomInput: InputHandle<PlayerInputType>,
    private predict: Predict,
    private hooks: KeyboardInputHooks = {}
  ) {}

  public init(): void {
    this.lastestInput.moveX = 0;
    this.lastestInput.moveY = 0;
    this.lastestInput.targetX = 0;
    this.lastestInput.targetY = 0;
    this.lastestInput.selectedSlot = 0;
    this.lastestInput.actions = 0;

    this.snapshotInput.moveX = 0;
    this.snapshotInput.moveY = 0;
    this.snapshotInput.targetX = 0;
    this.snapshotInput.targetY = 0;
    this.snapshotInput.selectedSlot = 0;
    this.snapshotInput.actions = 0;

    this.inputModules.push(new KeyboardInput(this.scene, this.lastestInput, this.room, this.hooks));
  }

  private getInputSnapShot(): PlayerInputType {
    this.snapshotInput.actions = this.lastestInput.actions;
    this.snapshotInput.moveX = this.lastestInput.moveX;
    this.snapshotInput.moveY = this.lastestInput.moveY;
    this.snapshotInput.targetX = this.lastestInput.targetX;
    this.snapshotInput.targetY = this.lastestInput.targetY;
    this.snapshotInput.selectedSlot = this.lastestInput.selectedSlot;
    return this.snapshotInput;
  }

  public update(time: number, _delta: number): void {
    const steps = this.predict.tick(time);
    for (let i = 0; i < steps; i++) {
      this.lastestInput.actions = clearAllAction();
      this.inputModules.forEach((m) => {
        m.update();
      });
      this.sendSnapShot();
    }
  }

  public sendSnapShot(): void {
    const input = this.getInputSnapShot();
    const inputdata = this.roomInput.data;
    inputdata.moveX = input.moveX;
    inputdata.moveY = input.moveY;
    inputdata.actions = input.actions;
    inputdata.targetX = input.targetX;
    inputdata.targetY = input.targetY;
    inputdata.selectedSlot = input.selectedSlot;
    this.roomInput.send();
    this.lastestInput.actions = clearAllAction();
  }
}
