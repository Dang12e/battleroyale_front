import { Input, Scene, Scenes, Types } from "phaser";
import { ActionFlag, addAction, PlayerInputType } from "../../../schemas/PlayerInput";
import { InputModule } from "../InputModle";
import { Room } from "@colyseus/sdk";
import type { AttackPrecheckResult } from "../../items/InventoryController";

export interface KeyboardInputHooks {
  getSelectedSlot?: () => number;
  isPointerOverUI?: (screenX: number, screenY: number) => boolean;
  precheckAttack?: () => AttackPrecheckResult;
  isServerAttackLocked?: () => boolean;
  onNotice?: (message: string, color?: string) => void;
}

export class KeyboardInput extends InputModule {
  private readonly scene: Scene;
  private readonly wasd: KeyboardKeys;
  private readonly cursors: Types.Input.Keyboard.CursorKeys | undefined;
  private readonly actionKeys: ActionKeys;
  private readonly hooks: KeyboardInputHooks;
  private pendingRoll = false;
  private lastMoveDir: { x: number; y: number } = { x: 1, y: 0 };
  private attackLockUntilMs = 0;

  private readonly onSpaceDown = () => {
    if (this.isAttackLocked()) return;
    this.pendingRoll = true;
  };

  private readonly onAttackKey = () => {
    this.triggerAttack();
  };

  private readonly onRespawnKey = () => {
    this.room.send("respawn");
  };

  private readonly onPointerDown = (pointer: Input.Pointer) => {
    if (!pointer.leftButtonDown()) return;
    if (this.hooks.isPointerOverUI?.(pointer.x, pointer.y)) return;
    this.triggerAttack();
  };

  constructor(
    scene: Scene,
    lastestInput: PlayerInputType,
    room: Room,
    hooks: KeyboardInputHooks = {}
  ) {
    super(scene, lastestInput, room);
    this.scene = scene;
    this.hooks = hooks;
    const input = scene.input;

    this.wasd = {
      keyA: input.keyboard?.addKey(Input.Keyboard.KeyCodes.A),
      keyD: input.keyboard?.addKey(Input.Keyboard.KeyCodes.D),
      keyS: input.keyboard?.addKey(Input.Keyboard.KeyCodes.S),
      keyW: input.keyboard?.addKey(Input.Keyboard.KeyCodes.W),
    };
    this.cursors = input.keyboard?.createCursorKeys();
    this.actionKeys = {
      keySpace: input.keyboard?.addKey(Input.Keyboard.KeyCodes.SPACE),
      keyShift: input.keyboard?.addKey(Input.Keyboard.KeyCodes.SHIFT),
      keyAttack: input.keyboard?.addKey(Input.Keyboard.KeyCodes.J),
      keyRespawn: input.keyboard?.addKey(Input.Keyboard.KeyCodes.R),
    };

    this.actionKeys.keySpace?.on("down", this.onSpaceDown);
    this.actionKeys.keyAttack?.on("down", this.onAttackKey);
    this.actionKeys.keyRespawn?.on("down", this.onRespawnKey);
    input.on("pointerdown", this.onPointerDown);

    // Nếu server từ chối đòn đánh (ví dụ hết stamina), mở khóa di chuyển ngay lập tức
    room.onMessage("error", () => {
      this.attackLockUntilMs = 0;
    });

    room.onMessage("state_exited:attack", () => {
      this.attackLockUntilMs = 0;
    });

    scene.events.once(Scenes.Events.SHUTDOWN, () => {
      this.destroy();
    });
  }

  private isAttackLocked(): boolean {
    if (performance.now() < this.attackLockUntilMs) return true;
    if (this.hooks.isServerAttackLocked?.()) return true;
    return false;
  }

  public update(): void {
    const lastestInput = this.lastestInput;
    lastestInput.selectedSlot = this.hooks.getSelectedSlot?.() ?? 0;

    // Khi đang ra đòn: đứng im hoàn toàn để khớp hitbox với server & mọi client khác
    if (this.isAttackLocked()) {
      this.pendingRoll = false;
      lastestInput.moveX = 0;
      lastestInput.moveY = 0;
      lastestInput.actions = ActionFlag.NONE;
      return;
    }

    let mx = 0;
    let my = 0;

    if (this.wasd.keyA?.isDown || this.cursors?.left.isDown) mx -= 1;
    if (this.wasd.keyD?.isDown || this.cursors?.right.isDown) mx += 1;
    if (this.wasd.keyS?.isDown || this.cursors?.down.isDown) my += 1;
    if (this.wasd.keyW?.isDown || this.cursors?.up.isDown) my -= 1;

    if (mx !== 0 || my !== 0) {
      this.lastMoveDir = { x: mx, y: my };
      lastestInput.actions = addAction(lastestInput.actions, ActionFlag.WALK);

      if (this.actionKeys.keyShift?.isDown) {
        lastestInput.actions = addAction(lastestInput.actions, ActionFlag.RUN);
      }
    }

    if (this.pendingRoll) {
      lastestInput.actions = addAction(lastestInput.actions, ActionFlag.ROLL);
      this.pendingRoll = false;
    }

    lastestInput.moveX = mx;
    lastestInput.moveY = my;
  }

  public triggerAttack(): void {
    const check = this.hooks.precheckAttack?.();
    if (check && !check.canAttack) {
      if (check.reason) {
        this.hooks.onNotice?.(check.reason, "#facc15");
      }
      return;
    }

    if (check && !check.isConsumable && check.lockDurationMs > 0) {
      this.attackLockUntilMs = performance.now() + check.lockDurationMs;
    }

    this.room.send("attack", {
      dirX: this.lastMoveDir.x,
      dirY: this.lastMoveDir.y,
      selectedSlot: this.hooks.getSelectedSlot?.() ?? 0,
    });
  }

  public destroy(): void {
    this.actionKeys.keySpace?.off("down", this.onSpaceDown);
    this.actionKeys.keyAttack?.off("down", this.onAttackKey);
    this.actionKeys.keyRespawn?.off("down", this.onRespawnKey);
    this.scene.input.off("pointerdown", this.onPointerDown);
  }
}

interface KeyboardKeys {
  keyW: Input.Keyboard.Key | undefined;
  keyA: Input.Keyboard.Key | undefined;
  keyS: Input.Keyboard.Key | undefined;
  keyD: Input.Keyboard.Key | undefined;
}

interface ActionKeys {
  keySpace: Input.Keyboard.Key | undefined;
  keyShift: Input.Keyboard.Key | undefined;
  keyAttack: Input.Keyboard.Key | undefined;
  keyRespawn: Input.Keyboard.Key | undefined;
}
