'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getTheme, setTheme } from '@/utils/settings';
import { dailyChallenge, loadProfile, saveProfile, type Profile } from '@/utils/progress';
import { arenas } from '@/config/loadout';
import Armory from '@/components/Armory';
import { Scoreboard } from '@/components/Scoreboard';
import RocketArt from '@/components/RocketArt';

export default function Home() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [snow, setSnow] = useState(true);
  const [menu, setMenu] = useState<'armory' | 'scores' | null>(null);
  const [today, setToday] = useState(false);
  const [saved, setSaved] = useState(true);
  const [challenge, setChallenge] = useState<ReturnType<typeof dailyChallenge>>();
  useEffect(() => {
    const refresh = () => {
      setProfile(loadProfile());
      setSnow(getTheme() === 'CHRISTMAS');
      setChallenge(dailyChallenge());
    };
    const id = window.setTimeout(refresh, 0);
    const timer = window.setInterval(() => setChallenge(dailyChallenge()), 30000);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearTimeout(id);
      window.clearInterval(timer);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);

  return <main className={'lobby p-safe ' + (snow ? 'winter' : '')}>
    <div className="lobby-inner">
      <header className="lobby-head">
        <button className="pilot" onClick={() => setMenu('armory')} aria-label="Edit player and loadout">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m12 2 9 5v10l-9 5-9-5V7Z"/><path d="m8 14 4-5 4 5"/>
          </svg>
          <span>{profile?.name.trim() || 'Player'}</span>
        </button>
        <button className="theme-switch" aria-pressed={snow} onClick={() => {
          setTheme(snow ? 'DEFAULT' : 'CHRISTMAS');
          setSnow(!snow);
        }}>Christmas <i>{snow ? 'ON' : 'OFF'}</i></button>
      </header>
      <div className="launch">
        <RocketArt snow={snow}/>
        <section className="choices">
          <p className="caption">{snow ? "Santa's Defense" : 'Rocket launcher arena'}</p>
          <h1>EXPLOD<span>.IO</span></h1>
          <p className="lede">Stand still to slow time. Fire at your feet to fly.</p>
          <nav aria-label="Play">
            <Link href="/game" className="mode primary"><b>Play solo</b><small>{arenas[profile?.arena ?? 'yard'].name}</small></Link>
            <Link href="/game?mode=daily" className="mode"><b>Daily challenge</b><small>{challenge && arenas[challenge.arena].name}</small></Link>
            <Link href="/duel" className="mode"><b>Local duel</b><small>2 players · 1 device</small></Link>
          </nav>
          <div className="extras">
            <button onClick={() => setMenu('armory')}>Armory</button>
            <button onClick={() => setMenu('scores')}>Leaderboard</button>
          </div>
        </section>
      </div>
    </div>
    {menu && profile && <dialog className="modal" aria-label={menu === 'armory' ? 'Armory' : 'Leaderboard'}
      ref={node => { if (node && !node.open) node.showModal(); }} onClose={() => setMenu(null)}>
      <div className="modal-head"><h2>{menu === 'armory' ? 'Armory' : 'Leaderboard'}</h2>
        <button className="close" aria-label="Close" onClick={() => setMenu(null)}>×</button>
      </div>
      {menu === 'armory' ? <>
        {!saved && <p role="alert">Device storage is unavailable. Changes cannot be saved.</p>}
        <Armory profile={profile} change={value => { setProfile(value); setSaved(saveProfile(value)); }}/>
      </> : <>
        <div className="switch-row">
          <button aria-pressed={!today} onClick={() => setToday(false)}>Solo</button>
          <button aria-pressed={today} onClick={() => setToday(true)}>Daily</button>
        </div>
        <Scoreboard profile={profile} daily={today ? challenge?.daily : undefined}/>
      </>}
    </dialog>}
  </main>;
}
