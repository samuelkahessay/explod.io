import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GAME_CONFIG } from '@/config/gameConfig';
import type { Player } from '@/game/entities/Player';
import { DamageSystem } from '@/game/systems/DamageSystem';
import { openPage } from './page';

const EYE = GAME_CONFIG.PLAYER.HEIGHT;
const { BLAST_RADIUS, PROJECTILE_DAMAGE } = GAME_CONFIG.ROCKET_LAUNCHER;
const idle = { x: 0, z: 0, lookX: 0, lookY: 0, jump: false, fire: false, aim: false };
const steps = { '30 fps': 1 / 30, '60 fps': 1 / 60, '144 fps': 1 / 144, 'bullet time': 0.05 / 60 };

const page = openPage();
const start = new THREE.Vector3(-15, EYE, -8); // 20 m of open floor along +z

/**
 * Set off a rocket behind the player, on the floor or higher, and follow them until
 * they land. No reset, so anything a landing leaves behind changes the next flight.
 */
function flight(player: Player, behind: number, step: number, input = idle, blastHeight = 0) {
  player.camera.position.copy(start);
  player.camera.rotation.set(0, 0, 0); // along -z, away from where the blast throws them
  player.position.copy(start);
  const blast = new THREE.Vector3(start.x, blastHeight, start.z - behind);
  DamageSystem.calculateBlastDamageWithLimbs(blast, BLAST_RADIUS, PROJECTILE_DAMAGE, [], player, []);
  let height = 0;
  let seconds = 0;
  do {
    player.processInput(input);
    player.update(step);
    seconds += step;
    height = Math.max(height, player.position.y - EYE);
  } while (player.position.y > EYE);
  return { distance: player.position.z - start.z, sideways: player.position.x - start.x, height, seconds };
}

test('a rocket behind the feet throws the player the same way at any frame rate', () => {
  const { game, player } = page.newGame();
  for (const behind of [0.5, 1, 1.5, 2, 2.5, 3, 4]) {
    const flights = Object.values(steps).map((step) => flight(player, behind, step));
    for (const part of ['distance', 'height'] as const) {
      const values = flights.map((f) => f[part]);
      const [least, most] = [Math.min(...values), Math.max(...values)];
      assert.ok(most <= least * 1.05, `${part} from ${behind} m: ${values.map((v) => v.toFixed(2))}`);
    }
    const { distance } = flights[0];
    if (behind >= 1 && behind <= 3) assert.ok(distance > 2, `${distance} m from ${behind} m`);
  }
  game.dispose();
});

test('a rocket straight down lifts the player 4.1 m and nowhere else', () => {
  const { game, player } = page.newGame();
  for (const [name, step] of Object.entries(steps)) {
    const { distance, height } = flight(player, 0, step);
    assert.ok(Math.abs(height - 4.1) < 0.05, `${height} m at ${name}`);
    assert.ok(Math.abs(distance) < 1e-9);
  }
  game.dispose();
});

test('a rocket into a wall in front pushes the player back a few steps', () => {
  const { game, player } = page.newGame();
  // Fired from the hip at a wall 2 m away, it goes off a little below the eyes
  const { distance } = flight(player, 2, 1 / 60, idle, 1.47);
  assert.ok(distance > 1 && distance < 4, `${distance} m`);
  game.dispose();
});

test('a thrown player cannot jump before they land', () => {
  const { game, player } = page.newGame();
  for (const [behind, blastHeight] of [[2, 0], [5, 0], [2, EYE], [4, EYE]]) {
    const thrown = flight(player, behind, 1 / 60, idle, blastHeight);
    const jumping = flight(player, behind, 1 / 60, { ...idle, jump: true }, blastHeight);
    assert.deepEqual(jumping, thrown, `rocket ${behind} m behind, ${blastHeight} m up`);
  }
  game.dispose();
});

test('a thrown player steers at walking speed and stands still after landing', () => {
  const { game, player } = page.newGame();
  player.setCollidables([]);
  const straight = flight(player, 2, 1 / 60);
  const steered = flight(player, 2, 1 / 60, { ...idle, x: 1, z: 1 }); // against the push
  const walked = GAME_CONFIG.PLAYER.SPEED * Math.SQRT1_2 * straight.seconds;
  assert.ok(Math.abs(steered.sideways - walked) < 1e-6, `${steered.sideways} m sideways`);
  assert.ok(Math.abs(steered.distance - (straight.distance - walked)) < 1e-6, `${steered.distance} m on`);

  const landed = player.position.clone();
  for (let i = 0; i < 60; i++) {
    player.processInput(idle);
    player.update(1 / 60);
  }
  assert.deepEqual(player.position.toArray(), landed.toArray());
  game.dispose();
});

test('a plain jump is as high after a rocket jump as before', () => {
  const { game, player } = page.newGame();
  const jump = (step: number) => {
    let height = 0;
    for (let seconds = 0; seconds < 1; seconds += step) {
      player.processInput({ ...idle, jump: seconds === 0 });
      player.update(step);
      height = Math.max(height, player.position.y - EYE);
    }
    return height;
  };
  for (const [name, step] of Object.entries(steps)) {
    const before = jump(step);
    flight(player, 1, step);
    assert.equal(jump(step), before, name);
  }
  game.dispose();
});

for (const theme of ['DEFAULT', 'CHRISTMAS'] as const) {
  test(`no blast throws the player into a solid or out of the arena, ${theme}`, () => {
    const { game, player, sceneManager } = page.newGame(theme);
    const solids = sceneManager
      .getCollidableObjects()
      .filter((object) => object.userData.type !== 'floor')
      .map((object) => new THREE.Box3().setFromObject(object));
    const inside = ({ x, y, z }: THREE.Vector3) =>
      Math.abs(x) >= GAME_CONFIG.ARENA.SIZE / 2 - 0.5 ||
      Math.abs(z) >= GAME_CONFIG.ARENA.SIZE / 2 - 0.5 ||
      solids.some(
        ({ min, max }) => x > min.x && x < max.x && z > min.z && z < max.z && y - EYE < max.y - 0.11
      );

    let seed = 1;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const between = (a: number, b: number) => a + (b - a) * random();

    for (let launch = 1; launch <= 1000; launch++) {
      player.reset();
      do player.camera.position.set(between(-19, 19), EYE, between(-19, 19));
      while (inside(player.camera.position));
      player.camera.rotation.set(0, between(-Math.PI, Math.PI), 0);
      player.camera.updateMatrixWorld();

      // Up to three rockets at once, each as close as it gets (18 m/s)
      const push = new THREE.Vector3(between(-1, 1), between(-0.3, 1), between(-1, 1));
      push.setLength(18 * between(0.5, 3));
      player.applyKnockback(push);

      let input = idle;
      for (let frame = 0; frame < 90; frame++) {
        if (frame % 15 === 0) {
          const key = () => random() < 0.5;
          const [ahead, back, left, right] = [key(), key(), key(), key()];
          input = { ...idle, x: right ? 1 : left ? -1 : 0, z: back ? -1 : ahead ? 1 : 0, jump: key() };
        }
        player.processInput(input);
        player.update(1 / 30);
        const at = player.position.toArray().map((v) => v.toFixed(2));
        assert.ok(!inside(player.position), `launch ${launch}, frame ${frame}: ended at ${at}`);
      }
    }
    game.dispose();
  });
}
