'use client';

import { arenas, type ArenaId } from '@/config/loadout';
import { skins, blasts, type Profile } from '@/utils/progress';

export default function Armory({ profile, change }: { profile: Profile; change: (p: Profile) => void }) {
  return <div className="armory">
    <label className="caption">Player name
      <input maxLength={14} value={profile.name} placeholder="Player" autoComplete="off"
        onChange={event => change({ ...profile, name: event.target.value })} />
    </label>
    <h3 className="caption">Solo arena · {profile.kills} career kills</h3>
    {(Object.keys(arenas) as ArenaId[]).map(id => {
      const { name, hint, kills } = arenas[id];
      const ready = profile.kills >= kills;
      return <button key={id} className="option" disabled={!ready} aria-pressed={profile.arena === id}
        onClick={() => change({ ...profile, arena: id })}>
        <b>{name}</b><small>{ready ? hint : 'Unlock at ' + kills + ' kills'}</small>
      </button>;
    })}
    <h3 className="caption">Launcher</h3>
    {skins(profile).map(item => <button key={item.id} className="option" disabled={!item.ready}
      aria-pressed={profile.skin === item.id} onClick={() => change({ ...profile, skin: item.id })}>
      <b>{item.id}</b><small>{item.ready ? 'Available' : item.goal}</small>
    </button>)}
    <h3 className="caption">Explosion</h3>
    {blasts(profile).map(item => <button key={item.id} className="option" disabled={!item.ready}
      aria-pressed={profile.blast === item.id} onClick={() => change({ ...profile, blast: item.id })}>
      <b>{item.id}</b><small>{item.ready ? 'Available' : item.goal}</small>
    </button>)}
  </div>;
}
