'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Game, type PerfStats } from '../game/core/Game';
import { GameState } from '../game/types/GameTypes';
import { GAME_CONFIG } from '@/config/gameConfig';
import { arenas } from '@/config/loadout';
import { dailyChallenge, loadProfile, recordRun, saveProfile } from '@/utils/progress';
import { loadControls, saveControls, type ControlSettings } from '@/utils/controls';
import { ShareScore } from './Scoreboard';
import ControlSettingsPanel from './ControlSettingsPanel';
import CombatFeedback from './CombatFeedback';
import { unlockAudio } from '@/utils/cues';
import { getTheme } from '@/utils/settings';
import HUD from './HUD';
import Crosshair from './Crosshair';
import MenuButton from './MenuButton';
import PerfOverlay from './PerfOverlay';
import TouchControls from './TouchControls';
import TouchHUD from './TouchHUD';

const prefersTouch = () =>
  window.matchMedia('(pointer: coarse)').matches || !('requestPointerLock' in Element.prototype);

const GameCanvas = ({ daily }: { daily: boolean }) => {
  const [session] = useState(() => {
    const profile = loadProfile();
    const challenge = daily ? dailyChallenge() : undefined;
    return {
      theme: challenge?.theme ?? getTheme(),
      daily: challenge?.daily,
      seed: challenge?.seed,
      arena: challenge?.arena ?? profile.arena,
      skin: profile.skin,
      blast: profile.blast,
    };
  });
  const { theme } = session;
  const [settings, setSettings] = useState(loadControls);
  const [report, setReport] = useState<ReturnType<typeof recordRun> | null>(null);
  const [saved, setSaved] = useState(true);
  const [showStats, setShowStats] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const showGameOverRef = useRef(false);
  const lastPointerRef = useRef<string | null>(null);

  const [gameState, setGameState] = useState<GameState>({
    isRunning: false,
    isPaused: false,
    score: 0,
    playerHealth: GAME_CONFIG.PLAYER.HEALTH,
    enemiesKilled: 0,
    timeElapsed: 0,
    adsProgress: 0,
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [isTouch, setIsTouch] = useState(prefersTouch);
  const [showGameOver, setShowGameOver] = useState(false);
  const [perfStats, setPerfStats] = useState<PerfStats | null>(null);
  const [initFailed, setInitFailed] = useState(false);
  const [pointerLockFailed, setPointerLockFailed] = useState(false);

  const handleLockError = useCallback(() => setPointerLockFailed(true), []);

  // Start, resume or retry, with fingers or with the mouse
  const begin = useCallback((withTouch: boolean) => {
    const game = gameRef.current;
    if (!game) return;
    setIsTouch(withTouch);
    setPointerLockFailed(false);
    showGameOverRef.current = false;
    setShowGameOver(false);
    setReport(null);
    game.begin(withTouch);
    setIsPlaying(true);
  }, []);

  // Pause
  const halt = useCallback(() => {
    gameRef.current?.halt();
    setIsPlaying(false);
  }, []);

  // Keep ref in sync with state
  useEffect(() => {
    showGameOverRef.current = showGameOver;
  }, [showGameOver]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let game: Game;
    try {
      game = new Game(container, theme, session);
    } catch (error) {
      console.error('Could not initialize Explod.io', error);
      const failure = window.setTimeout(() => setInitFailed(true), 0);
      return () => window.clearTimeout(failure);
    }
    gameRef.current = game;

    // Subscribe to state updates
    game.onStateUpdate = (newState: GameState) => {
      setGameState(newState);

      // Check for game over - use ref to avoid stale closure
      if (newState.playerHealth <= 0 && !showGameOverRef.current) {
        setShowGameOver(true);
        showGameOverRef.current = true;
        setIsPlaying(false);
        const result = recordRun(loadProfile(), newState, session.arena, session.daily);
        setSaved(saveProfile(result.profile));
        setReport(result);
      }
    };

    // With a mouse, a round runs while the browser grants pointer lock
    const handleLockChange = () => {
      if (document.pointerLockElement === container) begin(false);
      else halt();
    };

    document.addEventListener('pointerlockchange', handleLockChange);
    document.addEventListener('pointerlockerror', handleLockError);

    // Initialize
    game.init();
    setPerfStats(game.getPerfStats());

    // Cleanup
    return () => {
      document.removeEventListener('pointerlockchange', handleLockChange);
      document.removeEventListener('pointerlockerror', handleLockError);
      gameRef.current = null;
      game.onStateUpdate = null;
      game.dispose();
    };
  }, [begin, halt, handleLockError, session, theme]);

  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;
    game.aimAssist = settings.aimAssist;
    game.sensitivity = settings.sensitivity;
  }, [settings]);

  const changeSettings = (value: ControlSettings) => {
    setSettings(value);
    saveControls(value);
    if (value.sound) unlockAudio();
  };

  useEffect(() => {
    const game = gameRef.current;
    if (!game || !isPlaying) return;
    const interval = window.setInterval(() => setPerfStats(game.getPerfStats()), 250);
    return () => window.clearInterval(interval);
  }, [isPlaying]);

  // Nothing takes a finger away from the page the way pointer lock ends for a
  // mouse, so another app, tab or window has to pause a touch round here
  useEffect(() => {
    if (!isPlaying || !isTouch) return;
    document.addEventListener('visibilitychange', halt);
    window.addEventListener('blur', halt);
    return () => {
      document.removeEventListener('visibilitychange', halt);
      window.removeEventListener('blur', halt);
    };
  }, [halt, isPlaying, isTouch]);

  // Whatever pressed the button plays the round. A mouse has to be captured first.
  const handleClick = useCallback(() => {
    const container = containerRef.current;
    if (!gameRef.current || !container || document.pointerLockElement === container) return;

    unlockAudio(settings.sound);
    const isMouse = lastPointerRef.current ? lastPointerRef.current === 'mouse' : !isTouch;
    if (!isMouse || !container.requestPointerLock) {
      begin(true);
      return;
    }
    setPointerLockFailed(false);
    try {
      container.requestPointerLock()?.catch(handleLockError);
    } catch {
      handleLockError();
    }
  }, [begin, handleLockError, isTouch, settings.sound]);

  if (initFailed) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
        <p role="alert" className="text-xl">The game could not start. It needs a browser with WebGL 2 turned on.</p>
        <Link href="/" className="underline">Back to home</Link>
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-dvh bg-black"
      onPointerDownCapture={(event) => { lastPointerRef.current = event.pointerType; }}
    >
      <div
        ref={containerRef}
        className="w-full h-full cursor-crosshair"
        onClick={handleClick}
      />

      {showStats && isPlaying && !isTouch && <PerfOverlay stats={perfStats} />}

      {/* HUD Overlay */}
      {isPlaying && isTouch && (
        <TouchHUD
          health={gameState.playerHealth}
          maxHealth={GAME_CONFIG.PLAYER.HEALTH}
          score={gameState.score}
          enemiesKilled={gameState.enemiesKilled}
          fps={perfStats?.fps ?? 0}
          theme={theme}
        />
      )}
      {isPlaying && !isTouch && !showGameOver && (
        <HUD
          health={gameState.playerHealth}
          maxHealth={GAME_CONFIG.PLAYER.HEALTH}
          score={gameState.score}
          enemiesKilled={gameState.enemiesKilled}
          theme={theme}
        />
      )}

      {/* Crosshair - Dynamic based on ADS */}
      {isPlaying && !showGameOver && (
        <Crosshair adsProgress={gameState.adsProgress} />
      )}

      {isPlaying && isTouch && <TouchControls game={gameRef} onPause={halt} settings={settings} />}
      {isPlaying && (
        <>
          <div className={isTouch ? 'wave-note touch-wave' : 'wave-note'}>
            <b>{gameState.boss ? 'Boss ' + gameState.bossHealth + '%' : 'Wave ' + (gameState.wave ?? 1)}
              {(gameState.combo ?? 0) > 1 && <span className="text-orange-300"> · {gameState.combo}×</span>}
            </b>
            {gameState.bonus && <em>{gameState.bonus}</em>}
          </div>
          <CombatFeedback state={gameState} touch={isTouch} settings={settings} />
        </>
      )}

      {!isPlaying && <div className="game-overlay p-safe">
        <section className="game-panel">
          <p className="caption">{session.daily ? 'Daily · ' + session.daily : 'Solo'} · {arenas[session.arena].name}</p>
          {showGameOver && report ? (
            <>
              <h1>{report.newBest ? 'New best!' : 'Game over'}</h1>
              <div>
                <strong className="text-4xl tabular-nums">{report.run.score.toLocaleString()}</strong>
                <p>Best {report.best.toLocaleString()} · Wave {report.run.wave}</p>
                <p className="text-sm text-stone-300">{report.run.kills} kills · {gameState.directHits ?? 0} direct hits · {Math.floor(gameState.timeElapsed)}s survived</p>
              </div>
              {report.unlocks.length > 0 && <p className="text-orange-300">Unlocked {report.unlocks.join(', ')}</p>}
              {!saved && <p role="alert">Device storage unavailable. Score not saved.</p>}
              <MenuButton onPress={handleClick} className="play">Play again</MenuButton>
              <ShareScore run={report.run} />
            </>
          ) : (
            <>
              <h1>{gameState.isRunning ? 'Paused' : theme === 'CHRISTMAS' ? "Santa's Defense" : 'Rocket Arena'}</h1>
              {!gameState.isRunning && (
                <div className="text-sm text-stone-300">
                  {session.daily && <p>Same arena and enemy lineup for everyone until midnight UTC.</p>}
                  {isTouch ? <>
                    <p>{settings.leftHanded ? 'Right thumb moves. Left thumb looks.' : 'Left thumb moves. Right thumb looks.'}</p>
                    <p>Hold Fire and drag to aim. Turn sideways for a wider view.</p>
                  </> : <p>WASD to move · Mouse to aim and fire · Space to jump · Esc to pause</p>}
                </div>
              )}
              <MenuButton onPress={handleClick} className="play">
                {gameState.isRunning ? 'Resume' : isTouch ? 'Tap to play' : 'Click to play'}
              </MenuButton>
              <details>
                <summary>Controls &amp; feedback</summary>
                <ControlSettingsPanel settings={settings} onChange={changeSettings} />
                {!isTouch && <label className="flex gap-2 py-2"><input type="checkbox" checked={showStats} onChange={e => setShowStats(e.target.checked)} />Performance overlay</label>}
              </details>
            </>
          )}
          {pointerLockFailed && <p role="alert">Mouse capture failed. Click play again or use a browser with pointer lock.</p>}
          <Link href="/">Back to menu</Link>
        </section>
      </div>}
    </div>
  );
};

export default GameCanvas;
