import { InputHandle, Predict, Reconciler, Room } from "@colyseus/sdk";
import type { Data } from "@colyseus/schema";
import { PlayerInput, PlayerInputType } from "../../schemas/PlayerInput";
import { PlayerState } from "../../schemas/PlayerState";

export type ApplyPlayerInputFn = (
  state: PlayerState,
  cmd: Data<PlayerInputType>,
  dt: number
) => void;

export class ClientPrediction {
  private readonly predict: Predict;
  private readonly roomInput: InputHandle<PlayerInputType>;
  private reconcilerHandle?: Reconciler<PlayerState, Data<PlayerInputType>>;

  constructor(
    room: Room,
    private readonly applyInput: ApplyPlayerInputFn
  ) {
    this.predict = Predict.get(room, { mode: "lerp", delay: 80 });
    this.roomInput = room.input({ type: PlayerInput });
    this.predict.attachAll("players", { mode: "lerp", fields: ["x", "y"] });
  }

  public init(self: PlayerState) {
    let lastTime = performance.now();
    this.reconcilerHandle = this.predict.reconciler(self, {
      input: this.roomInput,
      step: (ctx, state, cmd) => {
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      this.applyInput(state, cmd, dt);
    },
      smoothMs: 65,
    });

    return this.reconcilerHandle;
  }

  public getPredict() {
    return this.predict;
  }

  public getReconciler() {
    return this.reconcilerHandle;
  }

  public getReconciledState(): PlayerState | undefined {
    return this.reconcilerHandle?.state;
  }

  public getRoomInput()
  {
    return this.roomInput;
  }
}