import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GAME_CONFIG } from '@/config/gameConfig';
import { HumanoidEnemy } from '@/game/entities/HumanoidEnemy';
import type { Player } from '@/game/entities/Player';
import { EnemyAISystem } from '@/game/systems/EnemyAISystem';

const { ENEMY, PLAYER } = GAME_CONFIG;
const COVER_HEIGHT = 3.5;

/** One enemy 7 m from a cover wall. Returns whether it fires at a player at the given spot. */
function firesAt(x: number, feet: number) {
  const cover = new THREE.Mesh(new THREE.BoxGeometry(1, COVER_HEIGHT, 4));
  cover.position.set(0, COVER_HEIGHT / 2, 0);
  cover.userData.type = 'obstacle';
  cover.updateMatrixWorld();

  const scene = new THREE.Scene();
  const ai = new EnemyAISystem(scene);
  ai.setObstacles([cover]);
  ai.addEnemy(
    new HumanoidEnemy(scene, new THREE.Vector3(-7, 0, 0), {
      health: ENEMY.HEALTH,
      speed: ENEMY.SPEED,
      damage: ENEMY.DAMAGE,
      attackRange: ENEMY.ATTACK_RANGE,
      detectionRange: ENEMY.DETECTION_RANGE,
      fireRate: ENEMY.FIRE_RATE,
    })
  );
  const player = {
    position: new THREE.Vector3(x, feet + PLAYER.HEIGHT, 0),
    takeDamage() {},
  } as unknown as Player;
  let fired = false;
  ai.onEnemyProjectileFired = () => (fired = true);
  for (let i = 0; i < 30; i++) ai.update(1 / 60, player);
  return fired;
}

test('an enemy fires at a player it can see', () => {
  assert.equal(firesAt(-2, 0), true, 'in the open');
  assert.equal(firesAt(0, COVER_HEIGHT), true, 'standing on top of cover');
});

test('an enemy does not fire at a player behind cover', () => {
  assert.equal(firesAt(2, 0), false);
});
