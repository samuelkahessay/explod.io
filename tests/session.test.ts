import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPage } from './page';

test('a round starts, pauses, resumes, ends and starts again without pointer lock', () => {
  const page = openPage({ pointerLock: false });
  const { game, player } = page.newGame();
  const clock = () => game.getState().timeElapsed;

  page.advance(0.5);
  assert.equal(clock(), 0, 'waits for the start');

  game.begin();
  page.advance(0.5);
  const paused = clock();
  assert.ok(paused > 0, 'runs');

  game.halt();
  game.halt();
  page.advance(0.5);
  assert.equal(clock(), paused, 'stands still');

  game.begin();
  page.advance(0.5);
  assert.ok(clock() > paused, 'goes on');

  player.takeDamage(1e6);
  page.advance(1 / 60);
  assert.equal(game.getState().isRunning, false, 'ends');

  game.begin();
  page.advance(1 / 60);
  const { isRunning, playerHealth, timeElapsed } = game.getState();
  assert.deepEqual([isRunning, playerHealth], [true, player.maxHealth]);
  assert.ok(timeElapsed < 0.1, 'starts from zero');
  game.dispose();
});

test('a death gives the mouse back', () => {
  const page = openPage();
  const { game, player } = page.newGame();
  page.lock();
  game.begin();
  page.advance(0.1);
  player.takeDamage(1e6);
  page.advance(1 / 60);
  assert.equal(document.pointerLockElement, null);
  game.dispose();
});

test('the mouse plays as before', () => {
  const page = openPage();
  const { game, player } = page.newGame();
  let shots = 0;
  player.weapon.onProjectileFired = () => shots++;
  player.camera.position.set(-15, 1.8, -8); // open floor on all sides
  player.camera.rotation.set(0, 0, 0);
  const from = player.camera.position.clone();
  page.lock();
  game.begin();
  page.send('mousemove', { movementX: 100, movementY: -50 });
  page.send('keydown', { code: 'KeyW' });
  page.send('mousedown', { button: 0 });
  page.advance(0.1);

  const { x, y } = player.camera.rotation.clone().reorder('YXZ');
  assert.deepEqual([x.toFixed(6), y.toFixed(6)], ['0.100000', '-0.200000']);
  const way = player.position.clone().sub(from);
  assert.equal(way.length().toFixed(3), '1.000');
  assert.equal(Math.atan2(way.x, -way.z).toFixed(3), '0.200', 'walks where it looks');
  assert.equal(shots, 1);
  game.dispose();
});
