'use client';

import { useEffect, useRef, useState } from 'react';
import type { GameState } from '@/game/types/GameTypes';
import { advanceLesson, type ControlSettings, type Lesson } from '@/utils/controls';
import { playCue } from '@/utils/cues';
import MenuButton from './MenuButton';

interface Props {
  state: GameState;
  touch: boolean;
  settings: ControlSettings;
}

const SLOW_TIME_HOLD_MS = 1800;
const lessonKey = 'explodio-lesson';

function loadLesson(): Lesson {
  try {
    const saved = window.localStorage.getItem(lessonKey);
    if (saved === 'slow' || saved === 'jump' || saved === 'done') return saved;
  } catch {}
  return 'fire';
}

function Coach({ state, touch, settings }: Props) {
  const [lesson, setLesson] = useState(loadLesson);
  const next = advanceLesson(lesson, state);
  useEffect(() => {
    if (next === lesson) return;
    const timer = setTimeout(() => setLesson(next), lesson === 'slow' ? SLOW_TIME_HOLD_MS : 0);
    return () => clearTimeout(timer);
  }, [lesson, next]);

  useEffect(() => {
    try {
      window.localStorage.setItem(lessonKey, lesson);
    } catch {}
    if (lesson === 'done' || touch) return;
    const skip = (event: KeyboardEvent) => {
      if (event.code === 'KeyH') setLesson('done');
    };
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, [lesson, touch]);

  if (lesson === 'done') return null;
  const [title, hint] = {
    fire: ['Fire', touch ? 'Hold orange. Drag to aim.' : 'Hold left click to fire.'],
    slow: ['Bullet time', 'Exit scope and release controls to slow time.'],
    jump: ['Rocket jump', touch ? 'Aim down. Slide Jump to Fire.' : 'Aim down. Press Space and fire.'],
  }[lesson];
  return (
    <div className={`inset-safe absolute flex justify-center pt-28 ${settings.leftHanded ? 'short:justify-end' : 'short:justify-start'} short:px-2 short:pt-[66px]`}>
      <div className="flex h-fit max-w-[94%] items-center gap-2 rounded-xl border border-white/15 bg-[#17181b]/95 pl-3 text-xs leading-tight shadow-md short:max-w-[38%]">
        <div role="status" className="py-1.5">
          <div className="font-black tracking-wider text-[#ff642e] uppercase">{title}</div>
          {hint}
        </div>
        {touch ? (
          <MenuButton onPress={() => setLesson('done')} className="pointer-events-auto min-h-11 min-w-11 rounded-lg font-bold underline">
            Skip
          </MenuButton>
        ) : <span className="shrink-0 pr-3 text-stone-300">H to skip</span>}
      </div>
    </div>
  );
}

export default function CombatFeedback(props: Props) {
  const { state, settings } = props;
  const previous = useRef(state);
  const hit = useRef<SVGPathElement>(null);
  const damage = useRef<HTMLDivElement>(null);
  const bearing = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const last = previous.current;
    previous.current = state;
    if ((state.shots ?? 0) > (last.shots ?? 0)) playCue('shot', settings);
    if ((state.hits ?? 0) > (last.hits ?? 0)) {
      hit.current?.animate([{ opacity: 1 }, { opacity: 0 }], 240);
      playCue('hit', settings);
    }
    if (state.playerHealth < last.playerHealth) {
      damage.current?.animate([{ opacity: 1 }, { opacity: 0 }], 350);
      if (state.damageAngle != null) {
        bearing.current?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], 850);
      }
      playCue('damage', settings);
    }
  }, [settings, state]);

  const cooldown = state.cooldown ?? 0;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none font-sans font-bold text-[#faf7ef]">
      <div aria-hidden ref={damage} className="absolute inset-0 opacity-0 shadow-[inset_0_0_48px_10px_#ff4527]" />
      <div aria-hidden ref={bearing} className="absolute top-1/2 left-1/2 size-32 -translate-1/2 opacity-0"
        style={{ transform: 'rotate(' + (state.damageAngle ?? 0) + 'rad)' }}>
        <svg viewBox="0 0 40 16" className="mx-auto w-10 drop-shadow-md"><path d="M0 16 20 0 40 16 20 10Z" fill="#ff4625" stroke="#ffb095"/></svg>
      </div>
      <svg viewBox="0 0 60 60" aria-hidden strokeWidth="3" className="absolute top-1/2 left-1/2 size-[60px] -translate-1/2 fill-none drop-shadow-sm">
        {cooldown > 0 && (
          <g transform="rotate(-90 30 30)">
            <circle cx="30" cy="30" r="26" stroke="#17181ba6" />
            <circle cx="30" cy="30" r="26" stroke="#ff642e" pathLength="1" strokeDasharray="1" strokeDashoffset={cooldown} />
          </g>
        )}
        <path ref={hit} d="M14 14l8 8M46 14l-8 8M14 46l8-8M46 46l-8-8" stroke="#ff642e" opacity="0" />
      </svg>
      {(state.timeScale ?? 1) < 0.5 && (
        <div className={`inset-safe absolute flex items-start px-2 pt-[68px] ${settings.leftHanded ? 'justify-start' : 'justify-end'}`}>
          <span className="rounded bg-[#17181b]/90 px-2 py-1 text-[10px] font-black tracking-wider text-[#ff642e]">
            SLOW TIME
          </span>
        </div>
      )}
      <Coach {...props} />
    </div>
  );
}
