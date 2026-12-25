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
