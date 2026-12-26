'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GAME_CONFIG } from '@/config/gameConfig';
import { defaultControls, touchLayout, type ControlSettings } from '@/utils/controls';
import type { Game } from '../game/core/Game';
import type { TouchControl, TouchView } from '../game/core/TouchInput';

interface TouchControlsProps {
  game: React.RefObject<Game | null>;
  onPause: () => void;
  settings?: ControlSettings;
}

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
const TouchControls: React.FC<TouchControlsProps> = ({ game, onPause, settings = defaultControls }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const safeRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ width: 320, height: 480, left: 0, top: 0 });
  const layout = touchLayout(area.width, area.height, settings);
  const [view, setView] = useState(AT_REST);

  useEffect(() => {
    const root = rootRef.current;
    const safe = safeRef.current;
    if (!root || !safe) return;

    // Safari's Back gesture and text selection start with a touchstart that
    // nobody prevents, and React only listens to it passively
    const keep = (event: TouchEvent) => event.preventDefault();
    root.addEventListener('touchstart', keep, { passive: false });

    // Nothing is where it was after the phone turns or folds
    const resized = new ResizeObserver(() => {
      setArea(safe.getBoundingClientRect());
      const touch = game.current?.touch;
      touch?.releaseAll();
      if (touch) setView(touch.view);
    });
    resized.observe(safe);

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

  const button = (control: 'fire' | 'jump' | 'aim', name: string) => (
    <button
      type="button"
      data-control={control}
      aria-label={name}
      aria-pressed={control === 'aim' ? view.aim : undefined}
      style={layout[control]}
      className={`pointer-events-auto absolute flex flex-col items-center justify-center rounded-full border-2 border-white/65 shadow-md ${
        view[control] ? 'bg-[#faf7ef] text-[#202125]'
          : control === 'fire' ? 'bg-[#ff642e]/95 text-[#17181b]' : 'bg-[#202125]/80 text-[#faf7ef]'
      }`}
    >
      <Icon name={control} />
      <span className="pointer-events-none text-[9px] leading-none font-black uppercase">{name}</span>
    </button>
  );

  const { stick } = view;
  const { radius } = layout.stick;
  const scale = radius / GAME_CONFIG.TOUCH.STICK_RADIUS;
  const start = settings.leftHanded ? area.width * 0.55 : 0;
  const left = stick
    ? Math.max(start, Math.min(stick.center.x - area.left - radius, start + area.width * 0.45 - 2 * radius))
    : layout.stick.left;
  const bottom = stick
    ? Math.max(0, Math.min(area.height - (stick.center.y - area.top) - radius, area.height - 64 - 2 * radius))
    : layout.stick.bottom;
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
      <div data-control="stick" className={`absolute inset-y-0 w-[45%] ${settings.leftHanded ? 'right-0' : 'left-0'}`} />

      <div ref={safeRef} className="inset-safe pointer-events-none absolute">
        <div
          className={`absolute grid place-items-center rounded-full border-2 border-white/65 bg-[#202125]/55 ${stick ? '' : 'opacity-65'}`}
          style={{ width: radius * 2, height: radius * 2, left, bottom }}
        >
          <div
            className="aspect-square w-[42%] rounded-full bg-[#faf7ef]/85"
            style={{
              transform: stick
                ? `translate(${(stick.thumb.x - stick.center.x) * scale}px, ${(stick.thumb.y - stick.center.y) * scale}px)`
                : undefined,
            }}
          />
        </div>
        {button('fire', 'Fire')}
        {button('jump', 'Jump')}
        {button('aim', 'Aim')}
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
