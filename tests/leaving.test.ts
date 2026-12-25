import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPage } from './page';

for (const theme of ['DEFAULT', 'CHRISTMAS'] as const) {
  test(`leaving the game gives back its listeners and its WebGL context, ${theme}`, () => {
    const page = openPage();
    for (let visit = 1; visit <= 3; visit++) {
      const { game } = page.newGame(theme);
      page.lock();
      game.start();
      page.advance(0.2);
      assert.ok(game.getPerfStats().drawCalls > 0, 'draws a picture');
      game.dispose();
      assert.deepEqual(page.listeners(), []);
      assert.deepEqual(page.contexts.map((context) => context.isContextLost()), Array(visit).fill(true));
    }
  });
}

test('a second game survives the end of the first one, as in a double mount', () => {
  const page = openPage();
  page.newGame().game.dispose();
  const { game } = page.newGame();
  page.lock();
  game.start();
  page.advance(0.2);
  assert.ok(game.getPerfStats().drawCalls > 0);
  assert.deepEqual(page.contexts.map((context) => context.isContextLost()), [true, false]);
});
