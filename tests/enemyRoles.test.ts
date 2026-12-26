import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { ThemeType } from '@/config/themeConfig';
import { HumanoidEnemy } from '@/game/entities/HumanoidEnemy';
import type { Player } from '@/game/entities/Player';
import { DamageSystem } from '@/game/systems/DamageSystem';
import { EnemyAISystem } from '@/game/systems/EnemyAISystem';
import { SoloRun } from '@/game/systems/SoloRun';
import { enemyConfig } from '@/game/systems/Waves';
import type { EnemyRole } from '@/game/types/GameTypes';
import { LimbType } from '@/game/types/LimbTypes';

function encounter(role: EnemyRole, theme: ThemeType) {
  const scene = new THREE.Scene();
  const ai = new EnemyAISystem(scene, theme);
  const enemy = new HumanoidEnemy(scene, new THREE.Vector3(0, 0, -8), enemyConfig(role, 3), theme, role);
  ai.addEnemy(enemy);
  const player = {
    position: new THREE.Vector3(0, 1.8, 0),
    health: 100,
    takeDamage(amount: number) { this.health -= amount; },
  };
  const step = (time: number) => {
    for (let i = 0; i < Math.round(time * 60); i++) ai.update(1 / 60, player as Player);
  };
  return { enemy, player, ai, step };
}

for (const theme of ['DEFAULT', 'CHRISTMAS'] as const) {
  test(`${theme} elves close to melee range and gingerbread fires at range`, () => {
    const elf = encounter('ELF', theme);
    const ranged = encounter('GINGERBREAD', theme);
    elf.step(0.5);
    ranged.step(0.5);
    assert.equal(elf.ai.getEnemyProjectiles().length, 0);
    assert.equal(elf.player.health, 100);
    assert.ok(elf.enemy.position.z > -6);
    assert.equal(ranged.enemy.position.z, -8);
    assert.equal(ranged.ai.getEnemyProjectiles().length, 1);
    ranged.step(0.4);
    elf.step(1);
    assert.equal(ranged.player.health, 88);
    assert.equal(elf.player.health, 90);
  });

  test(`${theme} heavies charge, shoot where the player was and can be dodged`, () => {
    const { step, ai, player } = encounter('NUTCRACKER', theme);
    step(0.8);
    assert.equal(ai.getEnemyProjectiles().length, 0);
    player.position.x = 4;
    step(0.4);
    const [shot] = ai.getEnemyProjectiles();
    assert.equal(shot.damage, 24);
    step(1);
    assert.equal(player.health, 100);
  });

  test(`${theme} the boss fires a spread and takes more headshots than the heavy`, () => {
    const boss = encounter('BOSS', theme);
    boss.step(0.9);
    assert.equal(boss.ai.getEnemyProjectiles().length, 3);
    function defeat(enemy: HumanoidEnemy) {
      const run = new SoloRun();
      const head = enemy.limbs.get(LimbType.HEAD)!.mesh;
      const shot = () => {
        const blast = DamageSystem.calculateBlastDamageWithLimbs(
          head.getWorldPosition(new THREE.Vector3()), 5, 50, [enemy], boss.player as Player, []
        );
        run.recordBlast(blast, enemy, false);
      };
      for (let n = 0; n < 10 && !enemy.isDead(); n++) shot();
      shot();
      assert.equal(run.state.enemiesKilled, 1);
      return run.state;
    }
    const heavy = defeat(encounter('NUTCRACKER', theme).enemy);
    const result = defeat(boss.enemy);
    assert.ok(heavy.hits > 1 && result.hits > heavy.hits);
    assert.equal(result.bossKills, 1);
    assert.equal(heavy.bossKills, 0);
    assert.match(result.bonus, /Boss down/);
  });
}
