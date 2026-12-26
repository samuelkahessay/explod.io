import { GAME_CONFIG } from '@/config/gameConfig';
import { InputManager } from './InputManager';

/** What a finger can land on. */
export type TouchControl = 'stick' | 'look' | 'fire' | 'jump' | 'aim';

interface Point {
  x: number;
  y: number;
}

/** What the controls show. A new object whenever that changes. */
export interface TouchView {
  stick: { center: Point; thumb: Point } | null;
  fire: boolean;
  jump: boolean;
  aim: boolean;
}

const { STICK_RADIUS, STICK_DEAD_ZONE } = GAME_CONFIG.TOUCH;

/**
 * Turns fingers into input. A finger owns the control it lands on until it
 * lifts, wherever it goes, so no finger can let go of what another one holds.
 */
export class TouchInput {
  private fingers = new Map<number, Point & { control: TouchControl }>();
  private center: Point = { x: 0, y: 0 };
  private aiming = false;

  public view: TouchView = { stick: null, fire: false, jump: false, aim: false };

  constructor(private readonly input: InputManager) {}

  public down(id: number, control: TouchControl, x: number, y: number): void {
    // The stick follows one thumb
    if (control === 'stick' && this.holder('stick')) return;

    this.fingers.set(id, { control, x, y });
    if (control === 'stick') this.center = { x, y };
    if (control === 'fire' || control === 'jump') this.input.press(control);
    if (control === 'aim') {
      this.aiming = !this.aiming;
      if (this.aiming) this.input.press('aim');
      else this.input.release('aim');
    }
    this.updateView();
  }

  /** @param over - The control under the finger right now, if there is one */
  public move(id: number, x: number, y: number, over?: TouchControl): void {
    const finger = this.fingers.get(id);
    if (!finger) return;

    if (finger.control === 'jump' && over === 'fire') {
      // The thumb rolls on to the trigger, which makes a rocket jump
      this.up(id);
      this.down(id, 'fire', x, y);
      return;
    }
    if (finger.control === 'look' || finger.control === 'fire') {
      this.input.look(x - finger.x, y - finger.y);
    }
    finger.x = x;
    finger.y = y;
    if (finger.control === 'stick') {
      this.steer(finger);
      this.updateView();
    }
  }

  /** The finger is gone, whether it lifted or the system took it. */
  public up(id: number): void {
    const control = this.fingers.get(id)?.control;
    if (!control) return;

    this.fingers.delete(id);
    if (control === 'stick') this.input.steer(0, 0);
    if ((control === 'fire' || control === 'jump') && !this.holder(control)) {
      this.input.release(control);
    }
    this.updateView();
  }

  /** Forget every finger. One that stays on the glass has to land again. */
  public releaseAll(): void {
    this.fingers.clear();
    this.aiming = false;
    this.input.releaseAll();
    this.updateView();
  }

  private holder(control: TouchControl) {
    return [...this.fingers.values()].find((finger) => finger.control === control);
  }

  private steer(thumb: Point): void {
    const x = thumb.x - this.center.x;
    const y = thumb.y - this.center.y;
    const distance = Math.hypot(x, y);
    if (distance <= STICK_DEAD_ZONE) {
      this.input.steer(0, 0);
      return;
    }
    this.input.steer(x / distance, -y / distance);

    // Trail behind a thumb that goes further, so turning around stays short
    const excess = Math.max(0, distance - STICK_RADIUS) / distance;
    this.center = { x: this.center.x + x * excess, y: this.center.y + y * excess };
  }

  private updateView(): void {
    const thumb = this.holder('stick');
    this.view = {
      stick: thumb ? { center: this.center, thumb: { x: thumb.x, y: thumb.y } } : null,
      fire: !!this.holder('fire'),
      jump: !!this.holder('jump'),
      aim: this.aiming,
    };
  }
}
