import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GAME_CONFIG } from '@/config/gameConfig';
import type { Projectile } from '@/game/entities/Projectile';
import { SpatialHash } from '@/game/utils/SpatialHash';
import { RocketLauncher } from '@/game/weapons/RocketLauncher';

const { SIZE, WALL_HEIGHT } = GAME_CONFIG.ARENA;

test('a rocket finds the arena wall anywhere along its length', () => {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(SIZE, WALL_HEIGHT, 1));
  wall.position.set(0, WALL_HEIGHT / 2, -SIZE / 2);
  const hash = new SpatialHash(5);
  hash.insert(wall);

  for (let x = -19; x <= 19; x++) {
    const nearby = hash.getNearby(new THREE.Vector3(x, 2, -19), 5);
    assert.ok(nearby.includes(wall), `wall not found at x=${x}`);
  }
});

test('a rocket starts on the near side of a wall the barrel reaches into', () => {
  const launch = (wallZ: number) => {
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 1.8, 0);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 1));
    wall.position.set(0, 2, wallZ);
    wall.updateMatrixWorld();

    const launcher = new RocketLauncher(new THREE.Scene(), camera);
    launcher.setCollidables([wall]);
    launcher.getMuzzlePosition = () => new THREE.Vector3(0.35, 1.45, -1.46);
    let start = new THREE.Vector3();
    launcher.acquireProjectile = (_scene, position) => {
      start = position;
      return {} as Projectile;
    };
    launcher.fire();
    return start.z;
  };

  assert.equal(launch(-1), 0, 'touching the wall');
  assert.equal(launch(-5), -1.46, 'wall out of reach');
});
