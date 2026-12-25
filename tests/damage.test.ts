import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GAME_CONFIG } from '@/config/gameConfig';
import { HumanoidEnemy } from '@/game/entities/HumanoidEnemy';
import type { Player } from '@/game/entities/Player';
import { DamageSystem } from '@/game/systems/DamageSystem';

const { ENEMY, ROCKET_LAUNCHER } = GAME_CONFIG;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40));
floor.rotation.x = -Math.PI / 2;
floor.userData.type = 'floor';

function box(x: number, width: number, height: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 4));
  mesh.position.set(x, height / 2, 0);
  mesh.userData.type = 'obstacle';
  return mesh;
}

/** Fires at the arena like a rocket does and returns the damage dealt to an enemy. */
function blast(from: THREE.Vector3, at: THREE.Vector3, enemyX: number, ...boxes: THREE.Mesh[]) {
  const collidables = [floor, ...boxes];
  collidables.forEach((mesh) => mesh.updateMatrixWorld());
  const ray = new THREE.Raycaster(from, at.clone().sub(from).normalize());
  const { point } = ray.intersectObjects(collidables)[0];
  const enemy = new HumanoidEnemy(new THREE.Scene(), new THREE.Vector3(enemyX, 0, 0), {
    health: ENEMY.HEALTH,
    speed: ENEMY.SPEED,
    damage: ENEMY.DAMAGE,
    attackRange: ENEMY.ATTACK_RANGE,
    detectionRange: ENEMY.DETECTION_RANGE,
    fireRate: ENEMY.FIRE_RATE,
  });
  const bystander = { position: new THREE.Vector3(100, 0, 100) } as Player;
  const { enemiesHit } = DamageSystem.calculateBlastDamageWithLimbs(
    point,
    ROCKET_LAUNCHER.BLAST_RADIUS,
    ROCKET_LAUNCHER.PROJECTILE_DAMAGE,
    [enemy],
    bystander,
    collidables
  );
  return enemiesHit[0]?.damage ?? 0;
}

// The point where a rocket lands carries rounding noise, so sweep many landing points.
const sweep = Array.from({ length: 100 }, (_, i) => i / 100);

test('cover shields an enemy from a blast on the floor in front of it', () => {
  for (const t of sweep) {
    const damage = blast(new THREE.Vector3(5, 1.8, t), new THREE.Vector3(1 + t, 0, t), -1.6, box(0, 1, 3.5));
    assert.equal(damage, 0, `sweep ${t}`);
  }
});

test('a blast on a low crate hurts an enemy standing in view beside it', () => {
  for (const t of sweep) {
    const damage = blast(new THREE.Vector3(6, 1.8, t), new THREE.Vector3(t, 0.8, t), -2.6, box(0, 4, 0.8));
    assert.ok(damage > 0, `sweep ${t}`);
  }
});
