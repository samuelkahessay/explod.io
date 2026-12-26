'use client';

import { useState } from 'react';
import { saveScorecard } from '@/utils/scorecard';
import { arenas } from '@/config/loadout';
import { dailyChallenge, leaderboard, type Profile, type Run } from '@/utils/progress';

export function Scoreboard({ profile, daily }: { profile: Profile; daily?: string }) {
  const scores = leaderboard(profile, daily);
  return (
    <div className="board">
      <p className="caption">{daily ? 'Daily · ' + daily : 'Solo · All arenas'} · On this device</p>
      {scores.length === 0 && <p className="my-5">Finish a run to set the first score.</p>}
      {scores.map((r, i) => (
        <div className="standing" key={i}>
          <span className="caption">{i + 1}</span>
          <div><b>{r.name}</b><div className="text-xs opacity-70">{arenas[r.arena].name} · Wave {r.wave}</div></div>
          <strong>{r.score.toLocaleString()}</strong>
        </div>
      ))}
    </div>
  );
}

export function ShareScore({ run }: { run: Run }) {
  const [status, setStatus] = useState('');
  const line = run.daily ? 'Daily ' + run.daily : 'Solo';
  const title = 'Explod.io · ' + line;
  const text = run.name + ' scored ' + run.score.toLocaleString() + ' in ' + arenas[run.arena].name +
    ' · Wave ' + run.wave + ' · ' + run.kills + ' kills';
  const share = async () => {
    const url = new URL('/game', location.origin);
    if (run.daily && run.daily === dailyChallenge().daily) url.searchParams.set('mode', 'daily');
    if (navigator.share) {
      try {
        await navigator.share({ title, text: title + '\n' + text, url: url.href });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }
    const card = [title, text, url.href].join('\n');
    try {
      await navigator.clipboard.writeText(card);
      setStatus('Scorecard copied');
    } catch {
      setStatus(card);
    }
  };
  return <>
    <div className="switch-row">
      <button type="button" onClick={share}>Share score</button>
      <button type="button" onClick={() => {
        if (!saveScorecard(run)) setStatus('Image export unavailable. Use Share score.');
      }}>Save card</button>
    </div>
    {status && <p role="status" className="select-text whitespace-pre-line text-sm">{status}</p>}
  </>;
}
