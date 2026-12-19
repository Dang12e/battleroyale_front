import { InputHandle, Predict, Room } from "@colyseus/sdk";
import { PlayerInput, PlayerInputType } from "../../schemas/PlayerInput";
import { PlayerState } from "../../schemas/PlayerState";

export type ApplyPlayerInputFn = (
  state: PlayerState,
  cmd: PlayerInputType,
  dt: number,
  authoritativeState?: PlayerState
) => void;

export class ClientPrediction {
  private readonly predict: Predict;
  private readonly roomInput: InputHandle<PlayerInputType>;
  private reconcilerHandle?: ReturnType<Predict["reconciler"]>;

  constructor(
    room: Room,
    private readonly applyInput: ApplyPlayerInputFn
  ) {
    this.predict = Predict.get(room, { mode: "lerp", delay: 100 });
    this.roomInput = room.input({ type: PlayerInput, mode: "reliable" });
    this.predict.attachAll("players", { mode: "lerp", fields: ["x", "y"] });
  }

  public init(self: PlayerState) {
    this.reconcilerHandle = this.predict.reconciler(self, {
      input: this.roomInput,
      fields: ["x", "y"],
      step: (ctx, state, cmd) => {
        this.applyInput(state as PlayerState, cmd as PlayerInputType, ctx.dt, self);
      },
      stepMs: this.roomInput.stepMs ?? 50,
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

  public getRoomInput() {
    return this.roomInput;
  }
}
