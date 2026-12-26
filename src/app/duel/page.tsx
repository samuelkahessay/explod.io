'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { DuelGame, SIDES, TARGET, type Side } from '../../game/duel/DuelGame';
import { DuelControls, STICK_RADIUS } from '../../game/duel/DuelControls';
import { drawDuel } from '../../game/duel/drawDuel';
import { playCue, unlockAudio } from '@/utils/cues';
import { loadControls } from '@/utils/controls';
import styles from './page.module.css';

function status(game: DuelGame) {
  const phase = game.phase;
  const winner = phase.kind === 'round' || phase.kind === 'match' ? phase.winner : null;
  const label = winner === null ? 'Draw' : `P${winner + 1} wins`;
  return {
    kind: phase.kind,
    round: game.round,
    score: game.score.slice(),
    health: game.players.map(p => p.health),
    winner,
    message: phase.kind === 'match' ? label + ' the duel' :
      phase.kind === 'round' ? label :
      phase.kind === 'countdown' ? (phase.remaining > 0.55 ? `Round ${game.round}` : 'Get ready') :
      phase.kind === 'paused' ? 'Paused' : '',
  };
}

function Score({ side, hud }: { side: Side; hud: ReturnType<typeof status> }) {
  return (
    <section className={styles.score} data-side={side} aria-label={`Player ${side + 1}`}>
      <div className={styles.stats}>
        <strong>P{side + 1}</strong>
        <span className={styles.pips} aria-label={`${hud.score[side]} wins`}>
          {Array.from({ length: TARGET }, (_, i) => <i key={i} data-lit={i < hud.score[side]} />)}
        </span>
        <span className={styles.health}>{hud.health[side]} <small>HP</small></span>
      </div>
      <div className={styles.bar}><div style={{ width: `${hud.health[side]}%` }} /></div>
    </section>
  );
}

export default function RocketDuel() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sticks = useRef<(HTMLDivElement | null)[]>([]);
  const game = useRef(new DuelGame());
  const input = useRef(new DuelControls());
  const [hud, setHud] = useState(() => status(new DuelGame()));
  const [settings] = useState(loadControls);
  const [auto, setAuto] = useState([true, true]);
  const active = hud.kind === 'playing' || hud.kind === 'countdown' || hud.kind === 'round';
  const action = hud.kind === 'paused' ? 'Resume' : hud.kind === 'match' ? 'Rematch' : 'Start duel';

  useEffect(() => {
    const match = game.current;
    const controls = input.current;
    const surface = canvas.current;
    if (!surface) return;
    const paint = drawDuel(surface, match);
    let last = performance.now();
    let frame = 0;
    let previous = status(match);
    let rotated = paint();
    function tick(now: number) {
      const dt = Math.max(0, Math.min(0.08, (now - last) / 1000));
      last = now;
      const [first, second] = match.players;
      const reload1 = first.cooldown;
      const reload2 = second.cooldown;
      match.advance(dt, controls.read(rotated));
      if (first.cooldown > reload1 || second.cooldown > reload2) playCue('shot', settings);
      if (first.health < previous.health[0] || second.health < previous.health[1]) playCue('hit', settings);
      if (match.phase.kind === 'round' && previous.kind === 'playing') controls.clear();
      rotated = paint();
      const next = status(match);
      if (next.kind !== previous.kind || next.message !== previous.message ||
          next.health[0] !== previous.health[0] || next.health[1] !== previous.health[1]) {
        setHud(next);
        previous = next;
      }
      for (const side of SIDES) {
        const root = sticks.current[side];
        if (!root) continue;
        const stick = controls.sticks[side];
        root.hidden = !stick;
        if (!stick) continue;
        root.style.left = stick.origin.x + 'px';
        root.style.top = stick.origin.y + 'px';
        root.style.setProperty('--dx', stick.offset.x * STICK_RADIUS + 'px');
        root.style.setProperty('--dy', stick.offset.y * STICK_RADIUS + 'px');
      }
      frame = requestAnimationFrame(tick);
    }
    function pause() {
      controls.clear();
      match.pause();
    }
    function visibility() {
      if (document.hidden) pause();
    }
    function keyboard(event: KeyboardEvent) {
      const down = event.type === 'keydown';
      if (down && (event.metaKey || event.altKey || event.ctrlKey)) return;
      if (down && event.code === 'Escape') {
        if (!event.repeat) {
          if (match.phase.kind === 'paused') match.resume();
          else pause();
        }
        return;
      }
      if (down && (event.code === 'Space' || event.code === 'Enter')) {
        if (event.target instanceof Element && event.target.closest('a,button')) return;
        if (['ready', 'match', 'paused'].includes(match.phase.kind)) {
          event.preventDefault();
          if (!event.repeat) {
            unlockAudio(settings.sound);
            controls.clear();
            if (match.phase.kind === 'paused') match.resume();
            else match.start();
          }
          return;
        }
      }
      if (match.phase.kind === 'paused' || match.phase.kind === 'match') return;
      if (controls.key(event.code, down, event.repeat)) event.preventDefault();
    }
    frame = requestAnimationFrame(tick);
    window.addEventListener('keydown', keyboard);
    window.addEventListener('keyup', keyboard);
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', keyboard);
      window.removeEventListener('keyup', keyboard);
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [settings]);

  function stick(event: PointerEvent<HTMLElement>) {
    if (!active || event.pointerType === 'mouse' ||
        (event.target instanceof Element && event.target.closest('a,button'))) return;
    const side = event.clientX < window.innerWidth / 2 ? 0 : 1;
    event.currentTarget.setPointerCapture(event.pointerId);
    input.current.stick(event.pointerId, side, { x: event.clientX, y: event.clientY });
  }

  function release(event: PointerEvent<HTMLElement>) {
    input.current.release(event.pointerId);
  }

  return (
    <main className={styles.duel}
      onContextMenu={e => e.preventDefault()}
      onPointerDown={stick}
      onPointerMove={e => input.current.move(e.pointerId, { x: e.clientX, y: e.clientY })}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <header className={styles.header}>
        <Link href="/" className={styles.tool} aria-label="Back to home">
          <svg viewBox="0 0 24 24" aria-hidden><path d="M11 4l-8 8 8 8M4 12h17" /></svg>
          <span>Home</span>
        </Link>
        <h1>Rocket <em>Duel</em></h1>
        <button className={styles.tool} disabled={!active} aria-label="Pause duel" onClick={e => {
          e.currentTarget.blur();
          input.current.clear();
          game.current.pause();
        }}>
          <svg viewBox="0 0 24 24" aria-hidden><path d="M8 5v14m8-14v14" strokeWidth="4" /></svg>
          <span>Pause</span>
        </button>
      </header>

      <div className={styles.board}>
        <Score side={0} hud={hud} />
        <div className={styles.round}>Round {hud.round}<small>First to {TARGET}</small></div>
        <Score side={1} hud={hud} />
      </div>

      <div className={styles.stage}>
        <canvas ref={canvas} aria-label="Rocket Duel arena. P1 is orange. P2 is cyan." />
        {hud.kind !== 'playing' && (
          <div className={styles.banner} data-side={hud.winner ?? undefined}>
            <div className={styles.message} role="status">{hud.message}</div>
            {!active && (
              <>
                <button className={styles.play} onClick={e => {
                  e.currentTarget.blur();
                  unlockAudio(settings.sound);
                  input.current.clear();
                  if (hud.kind === 'paused') game.current.resume();
                  else game.current.start();
                }}>{action} <span aria-hidden>▶</span></button>
                {hud.kind === 'ready' && <p>Auto-aim · Dodge the splash</p>}
              </>
            )}
          </div>
        )}
      </div>

      <footer className={styles.keys}>
        <div data-side="0"><b>P1</b> <kbd>WASD</kbd> Move <kbd>Space</kbd> Fire</div>
        <span>Auto-aim</span>
        <div data-side="1"><b>P2</b> <kbd>↑ ← ↓ →</kbd> Move <kbd>Enter</kbd> Fire</div>
      </footer>
      <div className={styles.touch}>
        {SIDES.map(side => (
          <section key={side} data-side={side}>
            <span>P{side + 1} · Drag {side === 0 ? 'left' : 'right'} half</span>
            <button className={styles.auto} aria-pressed={auto[side]}
              aria-label={`Player ${side + 1} auto-fire while touching the stick`}
              onClick={e => {
                e.currentTarget.blur();
                input.current.auto[side] = !auto[side];
                setAuto(input.current.auto.slice());
              }}>Auto {auto[side] ? 'on' : 'off'}</button>
            <button className={styles.fire} disabled={!active} aria-label={`Player ${side + 1} fire`}
              onPointerDown={e => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                input.current.fire(e.pointerId, side);
              }}
              onClick={e => {
                if (e.detail === 0) {
                  input.current.fire(-side - 1, side);
                  input.current.release(-side - 1);
                }
              }}>Fire</button>
          </section>
        ))}
      </div>
      {SIDES.map(side => (
        <div hidden key={side} data-side={side} className={styles.stick} aria-hidden
          ref={node => { sticks.current[side] = node; }} />
      ))}
    </main>
  );
}
