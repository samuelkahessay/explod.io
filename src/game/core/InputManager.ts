import { InputState } from '../types/GameTypes';

export class InputManager {
  // What is held right now
  private keys = { forward: false, backward: false, left: false, right: false };
  private held = { jump: false, fire: false, aim: false };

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
    window.addEventListener('blur', this.releaseAll);
  }

  // Keys and buttons released in another window or tab are never reported here,
  // and nothing pressed before a pause or a death may still count after it
  private releaseAll = (): void => {
    this.tapped = { fire: false, jump: false };
    this.keys = { forward: false, backward: false, left: false, right: false };
    this.held = { jump: false, fire: false, aim: false };
  };

  private onPointerLockChange = (): void => {
    if (!document.pointerLockElement) this.releaseAll();
  };

  private onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    switch (event.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.keys.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.keys.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.keys.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.keys.right = true;
        break;
      case 'Space':
        // Without pointer lock Space presses a menu button
        if (!document.pointerLockElement) break;
        if (!event.repeat) this.tapped.jump = true;
        this.held.jump = true;
        break;
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    switch (event.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.keys.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.keys.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.keys.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.keys.right = false;
        break;
      case 'Space':
        this.held.jump = false;
        break;
    }
  };

  private onMouseDown = (event: MouseEvent): void => {
    // Without pointer lock the click belongs to a menu, not to the game
    if (!document.pointerLockElement) return;
    if (event.button === 0) {
      this.tapped.fire = true;
      this.held.fire = true;
    } else if (event.button === 2) {
      this.held.aim = true;
    }
  };

  private onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.held.fire = false;
    } else if (event.button === 2) {
      this.held.aim = false;
    }
  };

  private onMouseMove = (event: MouseEvent): void => {
    this.mouseDelta.x += Math.abs(event.movementX);
    this.mouseDelta.y += Math.abs(event.movementY);
  };

  /** Of two opposite keys, back and right win. */
  private direction(): Pick<InputState, 'x' | 'z'> {
    const { forward, backward, left, right } = this.keys;
    return { x: right ? 1 : left ? -1 : 0, z: backward ? -1 : forward ? 1 : 0 };
  }

  public getInputState(): InputState {
    const { fire, jump } = this.tapped;
    this.tapped = { fire: false, jump: false };
    return {
      ...this.direction(),
      fire: this.held.fire || fire,
      jump: this.held.jump || jump,
      aim: this.held.aim,
    };
  }

  // Check if player is providing any input (for bullet time)
  public isPlayerActive(): boolean {
    const { x, z } = this.direction();
    const hasMovement = x !== 0 || z !== 0;
    const hasMouseMovement = this.mouseDelta.x > 0.5 || this.mouseDelta.y > 0.5;
    const hasFire = this.held.fire || this.tapped.fire;
    const hasJump = this.held.jump || this.tapped.jump;
    const hasAim = this.held.aim;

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
    window.removeEventListener('blur', this.releaseAll);
  }
}
