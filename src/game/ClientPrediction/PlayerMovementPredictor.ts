import { ActionFlag, hasAction, PlayerInputType } from "../../schemas/PlayerInput";
import {
  DefaultPlayerStats,
  PlayerState,
  speedModifier,
  StaminaSettings,
  StatsEnum,
} from "../../schemas/PlayerState";

export interface PredictorBounds {
  minX?: number;
  minY?: number;
  maxX: number;
  maxY: number;
}

export class PlayerMovementPredictor {
  constructor(private readonly bounds?: PredictorBounds) {}

  public applyInput(
    state: PlayerState,
    cmd: PlayerInputType,
    dt: number,
    authoritativeState?: PlayerState
  ): void {
    const auth = authoritativeState ?? state;
    if ((auth.hp ?? 200) <= 0 || auth.actionState === "death" || auth.actionState === "attack") {
      return;
    }

    let mx = cmd.moveX ?? 0;
    let my = cmd.moveY ?? 0;
    if (mx === 0 && my === 0) return;

    // Chuẩn hóa vector khi đi chéo (khớp 1:1 với Backend Player.moveByDirection)
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    const speedMod = auth.modifiers?.[StatsEnum.speed] ?? 0;
    const baseSpeed =
      typeof auth.moveSpeed === "number" && auth.moveSpeed > 0
        ? auth.moveSpeed
        : DefaultPlayerStats.stats[StatsEnum.speed] + speedMod;
    let speed = Math.max(0, baseSpeed);
    const currentStamina = auth.stamina ?? StaminaSettings.max;

    if (
      auth.actionState === "dash" ||
      (hasAction(cmd.actions, ActionFlag.ROLL) && currentStamina >= StaminaSettings.rollCost)
    ) {
      speed *= speedModifier.dash;
    } else if (hasAction(cmd.actions, ActionFlag.RUN) && currentStamina > 0) {
      speed *= speedModifier.run;
    }

    state.x += mx * dt * speed;
    state.y += my * dt * speed;

    if (this.bounds) {
      const minX = this.bounds.minX ?? 0.5;
      const minY = this.bounds.minY ?? 0.5;
      state.x = Math.max(minX, Math.min(this.bounds.maxX, state.x));
      state.y = Math.max(minY, Math.min(this.bounds.maxY, state.y));
    }
  }
}
