/**
 * Gamepad API manager compatible with PC (Xbox, DualShock/DualSense, Switch Pro, XInput/DInput)
 * and Android Bluetooth / USB controllers (Chrome, Edge, Samsung Internet).
 */

export interface GamepadState {
  connected: boolean;
  name: string;
  // Analog axes after deadzone + curve (-1..1)
  moveX: number;
  moveY: number; // -1 = up/forward, +1 = down/backward
  lookX: number;
  lookY: number;
  // Held states
  jumpHeld: boolean;
  crouchHeld: boolean;
  mineHeld: boolean;
  placeHeld: boolean;
  sprintHeld: boolean;
  // Edge-triggered presses (true only on the frame pressed)
  jumpPressed: boolean;
  crouchPressed: boolean;
  minePressed: boolean;
  placePressed: boolean;
  inventoryPressed: boolean;
  pausePressed: boolean;
  sprintPressed: boolean;
  prevSlotPressed: boolean;
  nextSlotPressed: boolean;
  confirmPressed: boolean;
  backPressed: boolean;
  navUpPressed: boolean;
  navDownPressed: boolean;
  navLeftPressed: boolean;
  navRightPressed: boolean;
  flyTogglePressed: boolean;
}

const EMPTY_STATE: GamepadState = {
  connected: false,
  name: '',
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  jumpHeld: false,
  crouchHeld: false,
  mineHeld: false,
  placeHeld: false,
  sprintHeld: false,
  jumpPressed: false,
  crouchPressed: false,
  minePressed: false,
  placePressed: false,
  inventoryPressed: false,
  pausePressed: false,
  sprintPressed: false,
  prevSlotPressed: false,
  nextSlotPressed: false,
  confirmPressed: false,
  backPressed: false,
  navUpPressed: false,
  navDownPressed: false,
  navLeftPressed: false,
  navRightPressed: false,
  flyTogglePressed: false,
};

function isBtnActive(pad: Gamepad, index: number, threshold = 0.35): boolean {
  const btn = pad.buttons[index];
  if (!btn) return false;
  return btn.pressed || btn.value > threshold;
}

function applyRadialDeadzone(
  x: number,
  y: number,
  deadzone: number,
  curvePower = 1.0,
): { x: number; y: number } {
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) return { x: 0, y: 0 };
  const clampedMag = Math.min(1, mag);
  const rescaled = (clampedMag - deadzone) / (1 - deadzone);
  const curved = curvePower === 1.0 ? rescaled : Math.pow(rescaled, curvePower);
  const scale = curved / mag;
  return { x: x * scale, y: y * scale };
}

function formatPadName(rawId: string): string {
  if (!rawId) return 'Manette connectée';
  // Clean up verbose browser ID strings like "Xbox 360 Controller (XInput STANDARD GAMEPAD)"
  const cleaned = rawId.replace(/\s*\(.*?\)\s*/g, '').trim();
  if (cleaned.length === 0) return 'Manette connectée';
  return cleaned.length > 34 ? `${cleaned.slice(0, 31)}…` : cleaned;
}

export class GamepadManager {
  private prevButtons = new Map<string, boolean>();
  private activePadIndex: number | null = null;
  private connectedName = '';
  private isConnected = false;
  private navRepeatTimer = 0;
  private lastNavDir: 'up' | 'down' | 'left' | 'right' | null = null;

  constructor() {
    window.addEventListener('gamepadconnected', this.handleConnected);
    window.addEventListener('gamepaddisconnected', this.handleDisconnected);
  }

  private handleConnected = (e: GamepadEvent) => {
    this.activePadIndex = e.gamepad.index;
    this.isConnected = true;
    this.connectedName = formatPadName(e.gamepad.id);
  };

  private handleDisconnected = (e: GamepadEvent) => {
    if (this.activePadIndex === e.gamepad.index) {
      this.activePadIndex = null;
      this.isConnected = false;
      this.connectedName = '';
      this.prevButtons.clear();
    }
  };

  private findActiveGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    if (!pads) return null;

    if (this.activePadIndex !== null) {
      const current = pads[this.activePadIndex];
      if (current && current.connected) {
        return current;
      }
    }

    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) {
        this.activePadIndex = p.index;
        this.isConnected = true;
        this.connectedName = formatPadName(p.id);
        return p;
      }
    }

    if (this.isConnected) {
      this.isConnected = false;
      this.connectedName = '';
      this.activePadIndex = null;
      this.prevButtons.clear();
    }
    return null;
  }

  private edge(key: string, current: boolean): boolean {
    const prev = this.prevButtons.get(key) ?? false;
    this.prevButtons.set(key, current);
    return current && !prev;
  }

  public poll(dt: number): GamepadState {
    const pad = this.findActiveGamepad();
    if (!pad) return EMPTY_STATE;

    const isStandard = pad.mapping === 'standard';

    // Left stick (always axes 0, 1 on PC & Android)
    const rawMoveX = pad.axes[0] ?? 0;
    const rawMoveY = pad.axes[1] ?? 0;
    const move = applyRadialDeadzone(rawMoveX, rawMoveY, 0.16, 1.0);

    // Right stick (standard: axes 2, 3; some Android HID controllers map right stick to 2, 5 or 3, 4)
    let rawLookX = pad.axes[2] ?? 0;
    let rawLookY = pad.axes[3] ?? 0;
    if (!isStandard && pad.axes.length >= 6 && Math.abs(pad.axes[3] ?? 0) < 0.01 && Math.abs(pad.axes[4] ?? 0) > 0.12) {
      rawLookY = pad.axes[4] ?? 0;
    }
    // Quadratic blend gives fine micro-aim AND fast turn speed
    const look = applyRadialDeadzone(rawLookX, rawLookY, 0.16, 1.55);

    // Standard buttons (Xbox / PS / Switch / modern Android Bluetooth controllers)
    const btnA = isBtnActive(pad, 0); // Jump / Confirm
    const btnB = isBtnActive(pad, 1); // Crouch / Fly down / Back
    const btnX = isBtnActive(pad, 2); // Inventory / Craft
    const btnY = isBtnActive(pad, 3); // Fly toggle (Creative) / Inventory shortcut (Survival)
    const btnLB = isBtnActive(pad, 4); // Prev hotbar slot
    const btnRB = isBtnActive(pad, 5); // Next hotbar slot

    // Triggers (analog button value OR fallback axis for older Android HID pads)
    let btnLT = isBtnActive(pad, 6, 0.3);
    let btnRT = isBtnActive(pad, 7, 0.3);
    if (!isStandard && pad.buttons.length <= 7 && pad.axes.length >= 6) {
      if ((pad.axes[4] ?? -1) > 0.25) btnLT = true;
      if ((pad.axes[5] ?? -1) > 0.25) btnRT = true;
    }

    const btnSelect = isBtnActive(pad, 8); // Back / Share -> Inventory
    const btnStart = isBtnActive(pad, 9); // Start / Options -> Pause Menu
    const btnL3 = isBtnActive(pad, 10); // Left stick click -> Sprint toggle

    // D-Pad (standard buttons 12..15, OR Android hat-switch axes 6 & 7)
    let dpadUp = isBtnActive(pad, 12);
    let dpadDown = isBtnActive(pad, 13);
    let dpadLeft = isBtnActive(pad, 14);
    let dpadRight = isBtnActive(pad, 15);
    if (pad.axes.length >= 8) {
      if (pad.axes[7] < -0.5) dpadUp = true;
      if (pad.axes[7] > 0.5) dpadDown = true;
      if (pad.axes[6] < -0.5) dpadLeft = true;
      if (pad.axes[6] > 0.5) dpadRight = true;
    }

    // Also allow left stick for menu navigation with clean repeat delay
    const stickUp = move.y < -0.6;
    const stickDown = move.y > 0.6;
    const stickLeft = move.x < -0.6;
    const stickRight = move.x > 0.6;

    const rawNavUp = dpadUp || stickUp;
    const rawNavDown = dpadDown || stickDown;
    const rawNavLeft = dpadLeft || stickLeft;
    const rawNavRight = dpadRight || stickRight;

    const activeDir: 'up' | 'down' | 'left' | 'right' | null = rawNavUp
      ? 'up'
      : rawNavDown
        ? 'down'
        : rawNavLeft
          ? 'left'
          : rawNavRight
            ? 'right'
            : null;

    let navUpPressed = this.edge('navUp', rawNavUp);
    let navDownPressed = this.edge('navDown', rawNavDown);
    let navLeftPressed = this.edge('navLeft', rawNavLeft);
    let navRightPressed = this.edge('navRight', rawNavRight);

    if (activeDir) {
      if (activeDir !== this.lastNavDir) {
        this.lastNavDir = activeDir;
        this.navRepeatTimer = 0.36;
      } else {
        this.navRepeatTimer -= dt;
        if (this.navRepeatTimer <= 0) {
          this.navRepeatTimer = 0.14;
          if (activeDir === 'up') navUpPressed = true;
          else if (activeDir === 'down') navDownPressed = true;
          else if (activeDir === 'left') navLeftPressed = true;
          else if (activeDir === 'right') navRightPressed = true;
        }
      }
    } else {
      this.lastNavDir = null;
      this.navRepeatTimer = 0;
    }

    const dpadLeftEdge = this.edge('dpadLeft', dpadLeft);
    const dpadRightEdge = this.edge('dpadRight', dpadRight);
    const lbEdge = this.edge('lb', btnLB);
    const rbEdge = this.edge('rb', btnRB);

    return {
      connected: true,
      name: this.connectedName,
      moveX: move.x,
      moveY: move.y,
      lookX: look.x,
      lookY: look.y,
      jumpHeld: btnA,
      crouchHeld: btnB,
      mineHeld: btnRT,
      placeHeld: btnLT,
      sprintHeld: btnL3,
      jumpPressed: this.edge('jump', btnA),
      crouchPressed: this.edge('crouch', btnB),
      minePressed: this.edge('mine', btnRT),
      placePressed: this.edge('place', btnLT),
      inventoryPressed: this.edge('inv', btnX || btnSelect),
      pausePressed: this.edge('pause', btnStart),
      sprintPressed: this.edge('sprint', btnL3),
      prevSlotPressed: lbEdge || dpadLeftEdge,
      nextSlotPressed: rbEdge || dpadRightEdge,
      confirmPressed: this.edge('confirm', btnA),
      backPressed: this.edge('back', btnB),
      navUpPressed,
      navDownPressed,
      navLeftPressed,
      navRightPressed,
      flyTogglePressed: this.edge('flyToggle', btnY),
    };
  }

  public rumble(durationMs = 80, weakMagnitude = 0.25, strongMagnitude = 0.15) {
    const pad = this.findActiveGamepad();
    if (!pad) return;
    const actuator = pad.vibrationActuator as
      | {
          playEffect?: (
            type: string,
            params: {
              startDelay: number;
              duration: number;
              weakMagnitude: number;
              strongMagnitude: number;
            },
          ) => Promise<unknown>;
        }
      | undefined;
    if (actuator && typeof actuator.playEffect === 'function') {
      actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: Math.min(1, Math.max(0, weakMagnitude)),
          strongMagnitude: Math.min(1, Math.max(0, strongMagnitude)),
        })
        .catch(() => {
          // Ignore browsers/controllers without rumble support
        });
    }
  }

  public dispose() {
    window.removeEventListener('gamepadconnected', this.handleConnected);
    window.removeEventListener('gamepaddisconnected', this.handleDisconnected);
    this.prevButtons.clear();
  }
}
