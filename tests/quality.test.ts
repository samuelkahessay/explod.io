import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPage } from './page';

/** A round on a phone whose frame rate follows from what the game still draws. */
function phone(rate: (picture: string, second: number) => number, { withTouch = true } = {}) {
  const page = openPage();
  window.devicePixelRatio = 3;
  const { game } = page.newGame();
  const picture = () => {
    const { pixelRatio, shadows, postProcessing } = game.getPerfStats();
    return [pixelRatio, shadows && 'shadows', postProcessing && 'bloom'].filter(Boolean).join(' ');
  };
  const seen = [picture()];
  game.begin(withTouch);
  return {
    game,
    page,
    seen,
    play: (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) {
        page.advance(0.1, rate(picture(), i / 10));
        if (seen.at(-1) !== picture()) seen.push(picture());
      }
      return seen;
    },
  };
}

const FULL = '2 shadows bloom';

test('a slow phone gives up sharpness first, then the shadows, then the glow', () => {
  const rates: Record<string, number> = {
    [FULL]: 10,
    '1.5 shadows bloom': 20,
    '1.25 shadows bloom': 30,
    '1 shadows bloom': 35,
    '1 bloom': 40,
  };
  const { game, play } = phone((picture) => rates[picture] ?? 60);
  assert.deepEqual(play(20), [...Object.keys(rates), '1']);
  game.dispose();
});

test('a phone gives up no more than it needs to', () => {
  const { game, play } = phone((picture) => (picture === FULL ? 30 : 50));
  assert.deepEqual(play(10), [FULL, '1.5 shadows bloom']);
  game.dispose();
});

test('a phone held at 30 frames gets its picture back and keeps it', () => {
  const { game, play } = phone(() => 30);
  assert.deepEqual(play(15), [FULL, '1.5 shadows bloom', FULL]);
  game.dispose();
});

test('one slow second changes nothing, and neither does a pause', () => {
  const { game, page, play, seen } = phone((_, second) => (second % 5 < 1 ? 20 : 60));
  play(10);
  game.halt();
  page.advance(10, 10);
  game.begin(true);
  assert.deepEqual(play(4), [FULL]);
  assert.deepEqual(seen, [FULL]);
  game.dispose();
});

test('slow seconds before and after a pause do not add up', () => {
  const { game, play, seen } = phone(() => 30);
  for (let i = 0; i < 4; i++) {
    play(2.5);
    game.halt();
    game.begin(true);
  }
  assert.deepEqual(seen, [FULL]);
  game.dispose();
});

test('a slow computer with a mouse keeps its picture', () => {
  const { game, play } = phone(() => 20, { withTouch: false });
  assert.deepEqual(play(10), [FULL]);
  game.dispose();
});
