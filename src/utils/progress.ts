import { arenas, type ArenaId, type Loadout } from '@/config/loadout';
import type { GameState } from '@/game/types/GameTypes';
import type { ThemeType } from '@/config/themeConfig';

export interface Run {
  name: string;
  score: number;
  wave: number;
  kills: number;
  arena: ArenaId;
  daily?: string;
}

export interface Profile extends Loadout {
  name: string;
  kills: number;
  direct: number;
  bosses: number;
  airborne: number;
  multi: number;
  scores: Run[];
}

const key = 'explodio-progress-v1';
const initial: Profile = {
  name: 'Player', kills: 0, direct: 0, bosses: 0, airborne: 0, multi: 0,
  scores: [], arena: 'yard', skin: 'classic', blast: 'classic',
};
const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;

export function loadProfile(): Profile {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    if (!data) return { ...initial };
    const profile: Profile = {
      ...initial,
      name: typeof data.name === 'string' && data.name.trim() ? data.name.slice(0, 14) : 'Player',
      kills: count(data.kills), bosses: count(data.bosses), direct: count(data.direct),
      airborne: count(data.airborne), multi: count(data.multi),
      scores: Array.isArray(data.scores) ? data.scores.filter((r: Run) =>
        r && typeof r.name === 'string' && Object.hasOwn(arenas, r.arena) &&
        count(r.score) === r.score && count(r.wave) === r.wave && count(r.kills) === r.kills &&
        (!r.daily || typeof r.daily === 'string')) : [],
    };
    if (Object.hasOwn(arenas, data.arena) && profile.kills >= arenas[data.arena as ArenaId].kills) profile.arena = data.arena;
    if (skins(profile).some(item => item.id === data.skin && item.ready)) profile.skin = data.skin;
    if (blasts(profile).some(item => item.id === data.blast && item.ready)) profile.blast = data.blast;
    return profile;
  } catch {
    return { ...initial };
  }
}

export function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(key, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

export const skins = (p: Profile) => [
  { id: 'classic', ready: true, goal: 'Standard issue' },
  { id: 'solar', ready: p.direct >= 3, goal: 'Land 3 direct hits' },
  { id: 'frost', ready: p.bosses >= 1, goal: 'Defeat a boss' },
] as const;

export const blasts = (p: Profile) => [
  { id: 'classic', ready: true, goal: 'Standard issue' },
  { id: 'plasma', ready: p.multi >= 1, goal: 'Get a multi-kill' },
  { id: 'nova', ready: p.airborne >= 1, goal: 'Get an airborne kill' },
] as const;

export function dailyChallenge(date = new Date()) {
  const daily = date.toISOString().slice(0, 10);
  const seed = Math.floor(date.getTime() / 86400000);
  const arena: ArenaId = (['yard', 'crossfire', 'spire'] as const)[seed % 3];
  const theme: ThemeType = seed % 2 ? 'DEFAULT' : 'CHRISTMAS';
  return { daily, seed, arena, theme };
}

export function leaderboard(profile: Profile, daily?: string) {
  return profile.scores.filter(run => run.daily === daily);
}

export function recordRun(profile: Profile, state: GameState, arena: ArenaId, daily?: string) {
  const run: Run = {
    score: state.score, kills: state.enemiesKilled, wave: state.wave ?? 1,
    arena, name: profile.name.trim() || 'Player', ...(daily ? { daily } : {}),
  };
  const best = leaderboard(profile, daily)[0]?.score ?? 0;
  const scores = [...profile.scores.filter(r => r.daily === daily), run]
    .sort((a, b) => b.score - a.score || b.wave - a.wave).slice(0, 10);
  const updated: Profile = {
    ...profile, kills: profile.kills + run.kills, direct: profile.direct + (state.directHits ?? 0),
    bosses: profile.bosses + (state.bossKills ?? 0), multi: profile.multi + (state.multiKills ?? 0),
    airborne: profile.airborne + (state.airKills ?? 0),
    scores: [...profile.scores.filter(r => daily ? !r.daily : r.daily === dailyChallenge().daily), ...scores],
  };
  const unlocks = [
    ...Object.values(arenas).filter(a => profile.kills < a.kills && updated.kills >= a.kills).map(a => a.name),
    ...skins(updated).filter((s, i) => s.ready && !skins(profile)[i].ready).map(s => s.id + ' launcher'),
    ...blasts(updated).filter((s, i) => s.ready && !blasts(profile)[i].ready).map(s => s.id + ' blast'),
  ];
  return { profile: updated, run, best: Math.max(run.score, best), newBest: run.score > best, unlocks };
}
