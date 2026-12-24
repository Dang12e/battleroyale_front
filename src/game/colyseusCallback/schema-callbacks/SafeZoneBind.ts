import { Callbacks, getStateCallbacks, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../../schemas/MyRoomState";
import { SafeZoneView } from "../../entities/SafeZoneView";
import { SafeZone, SafeZoneState } from "../../../schemas/SafeZone";


export interface MyRoomStateLike {
  safezone: SafeZone;
}

export class SafeZoneBinder {
  public static bind(room: Room<MyRoomState>, view: SafeZoneView): void {
    const callbacks = Callbacks.get(room);
    let boundZone: SafeZone | null = null;

    const attachZoneListeners = (zone: SafeZone) => {
      if (!zone || boundZone === zone) return;
      boundZone = zone;

      view.initFromSnapshot(zone.x, zone.y, zone.Radius);
      view.changeNextZone(zone.nextX, zone.nextY, zone.targetRadius);
      view.changeTimer(zone.timer);

      callbacks.listen(zone, "x", (value: number) => {
        view.changePos(value, zone.y);
      });

      callbacks.listen(zone, "y", (value: number) => {
        view.changePos(zone.x, value);
      });

      callbacks.listen(zone, "Radius", (value: number) => {
        view.changeRadius(value);
      });

      callbacks.listen(zone, "nextX", (value: number) => {
        view.changeNextZone(value, zone.nextY, zone.targetRadius);
      });

      callbacks.listen(zone, "nextY", (value: number) => {
        view.changeNextZone(zone.nextX, value, zone.targetRadius);
      });

      callbacks.listen(zone, "targetRadius", (value: number) => {
        view.changeNextZone(zone.nextX, zone.nextY, value);
      });

      callbacks.listen(zone, "timer", (value: number) => {
        view.changeTimer(value);
      });

      callbacks.onChange(zone, () => {
        const nextState =
          zone.Radius > zone.targetRadius + 0.5
            ? SafeZoneState.SHRINKING
            : SafeZoneState.WAITING;
        view.changeState(nextState);
      });
    };

    // Nếu state / safeZone đã có sẵn khi bind
    if (room.state?.safeZone) {
      attachZoneListeners(room.state.safeZone);
    }

    // Nếu safeZone được gán hoặc thay thế sau đó
    if (room.state) {
      callbacks.listen(room.state, "safeZone", (zone: SafeZone) => {
        attachZoneListeners(zone);
      });
    }
  }
}