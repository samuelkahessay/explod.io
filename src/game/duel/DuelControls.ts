import type { Command, Point, Side } from './DuelGame';

const keys = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', shot: 'Space' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', shot: 'Enter' },
];
const gameKeys = new Set(keys.flatMap(key => Object.values(key)));
export const STICK_RADIUS = 38;
type Stick = { id: number; origin: Point; offset: Point };

export class DuelControls {
  private held = new Set<string>();
  private triggers = new Map<number, Side>();
  private tapped = [false, false];
  readonly sticks: [Stick | null, Stick | null] = [null, null];
  readonly auto = [true, true];

  key(code: string, down: boolean, repeat = false) {
    if (!gameKeys.has(code)) return false;
    if (repeat) return true;
    if (down) {
      this.held.add(code);
      if (code === 'Space' || code === 'Enter') this.tapped[code === 'Space' ? 0 : 1] = true;
    } else {
      this.held.delete(code);
    }
    return true;
  }

  stick(id: number, side: Side, origin: Point) {
    if (!this.sticks[side]) this.sticks[side] = { id, origin, offset: { x: 0, y: 0 } };
  }

  move(id: number, point: Point) {
    const stick = this.sticks.find(s => s?.id === id);
    if (!stick) return;
    const dx = point.x - stick.origin.x;
    const dy = point.y - stick.origin.y;
    const scale = Math.max(STICK_RADIUS, Math.hypot(dx, dy));
    stick.offset = { x: dx / scale, y: dy / scale };
  }

  fire(id: number, side: Side) {
    this.triggers.set(id, side);
    this.tapped[side] = true;
  }

  release(id: number) {
    this.triggers.delete(id);
    if (this.sticks[0]?.id === id) this.sticks[0] = null;
    if (this.sticks[1]?.id === id) this.sticks[1] = null;
  }

  clear() {
    this.held.clear();
    this.triggers.clear();
    this.tapped.fill(false);
    this.sticks.fill(null);
  }

  read(rotated: boolean): [Command, Command] {
    const command = (side: Side) => {
      const { up, down, left, right, shot } = keys[side];
      const stick = this.sticks[side];
      const x = stick ? stick.offset.x : Number(this.held.has(right)) - Number(this.held.has(left));
      const y = stick ? stick.offset.y : Number(this.held.has(down)) - Number(this.held.has(up));
      const fire = this.held.has(shot) || this.tapped[side] ||
        (stick !== null && this.auto[side]) || Array.from(this.triggers.values()).includes(side);
      this.tapped[side] = false;
      return rotated ? { x: y, y: -x, fire } : { x, y, fire };
    };
    return [command(0), command(1)];
  }
}
