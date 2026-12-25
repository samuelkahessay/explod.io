import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { openPage } from './page';

test('an explosion shakes the picture, not the player, and leaves nothing behind', () => {
  const page = openPage();
  const { game, player } = page.newGame();
  const { camera, position } = player;
  const drawnFrom: THREE.Vector3[] = [];
  mock.method(EffectComposer.prototype, 'render', () => drawnFrom.push(camera.position.clone()));

  page.lock();
  game.start();
  page.send('mousedown', { button: 2 }); // aiming keeps time at full speed
  camera.rotation.set(0, 0, 0); // along -z
  page.send('mousemove', { movementX: -400, movementY: 100 });
  page.advance(0.1);
  const before = { position: position.clone(), view: camera.quaternion.toArray() };

  // The rocket hits open floor 9 m away, too far to push the player
  page.send('mousedown', { button: 0 });
  page.send('mouseup', { button: 0 });
  drawnFrom.length = 0;
  for (let i = 0; i < 90; i++) {
    page.advance(1 / 60);
    assert.deepEqual(position, before.position, 'the player stands still');
    assert.deepEqual(camera.position, before.position, 'and so does the eye');
  }

  const shaken = drawnFrom.map((from) => from.distanceTo(before.position));
  assert.ok(Math.max(...shaken) > 0.05, `the picture moved ${Math.max(...shaken)} m`);
  assert.equal(shaken.at(-1), 0, 'the picture is back in place');
  assert.deepEqual(camera.quaternion.toArray(), before.view, 'the view is not tilted');
  game.dispose();
});
