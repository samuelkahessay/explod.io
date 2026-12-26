'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GAME_CONFIG } from '@/config/gameConfig';
import type { Game } from '../game/core/Game';
import type { TouchControl, TouchView } from '../game/core/TouchInput';

interface TouchControlsProps {
  game: React.RefObject<Game | null>;
  onPause: () => void;
}

const RING = GAME_CONFIG.TOUCH.STICK_RADIUS;
const AT_REST: TouchView = { stick: null, fire: false, jump: false, aim: false };

const ICONS = {
  fire: <path d="M12 1l2.5 5.4L20 4l-2.4 5.5L23 12l-5.4 2.5L20 20l-5.5-2.4L12 23l-2.5-5.4L4 20l2.4-5.5L1 12l5.4-2.5L4 4l5.5 2.4z" />,
  jump: <path d="M12 3l8 9h-5v9H9v-9H4z" />,
  aim: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v6M12 16v6M2 12h6M16 12h6" />
    </g>
  ),
  pause: <path d="M6 4h4v16H6zM14 4h4v16h-4z" />,
};

const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="pointer-events-none h-1/2 w-1/2">
    {ICONS[name]}
  </svg>
);

const controlAt = (element: Element | null) =>
  element?.closest<HTMLElement>('[data-control]')?.dataset.control as TouchControl | undefined;

/** Everything the thumbs need during a round. It covers the screen and keeps every touch from the browser. */
const TouchControls: React.FC<TouchControlsProps> = ({ game, onPause }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(AT_REST);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    // Safari's Back gesture and text selection start with a touchstart that
    // nobody prevents, and React only listens to it passively
    const keep = (event: TouchEvent) => event.preventDefault();
    root.addEventListener('touchstart', keep, { passive: false });

    // Nothing is where it was after the phone turns or folds
    const resized = new ResizeObserver(() => {
      const touch = game.current?.touch;
      touch?.releaseAll();
      if (touch) setView(touch.view);
    });
    resized.observe(root);

    return () => {
      root.removeEventListener('touchstart', keep);
      resized.disconnect();
    };
  }, [game]);

  const onDown = (event: React.PointerEvent) => {
    const touch = game.current?.touch;
    const target = event.target as Element;
    const control = controlAt(target);
    if (!touch || !control) return;
    target.setPointerCapture(event.pointerId);
    touch.down(event.pointerId, control, event.clientX, event.clientY);
    setView(touch.view);
  };

  const onMove = (event: React.PointerEvent) => {
    const touch = game.current?.touch;
    if (!touch) return;
    const { pointerId, clientX, clientY } = event;
    touch.move(pointerId, clientX, clientY, controlAt(document.elementFromPoint(clientX, clientY)));
    setView(touch.view);
  };

  const onUp = (event: React.PointerEvent) => {
    const touch = game.current?.touch;
    if (!touch) return;
    touch.up(event.pointerId);
    setView(touch.view);
  };

  const button = (control: 'fire' | 'jump' | 'aim', name: string, look: string, idle = 'bg-black/55') => (
    <button
      type="button"
      data-control={control}
      aria-label={name}
      aria-pressed={control === 'aim' ? view.aim : undefined}
      className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 border-white/80 ${look} ${
        view[control] ? 'bg-white/85 text-black' : `${idle} text-white`
      }`}
    >
      <Icon name={control} />
    </button>
  );

  const { stick } = view;
  return (
    <div
      ref={rootRef}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      className="absolute inset-0 touch-none select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]"
    >
      <div data-control="look" className="absolute inset-0" />
      <div data-control="stick" className="absolute inset-y-0 left-0 w-[45%]" />

      {/* The stick appears under the thumb, but always whole */}
      <div
        className={`pointer-events-none absolute rounded-full border-2 border-white/80 bg-black/30 ${stick ? '' : 'opacity-50'}`}
        style={{
          width: 2 * RING,
          height: 2 * RING,
          margin: -RING,
          left: stick
            ? `clamp(${RING}px + env(safe-area-inset-left), ${stick.center.x}px, 100% - ${RING}px)`
            : `calc(${RING + 20}px + env(safe-area-inset-left))`,
          top: stick
            ? `clamp(${RING}px + env(safe-area-inset-top), ${stick.center.y}px, 100% - ${RING}px - env(safe-area-inset-bottom))`
            : `calc(100% - ${RING + 28}px - env(safe-area-inset-bottom))`,
        }}
      >
        <div
          className="absolute top-1/2 left-1/2 h-12 w-12 rounded-full bg-white/75"
          style={{
            margin: -24,
            transform: stick
              ? `translate(${stick.thumb.x - stick.center.x}px, ${stick.thumb.y - stick.center.y}px)`
              : undefined,
          }}
        />
      </div>

      <div className="inset-safe pointer-events-none absolute">
        {button('fire', 'Fire', 'right-6 bottom-6 h-22 w-22', 'bg-red-700/75')}
        {button('jump', 'Jump', 'right-30 bottom-5 h-16 w-16')}
        {button('aim', 'Aim', 'right-6 bottom-31 h-14 w-14')}
        <button
          type="button"
          aria-label="Pause"
          onPointerDown={onPause}
          onClick={onPause}
          className="pointer-events-auto absolute top-2 right-2 flex h-11 w-11 items-center justify-center rounded-lg border-2 border-white/80 bg-black/55 text-white"
        >
          <Icon name="pause" />
        </button>
      </div>
    </div>
  );
};

export default TouchControls;
