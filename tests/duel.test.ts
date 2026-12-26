import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DuelGame, RADIUS, WIDTH } from '../src/game/duel/DuelGame';
import { DuelControls } from '../src/game/duel/DuelControls';

const idle = { x: 0, y: 0, fire: false };
const fire = { ...idle, fire: true };
const up = { ...idle, y: -1 };
const right = { ...idle, x: 1 };

function playing() {
  const game = new DuelGame();
  game.start();
  game.advance(1.6, [idle, idle]);
  return game;
}

test('keyboard movement and fire are simultaneous and independent', () => {
  const game = playing();
  const input = new DuelControls();
  const [a, b] = game.players;
  const startX = a.x;
  const startY = b.y;
  for (const key of ['KeyD', 'ArrowUp', 'Space', 'Enter']) input.key(key, true);
  game.advance(0.25, input.read(false));
  assert.ok(a.x > startX && b.y < startY);
  assert.equal(a.y, startY);
  assert.equal(b.x, WIDTH - startX);
  assert.deepEqual(game.rockets.map(r => r.owner), [0, 1]);
  input.key('KeyD', false);
  input.key('Space', false);
  assert.deepEqual(input.read(false), [idle, { ...up, fire: true }]);
});

test('two sticks keep their sides across the midpoint and fire fingers release independently', () => {
  const input = new DuelControls();
  input.auto[0] = false;
  input.stick(11, 0, { x: 100, y: 100 });
  input.stick(12, 1, { x: 200, y: 100 });
  input.move(11, { x: 220, y: 100 });
  input.move(12, { x: 60, y: 100 });
  assert.deepEqual(input.read(false), [right, { ...fire, x: -1 }]);
  input.fire(13, 0);
  input.release(12);
  input.fire(14, 1);
  assert.deepEqual(input.read(false), [{ ...right, fire: true }, fire]);
  input.release(13);
  assert.deepEqual(input.read(false), [right, fire]);
  input.release(14);
  assert.deepEqual(input.read(true)[0], up);
  input.key('Enter', true);
  input.clear();
  assert.deepEqual(input.read(false), [idle, idle]);
  assert.equal(input.auto[0], false);
});

test('arena edges and cover stop players and rockets, even when the muzzle overlaps cover', () => {
  const game = playing();
  const [a, b] = game.players;
  game.advance(2, [up, up]);
  assert.equal(a.y, RADIUS);
  game.advance(0.6, [{ ...idle, y: 1 }, { ...idle, y: 1 }]);
  game.advance(1, [right, idle]);
  assert.equal(a.x, 244 - RADIUS);
  game.advance(0.2, [fire, idle]);
  assert.equal(game.rockets.length, 0);
  assert.equal(b.health, 100);
  assert.ok(game.blasts[0].x < 244);
});

test('a rocket keeps its launch heading and the target can dodge it', () => {
  const game = playing();
  game.advance(0.1, [fire, idle]);
  assert.equal(game.rockets.length, 1);
  assert.equal(game.players[1].health, 100);
  game.advance(1.5, [idle, up]);
  assert.equal(game.players[1].health, 100);
  assert.equal(game.rockets.length, 0);
  assert.ok(game.blasts[0].x > WIDTH - 10);
});

test('a near miss at a wall does splash damage, less than a direct hit', () => {
  const game = playing();
  game.players[1].x = WIDTH - RADIUS;
  game.advance(0.1, [fire, idle]);
  game.advance(0.3, [idle, up]);
  game.advance(1.1, [idle, idle]);
  assert.ok(game.players[1].health > 60 && game.players[1].health < 100);
});

test('a simultaneous knockout awards neither side a point and resets both players', () => {
  const game = playing();
  game.advance(3, [fire, fire]);
  assert.equal(game.phase.kind, 'round');
  assert.deepEqual(game.players.map(p => p.health), [0, 0]);
  assert.deepEqual(game.score, [0, 0]);
  game.advance(3.5, [idle, idle]);
  assert.equal(game.round, 2);
  assert.deepEqual(game.players.map(p => p.health), [100, 100]);
  assert.deepEqual(game.rockets, []);
  assert.deepEqual(game.blasts, []);
});

test('first to three ends the match and rematch clears the score', () => {
  const game = playing();
  for (let point = 1; point <= 3; point++) {
    game.advance(3, [idle, fire]);
    assert.deepEqual(game.score, [0, point]);
    game.advance(3.5, [idle, idle]);
  }
  assert.deepEqual(game.phase, { kind: 'match', winner: 1 });
  game.start();
  assert.equal(game.round, 1);
  assert.deepEqual(game.score, [0, 0]);
  assert.deepEqual(game.players.map(p => p.health), [100, 100]);
});

test('pause freezes movement and projectiles until explicit resume', () => {
  const game = playing();
  game.advance(0.1, [fire, idle]);
  game.pause();
  const x = game.rockets[0].x;
  game.advance(8, [right, up]);
  assert.equal(game.rockets[0].x, x);
  game.resume();
  game.advance(1.25, [idle, idle]);
  assert.equal(game.players[1].health, 60);
});

test('head-on movement stops both players at the same distance from the center', () => {
  const game = playing();
  game.advance(3, [right, { ...idle, x: -1 }]);
  assert.ok(Math.abs(game.players[0].x - (WIDTH / 2 - RADIUS)) < 1e-6);
  assert.ok(Math.abs(game.players[1].x - (WIDTH / 2 + RADIUS)) < 1e-6);
});

test('a quick fire tap lasts one frame and a stale key repeat cannot undo a blur', () => {
  const input = new DuelControls();
  input.fire(4, 0);
  input.release(4);
  assert.deepEqual(input.read(false), [fire, idle]);
  assert.deepEqual(input.read(false), [idle, idle]);
  input.key('KeyD', true);
  input.key('Enter', true);
  input.clear();
  input.key('KeyD', true, true);
  input.key('Enter', true, true);
  assert.deepEqual(input.read(false), [idle, idle]);
});

test('pausing between rounds also stops the next round starting', () => {
  const game = playing();
  game.advance(3, [fire, idle]);
  game.pause();
  game.advance(10, [idle, fire]);
  assert.equal(game.round, 1);
  game.resume();
  game.advance(4, [idle, idle]);
  assert.equal(game.round, 2);
  assert.deepEqual(game.score, [1, 0]);
});
