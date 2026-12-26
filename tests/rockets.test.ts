import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GAME_CONFIG } from '@/config/gameConfig';
import { HumanoidEnemy } from '@/game/entities/HumanoidEnemy';
import type { Projectile } from '@/game/entities/Projectile';
import { LimbType } from '@/game/types/LimbTypes';
import { SpatialHash } from '@/game/utils/SpatialHash';
import { RocketLauncher } from '@/game/weapons/RocketLauncher';
import { openPage } from './page';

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

test('a rocket hits an enemy who stands closer than the end of the barrel', () => {
  const page = openPage();
  for (const distance of [0.5, 0.8, 1.1, 1.4]) {
    const { game, player, enemies } = page.newGame();
    page.lock();
    game.start();
    player.camera.position.set(6, player.position.y, 10); // open floor
    player.camera.rotation.set(0, 0, 0); // along -z
    page.send('mousemove', { movementX: 0, movementY: 100 }); // from the eyes to the chest
    const [enemy] = enemies;
    enemy.position.set(6, 0, 10 - distance);
    enemy.mesh.position.copy(enemy.position);
    page.advance(1 / 60);

    page.send('mousedown', { button: 0 });
    page.send('mouseup', { button: 0 });
    page.advance(0.1);
    assert.ok(enemy.health < 50, `${distance} m: ${enemy.health} health left`);
    game.dispose();
  }
});

test('a rocket hits the arm in the crosshair, however close', () => {
  const page = openPage();
  // The arms of a nutcracker are at eye level. A rocket that starts beside one meets nothing behind it.
  const still = { health: 100, speed: 0, damage: 0, attackRange: 0, detectionRange: 0, fireRate: 0 };
  for (const arm of [LimbType.LEFT_ARM, LimbType.RIGHT_ARM]) {
    for (const distance of [0.8, 1.1, 1.4]) {
      const { game, player, sceneManager, enemies } = page.newGame('CHRISTMAS');
      page.lock();
      game.start();
      player.camera.position.set(6, player.position.y, 10); // open floor
      const at = new THREE.Vector3(6, 0, 10 - distance);
      const enemy = new HumanoidEnemy(sceneManager.scene, at, still, 'CHRISTMAS', 'NUTCRACKER');
      enemies.push(enemy);
      page.advance(1 / 60);
      player.camera.lookAt(enemy.limbs.get(arm)!.mesh.getWorldPosition(new THREE.Vector3()));
      page.advance(1 / 60);

      page.send('mousedown', { button: 0 });
      page.send('mouseup', { button: 0 });
      page.advance(0.1);
      assert.ok(enemy.health < 100, `${arm} at ${distance} m: ${enemy.health} health left`);
      game.dispose();
    }
  }
});
