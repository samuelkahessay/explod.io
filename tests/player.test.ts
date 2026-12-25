import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GAME_CONFIG } from '@/config/gameConfig';
import { Player } from '@/game/entities/Player';

const EYE = GAME_CONFIG.PLAYER.HEIGHT;
const idle = { forward: false, backward: false, left: false, right: false, jump: false, fire: false, aim: false };
const forward = { ...idle, forward: true }; // the camera looks along -z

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
  return player;
}

function run(player: Player, input: typeof idle, seconds: number) {
  for (let i = 0; i < seconds * 60; i++) {
    player.processInput(input);
    player.update(1 / 60);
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

test('tall cover stops a player on the floor but not one flying over it', () => {
  const cover = obstacle(3.5, 0, 0, 4, 1);
  assert.ok(run(spawn([0, EYE, 2], cover), forward, 1).z >= 0.5);
  assert.ok(run(spawn([0, EYE + 6, 2], cover), forward, 0.4).z < -0.5);
});

test('a player pushing into an inner corner enters neither side', () => {
  const player = spawn([0, EYE, 0], obstacle(3.5, 0, -4), obstacle(0.8, 4, 0));
  const { x, z } = run(player, { ...forward, right: true }, 2);
  assert.ok(x <= 2 && z >= -2, `ended at ${x}, ${z}`);
});
