import { InputState } from '../types/GameTypes';

export class InputManager {
  private inputState: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jump: false,
    fire: false,
    aim: false,
  };

  private firePressed: boolean = false;
  private jumpPressed: boolean = false;
  private aimPressed: boolean = false;

  // Mouse movement tracking for bullet time
  private mouseDelta: { x: number; y: number } = { x: 0, y: 0 };

  constructor() {
    this.setupListeners();
  }

  private setupListeners(): void {
    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousedown', this.onMouseDown);
    document.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('blur', this.onBlur);
  }

  // Keys and buttons released in another window or tab are never reported here
  private onBlur = (): void => {
    this.firePressed = this.jumpPressed = this.aimPressed = false;
    this.inputState = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      jump: false,
      fire: false,
      aim: false,
    };
  };

  // A tap that no frame has read yet must not go off after a pause or a retry
  private onPointerLockChange = (): void => {
    if (document.pointerLockElement) return;
    this.inputState.fire = false;
    this.inputState.jump = false;
  };

  private onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    switch (event.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.inputState.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.inputState.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.inputState.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.inputState.right = true;
        break;
      case 'Space':
        // Without pointer lock Space presses a menu button
        if (!document.pointerLockElement) break;
        this.jumpPressed = true;
        this.inputState.jump = true;
        break;
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    switch (event.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.inputState.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.inputState.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.inputState.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.inputState.right = false;
        break;
      case 'Space':
        this.jumpPressed = false;
        break;
    }
  };

  private onMouseDown = (event: MouseEvent): void => {
    // Without pointer lock the click belongs to a menu, not to the game
    if (!document.pointerLockElement) return;
    if (event.button === 0) {
      this.firePressed = true;
      this.inputState.fire = true;
    } else if (event.button === 2) {
      this.aimPressed = true;
      this.inputState.aim = true;
    }
  };

  private onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.firePressed = false;
    } else if (event.button === 2) {
      this.aimPressed = false;
      this.inputState.aim = false;
    }
  };

  private onMouseMove = (event: MouseEvent): void => {
    this.mouseDelta.x += Math.abs(event.movementX);
    this.mouseDelta.y += Math.abs(event.movementY);
  };

  public getInputState(): InputState {
    const state = { ...this.inputState };
    // Reset fire and jump after reading, but keep them true if still pressed.
    // Clearing them on release would lose a tap shorter than one frame.
    if (!this.firePressed) {
      this.inputState.fire = false;
    }
    if (!this.jumpPressed) {
      this.inputState.jump = false;
    }
    return state;
  }

  public consumeFire(): boolean {
    if (this.inputState.fire) {
      this.inputState.fire = false;
      return true;
    }
    return false;
  }

  // Check if player is providing any input (for bullet time)
  public isPlayerActive(): boolean {
    const hasMovement =
      this.inputState.forward ||
      this.inputState.backward ||
      this.inputState.left ||
      this.inputState.right;
    const hasMouseMovement = this.mouseDelta.x > 0.5 || this.mouseDelta.y > 0.5;
    const hasFire = this.inputState.fire || this.firePressed;
    const hasJump = this.inputState.jump;
    const hasAim = this.inputState.aim || this.aimPressed;

    // Reset mouse delta after checking
    this.mouseDelta = { x: 0, y: 0 };

    return hasMovement || hasMouseMovement || hasFire || hasJump || hasAim;
  }

  public dispose(): void {
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousedown', this.onMouseDown);
    document.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('blur', this.onBlur);
  }
}
