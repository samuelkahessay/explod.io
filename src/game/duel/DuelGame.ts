export type Side = 0 | 1;
export type Point = { x: number; y: number };
export type Command = Point & { fire: boolean };
export type Rocket = Point & { owner: Side; vx: number; vy: number; age: number };
export type Blast = Point & { owner: Side; damage: number; age: number };

type Active =
  | { kind: 'countdown'; remaining: number }
  | { kind: 'playing' }
  | { kind: 'round'; winner: Side | null; remaining: number };
export type Phase =
  | { kind: 'ready' }
  | Active
  | { kind: 'paused'; resume: Active }
  | { kind: 'match'; winner: Side };

export const SIDES: readonly Side[] = [0, 1];
export const WIDTH = 960;
export const HEIGHT = 540;
export const RADIUS = 21;
export const BLAST_RADIUS = 105;
export const RELOAD = 0.64;
export const TARGET = 3;
export const COVER = [92, 334].flatMap(y => [244, 636].map(x => ({ x, y, w: 80, h: 114 })))
  .concat([46, 444].map(y => ({ x: 426, y, w: 108, h: 50 })));

const SHOT_RADIUS = 6;
const ROCKET_SPEED = 580;
const STEP = Math.min(1 / 120, SHOT_RADIUS / ROCKET_SPEED);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function spawn(x: number) {
  return { x, y: HEIGHT / 2, health: 100, cooldown: 0, hit: 0 };
}

function fighters() {
  return [spawn(112), spawn(WIDTH - 112)];
}

function distanceToCover(p: Point, wall: typeof COVER[number]) {
  return {
    x: p.x - clamp(p.x, wall.x, wall.x + wall.w),
    y: p.y - clamp(p.y, wall.y, wall.y + wall.h),
  };
}

function constrain(p: Point) {
  p.x = clamp(p.x, RADIUS, WIDTH - RADIUS);
  p.y = clamp(p.y, RADIUS, HEIGHT - RADIUS);
  for (const wall of COVER) {
    const d = distanceToCover(p, wall);
    const length = Math.hypot(d.x, d.y);
    if (length > 0 && length < RADIUS) {
      p.x += d.x * (RADIUS / length - 1);
      p.y += d.y * (RADIUS / length - 1);
    }
  }
}

function impact(shot: Rocket, enemy: Point) {
  if (shot.x <= SHOT_RADIUS || shot.x >= WIDTH - SHOT_RADIUS ||
      shot.y <= SHOT_RADIUS || shot.y >= HEIGHT - SHOT_RADIUS ||
      Math.hypot(enemy.x - shot.x, enemy.y - shot.y) <= RADIUS + SHOT_RADIUS) return true;
  return COVER.some(wall => {
    const d = distanceToCover(shot, wall);
    return Math.hypot(d.x, d.y) <= SHOT_RADIUS;
  });
}

export class DuelGame {
  phase: Phase = { kind: 'ready' };
  players = fighters();
  score = [0, 0];
  round = 1;
  rockets: Rocket[] = [];
  blasts: Blast[] = [];
  private bank = 0;

  start() {
    if (this.phase.kind !== 'ready' && this.phase.kind !== 'match') return;
    this.score = [0, 0];
    this.round = 1;
    this.bank = 0;
    this.newRound();
  }

  private newRound() {
    this.players = fighters();
    this.rockets = [];
    this.blasts = [];
    this.phase = { kind: 'countdown', remaining: 1.5 };
  }

  pause() {
    if (this.phase.kind === 'playing' || this.phase.kind === 'countdown' || this.phase.kind === 'round') {
      this.phase = { kind: 'paused', resume: this.phase };
    }
  }

  resume() {
    if (this.phase.kind === 'paused') this.phase = this.phase.resume;
  }

  advance(seconds: number, commands: readonly [Command, Command]) {
    if (this.phase.kind === 'ready' || this.phase.kind === 'paused') return;
    this.bank += seconds;
    while (this.bank + 1e-10 >= STEP) {
      this.bank -= STEP;
      this.step(commands);
    }
  }

  private step(commands: readonly [Command, Command]) {
    for (const p of this.players) {
      p.hit = Math.max(0, p.hit - STEP);
      p.cooldown = Math.max(0, p.cooldown - STEP);
    }
    for (const b of this.blasts) b.age += STEP;
    while (this.blasts.length && this.blasts[0].age > 0.65) this.blasts.shift();

    if (this.phase.kind === 'round') {
      if ((this.phase.remaining -= STEP) < 1e-9) {
        this.round++;
        this.newRound();
      }
      return;
    }
    if (this.phase.kind === 'countdown') {
      if ((this.phase.remaining -= STEP) < 1e-9) this.phase = { kind: 'playing' };
      return;
    }
    if (this.phase.kind !== 'playing') return;

    for (const side of SIDES) {
      const { x, y } = commands[side];
      const speed = 224 * STEP / Math.max(1, Math.hypot(x, y));
      const p = this.players[side];
      p.x += x * speed;
      p.y += y * speed;
      constrain(p);
    }

    const [a, b] = this.players;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.hypot(dx, dy);
    const nx = distance ? dx / distance : 1;
    const ny = distance ? dy / distance : 0;
    const overlap = 2 * RADIUS - distance;
    if (overlap > 0) {
      a.x -= nx * overlap / 2;
      a.y -= ny * overlap / 2;
      b.x += nx * overlap / 2;
      b.y += ny * overlap / 2;
      constrain(a);
      constrain(b);
    }

    for (const side of SIDES) {
      const p = this.players[side];
      if (!commands[side].fire || p.cooldown > 0) continue;
      p.cooldown = RELOAD;
      const speed = side === 0 ? ROCKET_SPEED : -ROCKET_SPEED;
      this.rockets.push({ x: p.x, y: p.y, owner: side, vx: nx * speed, vy: ny * speed, age: 0 });
    }

    this.resolveRockets();
    if (a.health && b.health) return;
    this.rockets = [];
    const winner = a.health ? 0 : b.health ? 1 : null;
    if (winner !== null && ++this.score[winner] === TARGET) {
      this.phase = { kind: 'match', winner };
    } else {
      this.phase = { kind: 'round', winner, remaining: 2 };
    }
  }

  private resolveRockets() {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const shot = this.rockets[i];
      shot.age += STEP;
      shot.x += shot.vx * STEP;
      shot.y += shot.vy * STEP;
      const enemy = this.players[1 - shot.owner];
      if (!impact(shot, enemy)) continue;
      const range = Math.hypot(enemy.x - shot.x, enemy.y - shot.y);
      const damage = Math.round(40 * clamp((BLAST_RADIUS - range) / (BLAST_RADIUS - 28), 0, 1));
      enemy.health = Math.max(0, enemy.health - damage);
      if (damage) enemy.hit = 0.22;
      this.blasts.push({ x: shot.x, y: shot.y, owner: shot.owner, damage, age: 0 });
      this.rockets.splice(i, 1);
    }
  }
}
