import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as THREE from 'three';
import { InputManager } from '@/game/core/InputManager';
import { Player } from '@/game/entities/Player';

let page: EventTarget & { pointerLockElement: object | null };
let input: InputManager;

const send = (type: string, detail: object) => page.dispatchEvent(Object.assign(new Event(type), detail));

beforeEach(() => {
  page = Object.assign(new EventTarget(), { pointerLockElement: {} });
  Object.assign(globalThis, { document: page, window: new EventTarget() });
  input = new InputManager();
});

test('a tap shorter than one frame still fires and jumps, once', () => {
  send('mousedown', { button: 0 });
  send('mouseup', { button: 0 });
  send('keydown', { code: 'Space' });
  send('keyup', { code: 'Space' });

  const first = input.getInputState();
  assert.deepEqual([first.fire, first.jump], [true, true]);
  const next = input.getInputState();
  assert.deepEqual([next.fire, next.jump], [false, false]);
});

test('a held button counts until it is released, and not once more', () => {
  send('mousedown', { button: 0 });
  assert.equal(input.getInputState().fire, true);
  assert.equal(input.getInputState().fire, true);
  send('mouseup', { button: 0 });
  assert.equal(input.getInputState().fire, false);

  send('keydown', { code: 'Space' });
  assert.equal(input.getInputState().jump, true);
  send('keydown', { code: 'Space', repeat: true });
  assert.equal(input.getInputState().jump, true);
  send('keydown', { code: 'Space', repeat: true });
  send('keyup', { code: 'Space' });
  assert.equal(input.getInputState().jump, false);
});

for (const held of [0, 5, 12, 25]) {
  test(`a tap of ${held} ms fires one rocket and jumps once`, () => {
    // Start the tap at different moments between two frames
    for (let start = 1; start < 1000 / 60; start += 3) {
      const element = { ownerDocument: new EventTarget(), addEventListener() {} };
      const player = new Player(new THREE.Scene(), new THREE.PerspectiveCamera(), element as unknown as HTMLElement);
      let shots = 0;
      player.weapon.onProjectileFired = () => shots++;
      const events: [number, string][] = [[start, 'down'], [start + held, 'up']];
      let jumps = 0;
      let wasUp = false;
      for (let frame = 1; frame <= 90; frame++) {
        while (events.length && events[0][0] <= (frame * 1000) / 60) {
          const [, half] = events.shift()!;
          send(`mouse${half}`, { button: 0 });
          send(`key${half}`, { code: 'Space' });
        }
        player.processInput(input.getInputState());
        player.update(1 / 60);
        const isUp = player.position.y > 1.8;
        if (isUp && !wasUp) jumps++;
        wasUp = isUp;
      }
      assert.deepEqual([shots, jumps], [1, 1], `tap started ${start} ms after a frame`);
    }
  });
}

const directions: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  'KeyW KeyD': [1, 1],
  'KeyS KeyA': [-1, -1],
  'KeyW KeyS': [0, -1],
  'KeyA KeyD': [1, 0],
};
for (const [keys, direction] of Object.entries(directions)) {
  test(`${keys} steers to ${direction}`, () => {
    for (const code of keys.split(' ')) send('keydown', { code });
    const { x, z } = input.getInputState();
    assert.deepEqual([x, z], direction);
    assert.equal(input.isPlayerActive(), true);
    for (const code of keys.split(' ')) send('keyup', { code });
    assert.equal(input.isPlayerActive(), false);
  });
}

test('a click or Space on a menu does not reach the game', () => {
  page.pointerLockElement = null;
  send('mousedown', { button: 0 });
  send('mouseup', { button: 0 });
  send('keydown', { code: 'Space' });
  send('keyup', { code: 'Space' });
  page.pointerLockElement = {};
  const { fire, jump } = input.getInputState();
  assert.deepEqual([fire, jump], [false, false]);
});

test('a tap just before a pause does not go off on resume', () => {
  send('mousedown', { button: 0 });
  send('mouseup', { button: 0 });
  page.pointerLockElement = null;
  send('pointerlockchange', {});
  page.pointerLockElement = {};
  assert.equal(input.getInputState().fire, false);
});

const losses: Record<string, () => void> = {
  focus: () => window.dispatchEvent(new Event('blur')),
  'pointer lock': () => {
    page.pointerLockElement = null;
    send('pointerlockchange', {});
    page.pointerLockElement = {};
    send('pointerlockchange', {});
  },
};
for (const [name, lose] of Object.entries(losses)) {
  test(`losing ${name} releases every key and button`, () => {
    send('keydown', { code: 'KeyW' });
    send('keydown', { code: 'Space' });
    send('mousedown', { button: 0 });
    send('mousedown', { button: 2 });
    assert.equal(input.isPlayerActive(), true);
    lose();
    assert.equal(input.isPlayerActive(), false, 'bullet time can start');
    assert.ok(Object.values(input.getInputState()).every((held) => !held));
  });
}
