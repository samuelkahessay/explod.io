import { GAME_CONFIG } from '@/config/gameConfig';
import { CHRISTMAS_ENEMIES, getRandomChristmasEnemyType } from '@/config/themeConfig';
import type { EnemyConfig, EnemyRole } from '../types/GameTypes';

const { ENEMY } = GAME_CONFIG;
const attacks = {
  ELF: { attackRange: 2.15, damage: 10, fireRate: 0.85 },
  GINGERBREAD: { attackRange: 18, damage: 12, fireRate: ENEMY.FIRE_RATE },
  NUTCRACKER: { attackRange: 15, damage: 24, fireRate: 0.45 },
  BOSS: { attackRange: 20, damage: 22, fireRate: 0.65 },
} satisfies Record<EnemyRole, Pick<EnemyConfig, 'attackRange' | 'damage' | 'fireRate'>>;

export function enemyConfig(role: EnemyRole, wave: number): EnemyConfig {
  const stats = role === 'BOSS'
    ? { speedMultiplier: 0.8, healthMultiplier: 5 }
    : CHRISTMAS_ENEMIES[role];
  const difficulty = Math.min(wave - 1, 12);
  return {
    ...attacks[role],
    health: Math.round(ENEMY.HEALTH * stats.healthMultiplier * (1 + difficulty * 0.04)),
    speed: ENEMY.SPEED * stats.speedMultiplier * (1 + difficulty * 0.03),
    detectionRange: ENEMY.DETECTION_RANGE,
  };
}

export function seededRandom(seed?: number): () => number {
  if (seed === undefined) return Math.random;
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function waveRoster(wave: number, seed?: number): EnemyRole[] {
  const random = seededRandom(seed === undefined ? undefined : seed * 31 + wave);
  const roster: EnemyRole[] = ['GINGERBREAD', 'ELF', 'NUTCRACKER'];
  if (wave % 3 === 0) roster.unshift('BOSS');
  const size = Math.min(5 + 2 * (wave - 1), 17);
  while (roster.length < size) roster.push(getRandomChristmasEnemyType(random));
  return roster;
}
