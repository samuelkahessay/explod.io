'use client';

import React from 'react';
import { ThemeType } from '@/config/themeConfig';
import { getHealthColor } from './HUD';

interface TouchHUDProps {
  health: number;
  maxHealth: number;
  score: number;
  enemiesKilled: number;
  fps: number;
  theme: ThemeType;
}

/** The HUD for a phone: small and at the top, because the thumbs cover the bottom. */
const TouchHUD: React.FC<TouchHUDProps> = ({ health, maxHealth, score, enemiesKilled, fps, theme }) => {
  const isChristmas = theme === 'CHRISTMAS';
  const healthPercent = (health / maxHealth) * 100;
  const panel = `rounded-lg px-2.5 text-white ${
    isChristmas ? 'border border-green-500/50 bg-red-900/70' : 'bg-black/55'
  }`;

  return (
    <div className="inset-safe pointer-events-none absolute grid grid-cols-[1fr_auto_1fr] items-start gap-2 p-2 text-xs font-bold">
      <div className={`${panel} justify-self-start py-1.5`}>
        <div className="flex items-center gap-1.5">
          <span aria-hidden>{isChristmas ? '🎄' : '❤️'}</span>
          <div className="h-2 w-16 overflow-hidden rounded-full bg-black/50">
            <div className={`h-full ${getHealthColor(healthPercent, isChristmas)}`} style={{ width: `${healthPercent}%` }} />
          </div>
          <span aria-label="Health" className="w-6 text-right tabular-nums">{health}</span>
        </div>
        <div className="mt-1 flex justify-between">
          <span>{isChristmas ? '🎁 Gifts' : 'Kills'} {enemiesKilled}</span>
          <span className="font-normal text-white/70 tabular-nums">{fps} fps</span>
        </div>
      </div>

      <div className={`${panel} py-1 text-xl ${isChristmas ? 'text-yellow-300' : ''}`}>
        {score.toLocaleString()}
      </div>
    </div>
  );
};

export default TouchHUD;
