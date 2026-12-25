import { InputState } from '../types/GameTypes';

export class InputManager {
  // What is held right now
  private keys = { forward: false, backward: false, left: false, right: false };
  private held = { jump: false, fire: false, aim: false };
  private stick = { x: 0, z: 0 };

  // Presses that no frame has read yet. A tap can be over before the next frame.
  private tapped = { fire: false, jump: false };

  // What fingers dragged since the last frame. The mouse turns the view itself.
  private dragged = { x: 0, y: 0 };

  // Mouse and finger movement tracking for bullet time
  private lookDelta: { x: number; y: number } = { x: 0, y: 0 };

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
  public releaseAll = (): void => {
    this.stick = { x: 0, z: 0 };
    this.dragged = { x: 0, y: 0 };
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
    this.lookDelta.x += Math.abs(event.movementX);
    this.lookDelta.y += Math.abs(event.movementY);
  };

  public press(button: 'fire' | 'jump' | 'aim'): void {
    if (button !== 'aim') this.tapped[button] = true;
    this.held[button] = true;
  }

  public release(button: 'fire' | 'jump' | 'aim'): void {
    this.held[button] = false;
  }

  /** Point the stick, or let go of it with 0, 0. x is right, z is ahead. */
  public steer(x: number, z: number): void {
    this.stick = { x, z };
  }

  /** Turn the view by a drag in CSS pixels. */
  public look(x: number, y: number): void {
    this.dragged.x += x;
    this.dragged.y += y;
    this.lookDelta.x += Math.abs(x);
    this.lookDelta.y += Math.abs(y);
  }

  /** The stick wins over the keys. Of two opposite keys, back and right win. */
  private direction(): Pick<InputState, 'x' | 'z'> {
    if (this.stick.x || this.stick.z) return this.stick;
    const { forward, backward, left, right } = this.keys;
    return { x: right ? 1 : left ? -1 : 0, z: backward ? -1 : forward ? 1 : 0 };
  }

  public getInputState(): InputState {
    const { fire, jump } = this.tapped;
    this.tapped = { fire: false, jump: false };
    const { x: lookX, y: lookY } = this.dragged;
    this.dragged = { x: 0, y: 0 };
    return {
      ...this.direction(),
      lookX,
      lookY,
      fire: this.held.fire || fire,
      jump: this.held.jump || jump,
      aim: this.held.aim,
    };
  }

  // Check if player is providing any input (for bullet time)
  public isPlayerActive(): boolean {
    const { x, z } = this.direction();
    const hasMovement = x !== 0 || z !== 0;
    const hasLookMovement = this.lookDelta.x > 0.5 || this.lookDelta.y > 0.5;
    const hasFire = this.held.fire || this.tapped.fire;
    const hasJump = this.held.jump || this.tapped.jump;
    const hasAim = this.held.aim;

    // Reset look delta after checking
    this.lookDelta = { x: 0, y: 0 };

    return hasMovement || hasLookMovement || hasFire || hasJump || hasAim;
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
