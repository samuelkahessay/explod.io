import test from 'node:test';
import assert from 'node:assert/strict';
import { armory, dailyChallenge, leaderboard, loadProfile, recordRun } from '@/utils/progress';

const round = { isRunning: false, isPaused: false, playerHealth: 0, adsProgress: 0, timeElapsed: 10, score: 750,
  enemiesKilled: 5, directHits: 3, airKills: 1, multiKills: 1, wave: 2 };

test('all timezones get the same challenge and arena until UTC midnight', () => {
  const today = dailyChallenge(new Date('2026-12-26T18:00:00Z'));
  assert.deepEqual(today, dailyChallenge(new Date('2026-12-26T23:59:59Z')));
  const tomorrow = dailyChallenge(new Date('2026-12-27T00:00:00Z'));
  assert.notEqual(today.seed, tomorrow.seed);
  assert.notEqual(today.arena, tomorrow.arena);
});

test('one run announces every new arena, launcher and blast in Armory order, only once', () => {
  const sweep = { ...round, enemiesKilled: 15, bossKills: 1 };
  const first = recordRun(loadProfile(), sweep, 'yard');
  assert.deepEqual(first.unlocks, [
    'Crossfire', 'Skyline', 'solar launcher', 'frost launcher', 'plasma blast', 'nova blast',
  ]);
  assert.deepEqual(recordRun(first.profile, sweep, 'yard').unlocks, []);
});

test('career totals unlock only the items that crossed their thresholds', () => {
  const start = recordRun(loadProfile(), {
    ...round, enemiesKilled: 4, directHits: 2, airKills: 0, multiKills: 0,
  }, 'yard');
  assert.deepEqual(start.unlocks, []);
  const next = recordRun(start.profile, {
    ...round, enemiesKilled: 1, directHits: 1, airKills: 0, multiKills: 0,
  }, 'yard');
  assert.deepEqual(next.unlocks, ['Crossfire', 'solar launcher']);
  const near = recordRun(next.profile, { ...round, enemiesKilled: 9 }, 'crossfire');
  assert.deepEqual(near.unlocks, ['plasma blast', 'nova blast']);
  const last = recordRun(near.profile, { ...round, enemiesKilled: 1, bossKills: 1 }, 'crossfire');
  assert.deepEqual(last.unlocks, ['Skyline', 'frost launcher']);
});

test('daily runs can use a locked arena without changing solo selection or scores', () => {
  const first = recordRun(loadProfile(), round, 'yard');
  assert.deepEqual(first.unlocks, ['Crossfire', 'solar launcher', 'plasma blast', 'nova blast']);
  const options = armory(first.profile);
  assert.equal(options.skins.find(item => item.id === 'solar')?.ready, true);
  assert.equal(options.blasts.find(item => item.id === 'nova')?.ready, true);
  assert.equal(options.arenas.find(item => item.id === 'spire')?.ready, false);
  const again = recordRun(first.profile, round, 'crossfire');
  assert.equal(again.newBest, false);
  assert.deepEqual(again.unlocks, []);
  const challenge = dailyChallenge(new Date('2026-12-26T18:00:00Z'));
  const daily = recordRun(again.profile, { ...round, score: 20 }, challenge.arena, challenge.daily);
  assert.equal(daily.run.arena, 'spire');
  assert.equal(daily.profile.arena, 'yard');
  assert.deepEqual(daily.unlocks, ['Skyline']);
  assert.equal(daily.best, 20);
  assert.deepEqual(leaderboard(daily.profile, challenge.daily), [daily.run]);
  assert.equal(leaderboard(daily.profile)[0].score, 750);
  assert.equal(leaderboard(daily.profile, '2026-12-27').length, 0);
});

test('a leaderboard keeps the ten highest results and player names', () => {
  let profile = loadProfile();
  for (let score = 0; score < 15; score++) {
    profile = recordRun({ ...profile, name: 'P' + score }, { ...round, score }, 'yard').profile;
  }
  assert.equal(leaderboard(profile).length, 10);
  assert.equal(leaderboard(profile)[0].name, 'P14');
});

test('saved loadout and scores survive a reload, locked gear stays locked', async () => {
  const { saveProfile } = await import('@/utils/progress');
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let storage: string | null = null;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => storage, setItem: (_key: string, value: string) => { storage = value; },
  } });
  try {
    const first = recordRun(loadProfile(), round, 'yard');
    const profile = { ...first.profile, arena: 'crossfire', skin: 'solar', blast: 'nova' } as const;
    assert.ok(saveProfile(profile));
    assert.deepEqual(loadProfile(), profile);
    saveProfile({ ...profile, arena: 'spire', skin: 'frost', blast: 'plasma', multi: 0 });
    assert.deepEqual(loadProfile(), { ...profile, arena: 'yard', skin: 'classic', blast: 'classic', multi: 0 });
    storage = JSON.stringify({ ...profile, arena: '__proto__', skin: 'nova', blast: 'solar' });
    assert.deepEqual(loadProfile(), { ...profile, arena: 'yard', skin: 'classic', blast: 'classic' });
    storage = JSON.stringify({ ...profile, arena: ['crossfire'] });
    assert.deepEqual(loadProfile(), { ...profile, arena: 'yard' });
    storage = JSON.stringify({ ...profile, kills: -1, direct: 3.5, airborne: '1' });
    assert.deepEqual(loadProfile(), {
      ...profile, kills: 0, direct: 0, airborne: 0, arena: 'yard', skin: 'classic', blast: 'classic',
    });
    storage = '{broken';
    assert.equal(loadProfile().kills, 0);
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
