import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { openPage } from './page';
import { Arena } from '@/game/world/Arena';
import { WeaponViewModel } from '@/game/weapons/WeaponViewModel';
import { Explosion } from '@/game/entities/Explosion';
import { blastColors, weaponColors, arenas, type ArenaId } from '@/config/loadout';

test('each arena has its own cover and a clear starting position in both themes', () => {
  openPage();
  for (const theme of ['CHRISTMAS', 'DEFAULT'] as const) {
    const layouts = new Set<string>();
    for (const arena of Object.keys(arenas) as ArenaId[]) {
      const scene = new THREE.Scene();
      new Arena(scene, theme, arena).build();
      scene.updateMatrixWorld(true);
      const obstacles = scene.children.filter(child => child.userData.type === 'obstacle');
      const boxes = obstacles.map(o => new THREE.Box3().setFromObject(o));
      assert.ok(boxes.length >= 10);
      const spawn = new THREE.Box3(new THREE.Vector3(5.5, 0, -8.5), new THREE.Vector3(6.5, 1.8, -7.5));
      assert.ok(!boxes.some(box => box.intersectsBox(spawn)), arena);
      layouts.add(JSON.stringify(boxes));
    }
    assert.equal(layouts.size, 3);
  }
});

test('equipped colors reach the actual launcher and the pooled explosion', () => {
  openPage();
  const scene = new THREE.Scene();
  const colors = (root: THREE.Object3D) => {
    const result = new Set<number>();
    root.traverse(part => {
      if (part instanceof THREE.Mesh) result.add(part.material.color.getHex());
    });
    return result;
  };
  for (const theme of ['DEFAULT', 'CHRISTMAS'] as const) {
    for (const skin of ['solar', 'frost'] as const) {
      const weapon = new WeaponViewModel(scene, new THREE.PerspectiveCamera(), theme, skin);
      assert.ok(colors(scene).has(weaponColors[skin][0]));
      weapon.dispose();
    }
    for (const blast of ['plasma', 'nova'] as const) {
      const explosion = Explosion.pooled(scene, theme, blast);
      explosion.reset(new THREE.Vector3(), 5, 2, {});
      for (const color of blastColors[blast]) assert.ok(colors(explosion.mesh).has(color));
      explosion.destroy();
    }
  }
});
