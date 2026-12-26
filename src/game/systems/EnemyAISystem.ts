import * as THREE from 'three';
import { HumanoidEnemy } from '../entities/HumanoidEnemy';
import { EnemyProjectile } from '../entities/EnemyProjectile';
import { Player } from '../entities/Player';
import { CollisionUtils } from '../utils/CollisionUtils';
import { ThemeType } from '@/config/themeConfig';

interface EnemyAIState {
  enemy: HumanoidEnemy;
  visible: boolean;
  charge: { target: THREE.Vector3; elapsed: number } | null;
}

export class EnemyAISystem {
  private scene: THREE.Scene;
  private theme: ThemeType;
  private enemies: Map<string, EnemyAIState> = new Map();
  private obstacles: THREE.Object3D[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];

  private updateTimer = 0;
  public incoming: THREE.Vector3 | null = null;

  public onEnemyProjectileFired: ((projectile: EnemyProjectile) => void) | null = null;

  constructor(scene: THREE.Scene, theme: ThemeType = 'DEFAULT') {
    this.scene = scene;
    this.theme = theme;
  }

  public setObstacles(obstacles: THREE.Object3D[]): void {
    this.obstacles = obstacles;
  }

  public addEnemy(enemy: HumanoidEnemy): void {
    this.enemies.set(enemy.id, { enemy, visible: false, charge: null });
    enemy.setCollidables(this.obstacles);
  }

  public removeEnemy(enemyId: string): void {
    this.enemies.delete(enemyId);
  }

  public getEnemies(): HumanoidEnemy[] {
    return Array.from(this.enemies.values()).map((e) => e.enemy);
  }

  public getEnemyProjectiles(): EnemyProjectile[] {
    return this.enemyProjectiles;
  }

  public update(deltaTime: number, player: Player): void {
    this.incoming = null;
    this.updateTimer -= deltaTime;
    const checkSight = this.updateTimer <= 0;
    if (checkSight) this.updateTimer = 0.1;

    for (const state of this.enemies.values()) {
      const { enemy } = state;
      if (!enemy.isActive || enemy.isDead()) continue;

      if (checkSight) {
        const eye = enemy.position.clone().setY(enemy.position.y + 1);
        state.visible = CollisionUtils.hasLineOfSight(eye, player.position, this.obstacles);
        // Keep closing on cover instead of idling out of sight for the rest of the wave.
        enemy.setTarget(player.position, !state.visible);
      }

      if (state.visible && enemy.canAct() && enemy.canFire() && enemy.isInAttackRange(player.position)) {
        this.attack(state, player, deltaTime);
      } else if (state.charge) {
        state.charge = null;
        enemy.setCharge(0);
      }
      enemy.update(deltaTime);
    }

    this.updateProjectiles(deltaTime, player);
  }

  private attack(state: EnemyAIState, player: Player, deltaTime: number): void {
    const { enemy } = state;
    if (enemy.role === 'ELF') {
      enemy.fire();
      this.incoming = enemy.position.clone().sub(player.position);
      player.takeDamage(enemy.config.damage);
      return;
    }

    // Lock the heavy's aim when the warning starts, leaving time to sidestep.
    const heavy = enemy.role === 'NUTCRACKER' || enemy.role === 'BOSS';
    if (heavy) {
      state.charge ??= { target: player.position.clone(), elapsed: 0 };
      state.charge.elapsed += deltaTime;
      const progress = state.charge.elapsed / (enemy.role === 'BOSS' ? 0.8 : 1.1);
      enemy.setCharge(progress);
      if (progress < 1) return;
      enemy.setCharge(0);
    }

    const position = enemy.getFirePosition();
    const direction = enemy.getFireDirection(state.charge?.target ?? player.position);
    state.charge = null;
    enemy.fire();
    const spread = enemy.role === 'BOSS' ? [-0.14, 0, 0.14] : [0];
    for (const angle of spread) {
      const projectile = new EnemyProjectile(
        this.scene,
        position,
        direction.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle),
        this.obstacles,
        player.position,
        this.theme,
        { damage: enemy.config.damage, heavy }
      );
      this.enemyProjectiles.push(projectile);
      this.onEnemyProjectileFired?.(projectile);
    }
  }

  private updateProjectiles(deltaTime: number, player: Player): void {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const projectile = this.enemyProjectiles[i];

      // Update player position reference
      projectile.setPlayerPosition(player.position);

      const result = projectile.update(deltaTime);

      if (result.hit) {
        if (result.hitPlayer) {
          this.incoming = projectile.velocity.clone().negate();
          player.takeDamage(projectile.damage);
        }
        projectile.destroy();
        this.enemyProjectiles.splice(i, 1);
      } else if (!projectile.isActive) {
        projectile.destroy();
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  public clearProjectiles(): void {
    this.enemyProjectiles.forEach((p) => p.destroy());
    this.enemyProjectiles = [];
  }

  public dispose(): void {
    this.clearProjectiles();
    this.enemies.clear();
    this.updateTimer = 0;
  }
}
