import { InputState } from '../types/GameTypes';

export class InputManager {
  // What is held right now
  private inputState: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jump: false,
    fire: false,
    aim: false,
  };

  // Presses that no frame has read yet. A tap can be over before the next frame.
  private tapped = { fire: false, jump: false };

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
    this.tapped = { fire: false, jump: false };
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
    this.tapped = { fire: false, jump: false };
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
        if (!event.repeat) this.tapped.jump = true;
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
        this.inputState.jump = false;
        break;
    }
  };

  private onMouseDown = (event: MouseEvent): void => {
    // Without pointer lock the click belongs to a menu, not to the game
    if (!document.pointerLockElement) return;
    if (event.button === 0) {
      this.tapped.fire = true;
      this.inputState.fire = true;
    } else if (event.button === 2) {
      this.inputState.aim = true;
    }
  };

  private onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.inputState.fire = false;
    } else if (event.button === 2) {
      this.inputState.aim = false;
    }
  };

  private onMouseMove = (event: MouseEvent): void => {
    this.mouseDelta.x += Math.abs(event.movementX);
    this.mouseDelta.y += Math.abs(event.movementY);
  };

  public getInputState(): InputState {
    const { fire, jump } = this.tapped;
    this.tapped = { fire: false, jump: false };
    return {
      ...this.inputState,
      fire: this.inputState.fire || fire,
      jump: this.inputState.jump || jump,
    };
  }

  // Check if player is providing any input (for bullet time)
  public isPlayerActive(): boolean {
    const hasMovement =
      this.inputState.forward ||
      this.inputState.backward ||
      this.inputState.left ||
      this.inputState.right;
    const hasMouseMovement = this.mouseDelta.x > 0.5 || this.mouseDelta.y > 0.5;
    const hasFire = this.inputState.fire || this.tapped.fire;
    const hasJump = this.inputState.jump || this.tapped.jump;
    const hasAim = this.inputState.aim;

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
