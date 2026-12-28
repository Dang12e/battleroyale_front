import { GameObjects, Scene } from "phaser";
import { Room } from "@colyseus/sdk";
import { SafeZonePointer } from "./SafeZonePointer";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { PlayerState } from "../../../schemas/PlayerState";

export interface SafeZonePointerControllerConfig {
    scene: Scene;
    layer: GameObjects.Layer | GameObjects.Container;
    room: Room<MyRoomState>;

    orbitRadius?: number;
    minTargetDistance?: number;
    size?: number;
    color?: number;
    alpha?: number;
}

export class SafeZonePointerController {
    private readonly scene: Scene;
    private readonly room: Room<MyRoomState>;
    private readonly player: PlayerState;

    private readonly pointer: SafeZonePointer;

    private destroyed = false;

    constructor(config: SafeZonePointerControllerConfig) {
        this.scene = config.scene;
        this.room = config.room;

        // Resolve local player once.
        const player = this.room.state.players.find(
            p => p.sessionId === this.room.sessionId
        );

        if (!player) {
            throw new Error("Local player not found in room state.");
        }

        this.player = player;

        this.pointer = new SafeZonePointer({
            scene: config.scene,
            layer: config.layer,
            orbitRadius: config.orbitRadius,
            minTargetDistance: config.minTargetDistance,
            size: config.size,
            color: config.color,
            alpha: config.alpha
        });

        this.scene.events.on("update", this.update, this);
        this.scene.events.once("shutdown", this.destroy, this);
    }

    public update(): void {
        if (this.destroyed) return;

        const safeZone = this.room.state.safeZone;

        // Pass current player and safe zone data to pointer.
        this.pointer.setPlayerPosition(
            this.player.x,
            this.player.y
        );

        this.pointer.setTarget(
            safeZone.nextX,
            safeZone.nextY
        );

        this.pointer.update();
    }

    setMinTargetDistance(distance: number): void {
        this.pointer.setMinTargetDistance(distance);
    }

    setOrbitRadius(radius: number): void {
        this.pointer.setOrbitRadius(radius);
    }

    destroy(): void {
        if (this.destroyed) return;

        this.destroyed = true;

        this.scene.events.off("update", this.update, this);
        this.scene.events.off("shutdown", this.destroy, this);

        this.pointer.destroy();
    }
}
