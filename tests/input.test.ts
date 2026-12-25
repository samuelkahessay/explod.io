import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { InputManager } from '@/game/core/InputManager';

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

test('a held button keeps firing until it is released', () => {
  send('mousedown', { button: 0 });
  assert.equal(input.getInputState().fire, true);
  assert.equal(input.getInputState().fire, true);
  send('mouseup', { button: 0 });
  input.getInputState();
  assert.equal(input.getInputState().fire, false);
});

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

test('losing focus releases every key and button', () => {
  send('keydown', { code: 'KeyW' });
  send('mousedown', { button: 0 });
  send('mousedown', { button: 2 });
  window.dispatchEvent(new Event('blur'));
  assert.equal(input.isPlayerActive(), false);
  assert.ok(Object.values(input.getInputState()).every((held) => !held));
});
