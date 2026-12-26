import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPage } from './page';

test('a retry starts like the first round', () => {
  const page = openPage();
  const { game, player, sceneManager } = page.newGame();
  const firstFrame = () => {
    page.lock();
    game.start();
    const barrel = [player.weapon.getMuzzlePosition!().toArray()];
    page.advance(1 / 60);
    barrel.push(player.weapon.getMuzzlePosition!().toArray());
    const { enemies, timeScale, explosions } = game.getPerfStats();
    return {
      state: { ...game.getState(), timeElapsed: null },
      enemies,
      explosions,
      timeScale: timeScale.toFixed(6),
      zoom: player.camera.fov,
      bloom: sceneManager.getBloomStrength(),
      shake: sceneManager.shakeOffset.toArray(),
      canFire: player.weapon.canFire(),
      barrel,
      position: player.position.toArray(),
      view: player.camera.quaternion.toArray(),
    };
  };
  const first = firstFrame();
  assert.equal(first.enemies, 3);

  // Stay alive until the arena is full and one more enemy has been due for a while
  page.send('mousedown', { button: 2 }); // aiming keeps time at full speed
  player.health = 1e6;
  page.advance(17);
  assert.equal(game.getPerfStats().enemies, 5);

  // Fire at the own feet, let go of the mouse and die on the run as time slows down
  page.send('keydown', { code: 'KeyW' });
  page.send('mousemove', { movementX: 300, movementY: 700 });
  page.send('mousedown', { button: 0 });
  page.advance(0.1);
  page.send('mouseup', { button: 0 });
  page.send('mouseup', { button: 2 });
  page.advance(0.25);
  page.send('keyup', { code: 'KeyW' });
  player.takeDamage(1e6);
  page.advance(1 / 60);
  assert.equal(game.getState().isRunning, false);

  game.restart();
  assert.deepEqual(firstFrame(), first);
  game.dispose();
});

for (const theme of ['DEFAULT', 'CHRISTMAS'] as const) {
  test(`a shot fired right at the start does not hurt the player, ${theme}`, () => {
    const page = openPage();
    const { game, player } = page.newGame(theme);
    const start = player.position.clone();
    page.lock();
    game.start();
    page.send('mousedown', { button: 0 });
    page.advance(0.4); // no enemy has fired yet
    assert.equal(player.weapon.canFire(), false, 'fired');
    assert.equal(player.health, player.maxHealth);
    assert.deepEqual(player.position, start);
    game.dispose();
  });
}
