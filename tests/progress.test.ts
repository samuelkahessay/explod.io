import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyChallenge, leaderboard, loadProfile, recordRun, skins, blasts } from '@/utils/progress';

const round = { isRunning: false, isPaused: false, playerHealth: 0, adsProgress: 0, timeElapsed: 10, score: 750,
  enemiesKilled: 5, directHits: 3, airKills: 1, multiKills: 1, wave: 2 };

test('all timezones get the same challenge and arena until UTC midnight', () => {
  const today = dailyChallenge(new Date('2026-12-26T18:00:00Z'));
  assert.deepEqual(today, dailyChallenge(new Date('2026-12-26T23:59:59Z')));
  const tomorrow = dailyChallenge(new Date('2026-12-27T00:00:00Z'));
  assert.notEqual(today.seed, tomorrow.seed);
  assert.notEqual(today.arena, tomorrow.arena);
});

test('only new achievements announce unlocks, daily and solo records stay separate', () => {
  const first = recordRun(loadProfile(), round, 'yard');
  assert.equal(first.unlocks.length, 4);
  assert.equal(skins(first.profile)[1].ready, true);
  assert.equal(blasts(first.profile)[2].ready, true);
  const again = recordRun(first.profile, round, 'crossfire');
  assert.equal(again.newBest, false);
  assert.deepEqual(again.unlocks, []);
  const daily = recordRun(again.profile, { ...round, score: 20 }, 'spire', '2026-12-26');
  assert.equal(daily.best, 20);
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
    saveProfile({ ...profile, arena: 'spire', skin: 'frost' });
    assert.equal(loadProfile().arena, 'yard');
    assert.equal(loadProfile().skin, 'classic');
    storage = '{broken';
    assert.equal(loadProfile().kills, 0);
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
