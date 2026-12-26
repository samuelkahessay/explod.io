import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import * as THREE from 'three';
import { GAME_CONFIG } from '@/config/gameConfig';
import type { TouchInput } from '@/game/core/TouchInput';
import type { Game } from '@/game/core/Game';
import type { Player } from '@/game/entities/Player';
import { openPage } from './page';

const EYE = GAME_CONFIG.PLAYER.HEIGHT;

let page: ReturnType<typeof openPage>;
let game: Game;
let player: Player;
let touch: TouchInput;
let shots: number;

// Every test plays on a page without pointer lock, like an iPhone
beforeEach(() => {
  page = openPage({ pointerLock: false });
  ({ game, player } = page.newGame());
  ({ touch } = game);
  shots = 0;
  player.weapon.onProjectileFired = () => shots++;
  player.camera.position.set(-15, EYE, -8); // open floor on all sides
  player.camera.rotation.set(0, 0, 0);
  player.health = 1e6;
  game.begin();
});
afterEach(() => game.dispose());

const frame = () => page.advance(1 / 60);
const speedOfTime = () => game.getPerfStats().timeScale;
/** Where the player looks, in degrees to the right and up. */
function view() {
  const { x, y } = new THREE.Euler().setFromQuaternion(player.camera.quaternion, 'YXZ');
  return { right: -THREE.MathUtils.radToDeg(y), up: THREE.MathUtils.radToDeg(x) };
}
const near = (actual: number, expected: number, off = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= off, `${actual} is not ${expected}`);

test('the stick walks at full speed in the direction of the thumb, at any angle', () => {
  const from = player.camera.position.clone();
  for (const reach of [12, 56, 200]) {
    for (let angle = 0; angle < 360; angle += 22.5) {
      player.camera.position.copy(from);
      const [right, ahead] = [Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)];
      touch.down(1, 'stick', 100, 200);
      touch.move(1, 100 + reach * right, 200 - reach * ahead);
      page.advance(0.1);
      touch.up(1);
      const way = player.position.clone().sub(from);
      near(way.x, right * GAME_CONFIG.PLAYER.SPEED * 0.1);
      near(-way.z, ahead * GAME_CONFIG.PLAYER.SPEED * 0.1);
    }
  }
});

test('the stick rests in its dead zone and turns around on a short way', () => {
  const from = player.position.clone();
  touch.down(1, 'stick', 100, 200);
  touch.move(1, 107, 193);
  page.advance(0.1);
  assert.deepEqual(player.position, from);

  touch.move(1, 300, 200); // far to the right
  frame();
  const { x } = player.position;
  touch.move(1, 230, 200); // and 70 pixels back
  frame();
  assert.ok(player.position.x < x, 'walks left');
});

test('a swipe of 250 pixels turns the view by 120 degrees, and by less while zoomed', () => {
  touch.down(1, 'look', 400, 100);
  for (let x = 425; x <= 650; x += 25) {
    touch.move(1, x, 100);
    frame();
  }
  near(view().right, 120);
  touch.up(1);

  touch.down(2, 'aim', 700, 200);
  touch.up(2);
  page.advance(2);
  const { right } = view();
  touch.down(1, 'look', 600, 100);
  touch.move(1, 500, 100);
  frame();
  const { ADS_FOV, DEFAULT_FOV } = GAME_CONFIG.PLAYER;
  near(right - view().right, (48 * ADS_FOV) / DEFAULT_FOV, 0.05);
});

test('a finger looks as far up and down as the mouse', () => {
  const limits = [-1e5, 1e5].map((y) => {
    touch.down(1, 'look', 0, 0);
    touch.move(1, 0, y);
    frame();
    touch.up(1);
    return view().up;
  });
  near(limits[0], 90);
  near(limits[1], -90);
});

test('the trigger fires while it is held, and turns the view with a drag', () => {
  touch.down(1, 'fire', 800, 300);
  page.advance(1.5);
  assert.equal(shots, 3, 'at 0, 0.67 and 1.33 seconds');
  touch.move(1, 700, 250);
  frame();
  near(view().right, -48);
  near(view().up, 24);
  touch.up(1);
  page.advance(1);
  assert.equal(shots, 3);
});

test('a tap shorter than a frame fires one rocket and jumps once', () => {
  for (const [id, control] of [[1, 'fire'], [2, 'jump']] as const) {
    touch.down(id, control, 700, 300);
    touch.up(id);
  }
  let jumps = 0;
  let wasUp = false;
  touch.down(3, 'stick', 100, 200);
  touch.move(3, 100, 150); // walking keeps time at full speed
  for (let i = 0; i < 90; i++) {
    frame();
    const isUp = player.position.y > EYE;
    if (isUp && !wasUp) jumps++;
    wasUp = isUp;
  }
  assert.deepEqual([shots, jumps], [1, 1]);
});

test('three fingers walk, look and fire at once, and each lets go only of its own', () => {
  touch.down(1, 'stick', 100, 200);
  touch.down(2, 'look', 500, 100);
  touch.down(3, 'fire', 800, 300);
  touch.move(1, 100, 150);
  touch.move(2, 600, 100);
  frame();
  const { x, z } = player.position;
  assert.ok(z < -8, 'walks');
  near(view().right, 48);
  assert.equal(shots, 1);

  touch.up(2);
  touch.move(2, 900, 100);
  page.advance(0.7);
  near(view().right, 48);
  assert.ok(player.position.x > x, 'still walks');
  assert.equal(shots, 2, 'still fires');

  touch.up(1);
  const stopped = player.position.clone();
  page.advance(0.7);
  assert.deepEqual(player.position, stopped);
  assert.equal(shots, 3, 'still fires');
});

test('two fingers on one control hold it until both are gone', () => {
  touch.down(1, 'fire', 800, 300);
  touch.down(2, 'fire', 810, 310);
  touch.up(1);
  page.advance(0.7);
  assert.equal(shots, 2);
  touch.up(2);
  page.advance(1);
  assert.equal(shots, 2);

  // A second finger never takes the stick
  touch.down(3, 'stick', 100, 200);
  touch.down(4, 'stick', 50, 300);
  touch.move(3, 100, 150);
  touch.move(4, 50, 400);
  touch.up(4);
  frame();
  assert.ok(player.position.z < -8, 'follows the first thumb');
});

test('a thumb that rolls from jump on to the trigger does a rocket jump', () => {
  touch.down(1, 'look', 500, 100);
  touch.move(1, 500, 400); // down at the feet
  touch.up(1);
  frame();
  touch.down(2, 'jump', 700, 300);
  frame();
  touch.move(2, 730, 300, 'look');
  frame();
  assert.equal(shots, 0);
  touch.move(2, 760, 300, 'fire');
  let height = 0;
  for (let i = 0; i < 90; i++) {
    frame();
    height = Math.max(height, player.position.y - EYE);
  }
  assert.ok(height > 4, `${height} m, and a plain jump reaches 1.1 m`);
});

test('the aim button switches the zoom on and off', () => {
  const tap = () => {
    touch.down(1, 'aim', 700, 200);
    touch.up(1);
  };
  tap();
  assert.equal(touch.view.aim, true);
  page.advance(1);
  near(player.camera.fov, GAME_CONFIG.PLAYER.ADS_FOV, 0.1);
  tap();
  assert.equal(touch.view.aim, false);
  touch.down(2, 'fire', 800, 300); // keeps time at full speed
  page.advance(1);
  near(player.camera.fov, GAME_CONFIG.PLAYER.DEFAULT_FOV, 0.1);
});

test('time runs while a finger does something, and crawls while it rests', () => {
  const rest = () => {
    page.advance(2);
    near(speedOfTime(), 0.05);
  };
  touch.down(1, 'stick', 100, 200);
  touch.move(1, 105, 200);
  touch.down(2, 'look', 500, 100);
  rest();

  for (let x = 500; x < 560; x++) {
    touch.move(2, x, 100);
    frame();
  }
  assert.ok(speedOfTime() > 0.95, 'a finger that looks');
  rest();

  touch.move(1, 120, 200);
  page.advance(1);
  assert.ok(speedOfTime() > 0.95, 'a thumb that steers');
  touch.up(1);
  rest();

  for (const control of ['fire', 'jump', 'aim'] as const) {
    touch.down(3, control, 800, 300);
    page.advance(1);
    assert.ok(speedOfTime() > 0.95, control);
    touch.up(3);
    if (control === 'aim') touch.down(3, control, 800, 300);
    touch.up(3);
    rest();
  }
});

const ends: Record<string, () => void> = {
  'a pause': () => game.halt(),
  'a death': () => {
    player.takeDamage(1e6);
    frame();
  },
};
for (const [name, end] of Object.entries(ends)) {
  test(`${name} lets go of everything until the fingers land again`, () => {
    touch.down(1, 'stick', 100, 200);
    touch.move(1, 100, 150);
    touch.down(2, 'fire', 800, 300);
    touch.down(3, 'aim', 700, 200);
    touch.down(4, 'jump', 700, 300);
    end();
    assert.deepEqual(touch.view, { stick: null, fire: false, jump: false, aim: false });

    game.begin();
    shots = 0;
    const from = player.position.clone();
    const before = view();
    touch.move(1, 100, 100);
    touch.move(2, 700, 200);
    frame();
    touch.move(4, 800, 300, 'fire');
    page.advance(2);
    assert.deepEqual(player.position, from);
    assert.deepEqual(view(), before);
    assert.equal(shots, 0);
    near(speedOfTime(), 0.05);

    for (const id of [1, 2, 3, 4]) touch.up(id);
    touch.down(1, 'fire', 800, 300);
    frame();
    assert.equal(shots, 1);
  });
}

for (const fps of [30, 60, 120]) {
  test('a stationary player fires both taps a second apart at ' + fps + ' fps', () => {
    for (let tap = 0; tap < 2; tap++) {
      touch.down(1, 'fire', 800, 300);
      page.advance(0.1, fps);
      touch.up(1);
      page.advance(0.9, fps);
    }
    assert.equal(shots, 2);
    near(speedOfTime(), 0.05);
  });
}
