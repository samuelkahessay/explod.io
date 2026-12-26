'use client';

import type { ControlSettings } from '@/utils/controls';

interface Props {
  settings: ControlSettings;
  onChange: (value: ControlSettings) => void;
}

export default function ControlSettingsPanel({ settings, onChange }: Props) {
  const slider = (key: 'sensitivity' | 'size' | 'lift' | 'inset', label: string, min: number, max: number, step: number) => {
    const value = key === 'lift' || key === 'inset' ? `${settings[key]} px` : `${Math.round(settings[key] * 100)}%`;
    return (
      <label className="grid min-h-11 grid-cols-[7rem_1fr_3rem] items-center gap-2">
        {label}
        <input type="range" min={min} max={max} step={step} value={settings[key]}
          className="h-10 w-full min-w-0 touch-pan-y" aria-valuetext={value}
          onChange={event => onChange({ ...settings, [key]: event.target.valueAsNumber })} />
        <span className="text-right tabular-nums">{value}</span>
      </label>
    );
  };

  return (
    <fieldset className="mx-auto w-full max-w-sm rounded-2xl border border-white/15 bg-[#202125] px-4 pb-1 text-left font-sans text-sm font-bold text-[#faf7ef] accent-[#ff642e]">
      <legend className="sr-only">Controls</legend>
      {slider('sensitivity', 'Look speed', 0.5, 2, 0.05)}
      {slider('size', 'Control size', 0.85, 1.2, 0.05)}
      {slider('lift', 'Raise controls', 0, 40, 2)}
      {slider('inset', 'Move inward', 0, 60, 2)}
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={settings.jumpAbove} className="size-5 shrink-0"
          onChange={event => onChange({ ...settings, jumpAbove: event.target.checked })} />
        Swap Jump and Aim
      </label>
      <div className="grid grid-cols-2 gap-x-2 border-t border-white/10">
        {([
          ['leftHanded', 'Fire on left'], ['aimAssist', 'Aim assist'],
          ['sound', 'Sound'], ['haptics', 'Haptics'],
        ] as const).map(([key, label]) => (
          <label key={key} className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={settings[key]} className="size-5 shrink-0"
              onChange={event => onChange({ ...settings, [key]: event.target.checked })} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
