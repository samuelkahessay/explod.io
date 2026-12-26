import { GAME_CONFIG } from '@/config/gameConfig';
import type { HumanoidEnemy } from '../entities/HumanoidEnemy';
import type { GameState } from '../types/GameTypes';
import type { EnhancedBlastDamageResult } from './DamageSystem';

export class SoloRun {
  readonly state: Required<GameState> = {
    isRunning: false,
    isPaused: false,
    score: 0,
    playerHealth: GAME_CONFIG.PLAYER.HEALTH,
    enemiesKilled: 0,
    timeElapsed: 0,
    adsProgress: 0,
    wave: 1,
    boss: false,
    bossHealth: 0,
    damageAngle: null,
    combo: 0,
    bonus: '',
    cooldown: 0,
    timeScale: 1,
    shots: 0,
    hits: 0,
    jumps: 0,
    pickups: 0,
    directHits: 0,
    airKills: 0,
    multiKills: 0,
    bossKills: 0,
  };

  private comboUntil = 0;
  private bonusRemaining = 0;

  advance(deltaTime: number, unscaledDelta: number): void {
    this.state.timeElapsed += deltaTime;
    if (this.state.timeElapsed >= this.comboUntil) this.state.combo = 0;
    this.bonusRemaining -= unscaledDelta;
    if (this.bonusRemaining <= 0) this.state.bonus = '';
  }

  private announce(text: string): void {
    this.state.bonus = text;
    this.bonusRemaining = 1.5;
  }

  collect(healed: number): void {
    this.state.pickups++;
    if (!this.state.bonus) this.announce('+' + healed + ' health');
  }

  recordBlast(
    result: EnhancedBlastDamageResult,
    directTarget: HumanoidEnemy | undefined,
    airborne: boolean
  ): void {
    const { state } = this;
    const push = result.playerKnockback;
    if (push && push.force * push.direction.y >= GAME_CONFIG.PLAYER.JUMP_SPEED) state.jumps++;

    // Count accuracy once per rocket, even when its splash reaches a whole group.
    const hits = result.enemiesHit.filter(hit => hit.damage > 0);
    if (!hits.length) return;
    state.hits++;
    const killed = hits.filter(hit => hit.enemy.isDead());
    const labels: string[] = [];
    let points = 0;
    if (killed.length) {
      const bosses = killed.filter(hit => hit.enemy.role === 'BOSS').length;
      if (bosses) {
        state.bossKills += bosses;
        points += 500 * bosses;
        labels.push('Boss down');
      }
      if (killed.length > 1) {
        state.multiKills++;
        points += 100 * (killed.length - 1);
        labels.push(killed.length + '× kill');
      }
      if (airborne) {
        state.airKills += killed.length;
        points += 75 * killed.length;
        labels.push('Air kill');
      }
      state.enemiesKilled += killed.length;
      for (let i = 0; i < killed.length; i++) {
        points += GAME_CONFIG.SCORING.ENEMY_KILL + 25 * Math.min(state.combo, 8);
        state.combo++;
      }
      this.comboUntil = state.timeElapsed + 4;
    }
    if (hits.some(hit => hit.enemy === directTarget)) {
      state.directHits++;
      points += 50;
      labels.push('Direct hit');
    }
    for (const { limbResults } of result.limbDamage) {
      for (const limb of limbResults) if (limb.severed) points += 25;
    }
    state.score += points;
    if (points) {
      const label = labels.slice(0, 2).join(' · ') || (killed.length ? 'Kill' : 'Limb hit');
      this.announce(label + ' +' + points);
    }
  }
}
