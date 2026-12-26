import * as THREE from 'three';
import type { HumanoidEnemy } from '../entities/HumanoidEnemy';
import { LimbType } from '../types/LimbTypes';
import { CollisionUtils } from '../utils/CollisionUtils';

export function assistShot(
  eye: THREE.Vector3,
  muzzle: THREE.Vector3,
  shotDirection: THREE.Vector3,
  enemies: HumanoidEnemy[],
  obstacles: THREE.Object3D[]
): void {
  let closest = Math.cos(THREE.MathUtils.degToRad(4));
  let target: THREE.Vector3 | undefined;
  for (const enemy of enemies) {
    if (!enemy.isActive || enemy.isDead() || !enemy.mesh.visible) continue;
    const chest = enemy.limbs.get(LimbType.TORSO)?.mesh;
    if (!chest) continue;
    const point = chest.getWorldPosition(new THREE.Vector3());
    const alignment = point.clone().sub(eye).normalize().dot(shotDirection);
    if (alignment <= closest) continue;
    if (!CollisionUtils.hasLineOfSight(eye, point, obstacles) ||
        !CollisionUtils.hasLineOfSight(muzzle, point, obstacles)) continue;
    closest = alignment;
    target = point;
  }
  if (!target) return;
  const bodies = enemies.filter(enemy => enemy.isActive && !enemy.isDead()).map(enemy => enemy.mesh);
  const alreadyOnTarget = CollisionUtils.raycast(muzzle, shotDirection, bodies, muzzle.distanceTo(target) + 1, true).hit;
  if (alreadyOnTarget) return;
  const toward = target.sub(muzzle).normalize();
  const angle = shotDirection.angleTo(toward);
  if (angle > 0 && angle < THREE.MathUtils.degToRad(8)) {
    shotDirection.lerp(toward, Math.min(0.4, THREE.MathUtils.degToRad(1.5) / angle)).normalize();
  }
}
