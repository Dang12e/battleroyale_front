import { StateCode } from "../../schemas/PlayerState";
import type { StateMachine } from "./StateMachine";

export abstract class State {
    constructor(public readonly stateCode: StateCode) {}

    protected normalize(x: number, y: number): { x: number; y: number } {
        const length = Math.hypot(x, y);
        if (length === 0) return { x: 0, y: 0 };
        return { x: x / length, y: y / length };
    }

    public abstract handleTransition(stateMachine: StateMachine): void;
    public abstract enter(stateMachine: StateMachine): void;
    public abstract update(stateMachine: StateMachine, dt: number): void;
    public abstract exit(stateMachine: StateMachine): void;
}
