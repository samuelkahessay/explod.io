import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GAME_CONFIG } from '@/config/gameConfig';
import { Player } from '@/game/entities/Player';

const EYE = GAME_CONFIG.PLAYER.HEIGHT;
const idle = { x: 0, z: 0, lookX: 0, lookY: 0, jump: false, fire: false, aim: false };
const forward = { ...idle, z: 1 }; // the camera looks along -z

function obstacle(height: number, x = 0, z = 0, width = 4, depth = 4) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth));
  mesh.position.set(x, height / 2, z);
  mesh.userData.type = 'obstacle';
  mesh.updateMatrixWorld();
  return mesh;
}

function spawn(at: [number, number, number], ...obstacles: THREE.Mesh[]) {
  const element = { ownerDocument: new EventTarget(), addEventListener() {} };
  const player = new Player(new THREE.Scene(), new THREE.PerspectiveCamera(), element as unknown as HTMLElement);
  player.setCollidables(obstacles);
  player.camera.position.set(...at);
  player.camera.rotation.set(0, 0, 0);
  return player;
}

function run(player: Player, input: typeof idle, seconds: number, step = 1 / 60) {
  for (let i = 0; i < seconds / step; i++) {
    player.processInput(input);
    player.update(step);
    player.camera.updateMatrixWorld();
  }
  return player.position.clone();
}

test('a low crate stops a walking player and carries one who jumps', () => {
  const crate = obstacle(0.8);
  const walked = run(spawn([0, EYE, 5], crate), forward, 1);
  assert.ok(walked.z >= 2, `walked into the crate to z=${walked.z}`);

  const jumper = spawn([0, EYE, 4], crate);
  run(jumper, { ...forward, jump: true }, 0.4);
  const landed = run(jumper, idle, 1);
  assert.ok(Math.abs(landed.y - (EYE + 0.8)) < 1e-6, `landed at height ${landed.y}`);
  const crossed = run(jumper, forward, 0.1);
  assert.ok(crossed.z < landed.z, 'walks freely on top');
});

test('ahead stays ahead while the player looks straight up or down', () => {
  for (const up of [-1, 0, 1]) {
    const player = spawn([0, EYE, 0]);
    player.camera.rotation.set((up * Math.PI) / 2, 0.7, 0, 'YXZ');
    const { x, z } = run(player, forward, 0.5);
    assert.ok(Math.abs(Math.atan2(-x, -z) - 0.7) < 1e-6, `walked to ${x}, ${z}`);
  }
});

test('tall cover stops a player on the floor but not one flying over it', () => {
  const cover = obstacle(3.5, 0, 0, 4, 1);
  assert.ok(run(spawn([0, EYE, 2], cover), forward, 1).z >= 0.5);
  assert.ok(run(spawn([0, EYE + 6, 2], cover), forward, 0.4).z < -0.5);
});

test('a player pushing into an inner corner enters neither side', () => {
  const player = spawn([0, EYE, 0], obstacle(3.5, 0, -4), obstacle(0.8, 4, 0));
  const { x, z } = run(player, { ...forward, x: 1 }, 2);
  assert.ok(x <= 2 && z >= -2, `ended at ${x}, ${z}`);
});

const steps = { '30 fps': 1 / 30, '60 fps': 1 / 60, '144 fps': 1 / 144, 'bullet time': 0.05 / 60 };
for (const [name, step] of Object.entries(steps)) {
  test(`a falling player lands on a low crate, ${name}`, () => {
    // Speeds from a plain jump up to a fall after two rockets
    for (const speed of [0, 8, 16, 24, 40]) {
      for (let height = 1; height < 2.4; height += 0.07) {
        const player = spawn([1.5, EYE + height, 1.5], obstacle(0.8));
        player.velocity.y = -speed;
        const { y } = run(player, idle, 1, step);
        assert.ok(Math.abs(y - (EYE + 0.8)) < 1e-6, `fell at ${speed} m/s from ${height} m and ended at ${y}`);
      }
    }
  });

  test(`a player beside a low crate or below its top stays off it, ${name}`, () => {
    // The crate ends at x = 2, and feet closer than 0.5 m to it can land on its edge
    const standing = spawn([2.3, EYE, 0], obstacle(0.8));
    assert.equal(run(standing, idle, 1, step).y, EYE, 'stands beside it');

    const hopping = spawn([2.3, EYE, 0], obstacle(0.8));
    hopping.velocity.y = 6; // feet reach 0.6 m
    assert.equal(run(hopping, idle, 1, step).y, EYE, 'hops beside it');

    const falling = spawn([2.6, EYE + 2, 0], obstacle(0.8));
    falling.velocity.y = -24;
    assert.equal(run(falling, idle, 1, step).y, EYE, 'falls past it');
  });
}
