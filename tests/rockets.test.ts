import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GAME_CONFIG } from '@/config/gameConfig';
import { SpatialHash } from '@/game/utils/SpatialHash';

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
