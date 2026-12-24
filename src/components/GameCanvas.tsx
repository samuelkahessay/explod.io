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
import PerfOverlay from './PerfOverlay';

interface GameCanvasProps {
  onGameOver?: (score: number) => void;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ onGameOver }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const showGameOverRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    isRunning: false,
    isPaused: false,
    score: 0,
    playerHealth: GAME_CONFIG.PLAYER.HEALTH,
    enemiesKilled: 0,
    timeElapsed: 0,
    adsProgress: 0,
  });

  const [isLocked, setIsLocked] = useState(false);
  const [showGameOver, setShowGameOver] = useState(false);
  const [theme, setTheme] = useState<ThemeType | null>(null);
  const [perfStats, setPerfStats] = useState<PerfStats | null>(null);
  const [initFailed, setInitFailed] = useState(false);
  const [pointerLockFailed, setPointerLockFailed] = useState(false);

  const handleLockError = useCallback(() => setPointerLockFailed(true), []);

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
        if (onGameOver) {
          onGameOver(newState.score);
        }
      }
    };

    // Handle pointer lock changes
    const handleLockChange = () => {
      const locked = document.pointerLockElement === container;
      setIsLocked(locked);
      const state = game.getState();
      if (!locked) {
        if (state.isRunning && !state.isPaused) game.togglePause();
        return;
      }

      setPointerLockFailed(false);
      if (showGameOverRef.current) {
        game.restart();
        showGameOverRef.current = false;
        setShowGameOver(false);
      }
      if (state.isPaused) game.togglePause();
      else if (!state.isRunning) game.start();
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
  }, [handleLockError, onGameOver, theme]);

  useEffect(() => {
    const game = gameRef.current;
    if (!game || !isLocked) return;
    const interval = window.setInterval(() => setPerfStats(game.getPerfStats()), 250);
    return () => window.clearInterval(interval);
  }, [isLocked]);

  // Start, resume, and restart only after the browser grants pointer lock.
  const handleClick = useCallback(() => {
    const container = containerRef.current;
    if (!gameRef.current || !container || document.pointerLockElement === container) return;

    setPointerLockFailed(false);
    if (!container.requestPointerLock) {
      handleLockError();
      return;
    }
    try {
      container.requestPointerLock()?.catch(handleLockError);
    } catch {
      handleLockError();
    }
  }, [handleLockError]);

  if (initFailed) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
        <p role="alert" className="text-xl">The game could not start. Use a desktop browser with WebGL 2 enabled.</p>
        <Link href="/" className="underline">Back to home</Link>
      </div>
    );
  }

  // Show loading while theme loads
  if (theme === null) {
    return (
      <div className="relative w-full h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-red-500 border-t-transparent rounded-full animate-spin mb-4 mx-auto" />
          <p className="text-white text-xl">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-screen bg-black">
      <div
        ref={containerRef}
        className="w-full h-full cursor-crosshair"
        onClick={handleClick}
      />

      <PerfOverlay stats={perfStats} />

      {/* HUD Overlay */}
      {isLocked && !showGameOver && (
        <HUD
          health={gameState.playerHealth}
          maxHealth={GAME_CONFIG.PLAYER.HEALTH}
          score={gameState.score}
          enemiesKilled={gameState.enemiesKilled}
          theme={theme}
        />
      )}

      {/* Crosshair - Dynamic based on ADS */}
      {isLocked && !showGameOver && (
        <Crosshair adsProgress={gameState.adsProgress} />
      )}

      {/* Start Screen */}
      {!isLocked && !showGameOver && !gameState.isRunning && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70">
          <div className="text-center">
            <h1 className="text-6xl font-bold text-white mb-4">
              {isChristmas ? "SANTA'S DEFENSE" : 'EXPLOSION FPS'}
            </h1>
            <p className="text-2xl text-gray-300 mb-8">
              {isChristmas ? 'Defend the North Pole!' : 'Rocket Launcher Arena'}
            </p>
            <button
              onClick={handleClick}
              className={`px-8 py-4 text-white text-xl font-bold rounded-lg transition-colors ${
                isChristmas
                  ? 'bg-green-600 hover:bg-green-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {isChristmas ? 'SAVE CHRISTMAS' : 'CLICK TO PLAY'}
            </button>
            <div className="mt-8 text-gray-400">
              <p className="mb-2">Controls:</p>
              <p>WASD - Move | Mouse - Aim | Left Click - Fire</p>
              <p>Right Click - Scope | Space - Jump | ESC - Pause</p>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Screen */}
      {showGameOver && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80">
          <div className="text-center">
            <h1 className="text-6xl font-bold text-red-500 mb-4">
              {isChristmas ? 'CHRISTMAS LOST' : 'GAME OVER'}
            </h1>
            <div className="text-white mb-8">
              <p className="text-3xl mb-2">Score: {gameState.score.toLocaleString()}</p>
              <p className="text-xl text-gray-400">
                {isChristmas ? 'Invaders Defeated' : 'Enemies Killed'}: {gameState.enemiesKilled}
              </p>
              <p className="text-xl text-gray-400">
                Time Survived: {Math.floor(gameState.timeElapsed)}s
              </p>
            </div>
            <button
              onClick={handleClick}
              className={`px-8 py-4 text-white text-xl font-bold rounded-lg transition-colors ${
                isChristmas
                  ? 'bg-green-600 hover:bg-green-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {isChristmas ? 'TRY AGAIN' : 'PLAY AGAIN'}
            </button>
          </div>
        </div>
      )}

      {/* Paused Screen */}
      {!isLocked && !showGameOver && gameState.isRunning && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
          <div className="text-center text-white">
            <h2 className="text-4xl font-bold mb-4">PAUSED</h2>
            <button onClick={handleClick} className="rounded bg-white/20 px-6 py-3 text-xl hover:bg-white/30">
              Resume
            </button>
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
