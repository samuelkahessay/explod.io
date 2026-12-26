import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createElement, type TouchEvent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useFingerTap } from '@/components/useFingerTap';

let button: ReturnType<typeof useFingerTap>;
let presses: number;

beforeEach(() => {
  presses = 0;
  const Button = () => {
    button = useFingerTap(() => { presses++; });
    return null;
  };
  renderToStaticMarkup(createElement(Button));
});

const finger = (identifier: number, clientX = 100, clientY = 50) => ({ identifier, clientX, clientY });
type Finger = ReturnType<typeof finger>;

/** Tells the button what changed on the glass. True if it keeps the browser from clicking. */
function send(handler: keyof typeof button, changedTouches: Finger[], targetTouches: Finger[] = [], cancelable = true) {
  let prevented = false;
  const event = { changedTouches, targetTouches, cancelable, preventDefault: () => { prevented = true; } };
  button[handler](event as unknown as TouchEvent);
  return prevented;
}

test('a tap presses the button once and leaves no click to the browser', () => {
  send('onTouchStart', [finger(1)], [finger(1)]);
  send('onTouchMove', [finger(1, 105, 53)]);
  assert.equal(presses, 0);
  assert.ok(send('onTouchEnd', [finger(1, 105, 53)]));
  assert.equal(presses, 1);
});

test('a finger beside the button changes nothing, even in the same event', () => {
  const beside = finger(0, 10, 400);
  send('onTouchStart', [finger(1), beside], [finger(1)]);
  send('onTouchMove', [finger(0, 90, 300), finger(1)]);
  send('onTouchEnd', [beside, finger(1)]);
  assert.equal(presses, 1);
});

test('two fingers on the button press it once', () => {
  send('onTouchStart', [finger(1)], [finger(1)]);
  send('onTouchStart', [finger(2, 140)], [finger(1), finger(2, 140)]);
  send('onTouchEnd', [finger(1)], [finger(2, 140)]);
  send('onTouchEnd', [finger(2, 140)]);
  assert.equal(presses, 1);
});

test('a swipe presses nothing, not even when it comes back', () => {
  send('onTouchStart', [finger(1)], [finger(1)]);
  assert.ok(send('onTouchEnd', [finger(1, 116)]));

  send('onTouchStart', [finger(2)], [finger(2)]);
  send('onTouchMove', [finger(2, 100, 90)]);
  send('onTouchMove', [finger(2)]);
  assert.ok(!send('onTouchEnd', [finger(2)], [], false), 'the page scrolls, so nothing can be prevented');
  assert.equal(presses, 0);
});

test('a finger that the browser takes away presses nothing', () => {
  send('onTouchStart', [finger(1)], [finger(1)]);
  send('onTouchCancel', [finger(1)]);
  send('onTouchEnd', [finger(1)]);
  assert.equal(presses, 0);
});
