'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Game, type PerfStats } from '../game/core/Game';
import { GameState } from '../game/types/GameTypes';
import { GAME_CONFIG } from '@/config/gameConfig';
import { ThemeType } from '@/config/themeConfig';
import { getTheme } from '@/utils/settings';
import HUD from './HUD';
import Crosshair from './Crosshair';
import MenuButton from './MenuButton';
import PerfOverlay from './PerfOverlay';
import TouchControls from './TouchControls';
import TouchHUD from './TouchHUD';

interface GameCanvasProps {
  onGameOver?: (score: number) => void;
}

const prefersTouch = () =>
  window.matchMedia('(pointer: coarse)').matches || !('requestPointerLock' in Element.prototype);

const GameCanvas: React.FC<GameCanvasProps> = ({ onGameOver }) => {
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
  const [theme, setTheme] = useState<ThemeType | null>(null);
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
    game.begin(withTouch);
    setIsPlaying(true);
  }, []);

  // Pause
  const halt = useCallback(() => {
    gameRef.current?.halt();
    setIsPlaying(false);
  }, []);

  // Load theme on mount - must complete before game initializes
  useEffect(() => {
    const id = window.setTimeout(() => {
      setTheme(getTheme());
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const isChristmas = theme === 'CHRISTMAS';

  // Keep ref in sync with state
  useEffect(() => {
    showGameOverRef.current = showGameOver;
  }, [showGameOver]);

  // Initialize game - wait for theme to load from localStorage
  useEffect(() => {
    const container = containerRef.current;
    if (!container || theme === null) return;

    let game: Game;
    try {
      game = new Game(container, theme);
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
        if (onGameOver) {
          onGameOver(newState.score);
        }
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
  }, [begin, halt, handleLockError, onGameOver, theme]);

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
  }, [begin, handleLockError, isTouch]);

  if (initFailed) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
        <p role="alert" className="text-xl">The game could not start. It needs a browser with WebGL 2 turned on.</p>
        <Link href="/" className="underline">Back to home</Link>
      </div>
    );
  }

  // Show loading while theme loads
  if (theme === null) {
    return (
      <div className="relative w-full h-dvh bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-red-500 border-t-transparent rounded-full animate-spin mb-4 mx-auto" />
          <p className="text-white text-xl">Loading...</p>
        </div>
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

      {!isTouch && <PerfOverlay stats={perfStats} />}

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

      {isPlaying && isTouch && <TouchControls game={gameRef} onPause={halt} />}

      {/* Start Screen */}
      {!isPlaying && !showGameOver && !gameState.isRunning && (
        <div className="absolute inset-0 flex overflow-y-auto bg-black/70 p-safe">
          <div className="m-auto px-4 text-center">
            <h1 className="text-6xl max-sm:text-4xl short:text-4xl font-bold text-white mb-4 short:mb-1">
              {isChristmas ? "SANTA'S DEFENSE" : 'EXPLOSION FPS'}
            </h1>
            <p className="text-2xl max-sm:text-xl short:text-xl text-gray-300 mb-8 short:mb-4">
              {isChristmas ? 'Defend the North Pole!' : 'Rocket Launcher Arena'}
            </p>
            <MenuButton
              onPress={handleClick}
              className={`px-8 py-4 text-white text-xl font-bold rounded-lg transition-colors ${
                isChristmas
                  ? 'bg-green-600 hover:bg-green-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {isChristmas ? 'SAVE CHRISTMAS' : isTouch ? 'TAP TO PLAY' : 'CLICK TO PLAY'}
            </MenuButton>
            {isTouch ? (
              <div className="mt-8 short:mt-4 text-balance text-gray-300">
                <p>Left thumb moves, right thumb looks.</p>
                <p>Hold the red button to fire, and drag from it to aim.</p>
                <p className="mt-4 hidden portrait:max-sm:block">Turn your phone sideways to see more.</p>
              </div>
            ) : (
              <div className="mt-8 text-gray-400">
                <p className="mb-2">Controls:</p>
                <p>WASD - Move | Mouse - Aim | Left Click - Fire</p>
                <p>Right Click - Scope | Space - Jump | ESC - Pause</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Game Over Screen. It scrolls but does not zoom: the thumbs are still busy, and a zoom would last into the next round. */}
      {showGameOver && (
        <div className="absolute inset-0 flex touch-pan-y overflow-y-auto bg-black/80 p-safe">
          <div className="m-auto px-4 text-center">
            <h1 className="text-6xl max-sm:text-4xl short:text-4xl font-bold text-red-500 mb-4 short:mb-1">
              {isChristmas ? 'CHRISTMAS LOST' : 'GAME OVER'}
            </h1>
            <div className="text-white mb-8 short:mb-4">
              <p className="text-3xl short:text-2xl mb-2 short:mb-0">Score: {gameState.score.toLocaleString()}</p>
              <p className="text-xl text-gray-400">
                {isChristmas ? 'Invaders Defeated' : 'Enemies Killed'}: {gameState.enemiesKilled}
              </p>
              <p className="text-xl text-gray-400">
                Time Survived: {Math.floor(gameState.timeElapsed)}s
              </p>
            </div>
            <MenuButton
              onPress={handleClick}
              className={`px-8 py-4 text-white text-xl font-bold rounded-lg transition-colors ${
                isChristmas
                  ? 'bg-green-600 hover:bg-green-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {isChristmas ? 'TRY AGAIN' : 'PLAY AGAIN'}
            </MenuButton>
          </div>
        </div>
      )}

      {/* Paused Screen */}
      {!isPlaying && !showGameOver && gameState.isRunning && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
          <div className="text-center text-white">
            <h2 className="text-4xl font-bold mb-4">PAUSED</h2>
            <MenuButton onPress={handleClick} className="rounded bg-white/20 px-6 py-3 text-xl hover:bg-white/30">
              Resume
            </MenuButton>
          </div>
        </div>
      )}

      {pointerLockFailed && (
        <p role="alert" className="pointer-events-none absolute inset-x-0 bottom-6 px-4 text-center text-white">
          Could not capture mouse control. Click the game button to try again in a desktop browser.
        </p>
      )}
    </div>
  );
};

export default GameCanvas;
