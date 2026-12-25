import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Player } from '@/game/entities/Player';
import { openPage } from './page';

const { atan, tan, PI } = Math;
/** What the camera shows, in degrees. */
function angles({ camera }: Player) {
  const height = tan((camera.fov * PI) / 360) / camera.zoom;
  return { height: (atan(height) * 360) / PI, across: (atan(height * camera.aspect) * 360) / PI };
}

test('the view keeps its height on a wide screen and widens on an upright phone', () => {
  const page = openPage();
  const { game, player } = page.newGame();
  for (const [width, height] of [[1280, 720], [874, 330], [951, 585], [669, 867], [640, 640]]) {
    page.resize(width, height);
    assert.equal(angles(player).height.toFixed(6), '75.000000', `${width}x${height}`);
  }
  for (const [width, height] of [[390, 660], [320, 568], [382, 580], [390, 844]]) {
    page.resize(width, height);
    const { height: up, across } = angles(player);
    assert.equal(across.toFixed(6), '55.000000', `${width}x${height}`);
    assert.ok(up > 75 && up < 100, `${up} degrees high`);
  }
  page.resize(300, 1000);
  assert.equal(angles(player).height.toFixed(6), '100.000000', 'no fisheye');
  game.dispose();
});

test('the zoom brings an enemy as close on an upright phone as on a wide screen', () => {
  const page = openPage();
  const { game, player, sceneManager } = page.newGame();
  page.lock();
  game.begin();
  const zoom = (width: number, height: number) => {
    page.resize(width, height);
    sceneManager.resetView();
    const hip = tan((angles(player).height * PI) / 360);
    page.send('mousedown', { button: 2 });
    page.advance(2);
    const aimed = tan((angles(player).height * PI) / 360);
    page.send('mouseup', { button: 2 });
    return (hip / aimed).toFixed(2);
  };
  assert.equal(zoom(390, 660), zoom(1280, 720));
  game.dispose();
});

test('the end of the barrel is in the picture on every screen', () => {
  const page = openPage();
  const { game, player } = page.newGame();
  game.begin();
  for (const [width, height] of [[1280, 720], [874, 330], [390, 660], [320, 568], [300, 1000]]) {
    page.resize(width, height);
    page.advance(0.1);
    player.camera.updateMatrixWorld();
    const { x, y } = player.weapon.getMuzzlePosition!().project(player.camera);
    assert.ok(x > 0 && x < 0.8 && y < 0 && y > -0.8, `${width}x${height}: ${x}, ${y}`);
  }
  game.dispose();
});

test('the canvas has the size of its container, also when the phone turns in a pause', () => {
  const page = openPage();
  const { game, sceneManager } = page.newGame();
  game.begin();
  page.advance(0.1);
  game.halt();
  page.resize(330, 700);
  assert.deepEqual(sceneManager.getRenderSize(), { width: 330, height: 700 });
  assert.ok(game.getPerfStats().drawCalls > 0, 'and a picture');
  game.dispose();
});
