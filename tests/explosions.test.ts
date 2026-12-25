import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Explosion } from '@/game/entities/Explosion';
import { ObjectPool } from '@/game/utils/ObjectPool';

test('an explosion that comes back from the pool is drawn again', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(() => new Explosion(scene), (explosion) => explosion.deactivate(), 1);

  for (let shot = 1; shot <= 3; shot++) {
    const explosion = pool.acquire();
    explosion.reset(new THREE.Vector3(shot, 0, 0), 5, 2, {});
    explosion.update(0.2);

    const drawn: THREE.Object3D[] = [];
    scene.traverseVisible((object) => drawn.push(object));
    const fireball = drawn.filter((object) => object instanceof THREE.Mesh);
    assert.ok(fireball.length > 0, `shot ${shot} is in the scene`);
    assert.equal(explosion.mesh.position.x, shot);

    explosion.update(2);
    assert.equal(explosion.isActive, false);
    pool.release(explosion);
    assert.equal(explosion.mesh.visible, false, `shot ${shot} is gone after its time`);
  }
});
