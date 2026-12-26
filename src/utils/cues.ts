import type { ControlSettings } from './controls';

let audio: AudioContext | undefined;

/** Browsers require a user gesture. Call before awaiting pointer lock. */
export function unlockAudio(enabled = true) {
  if (!enabled || typeof AudioContext === 'undefined') return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {}
}

const cues = {
  shot: { start: 165, end: 32, duration: 0.19, buzz: 12 },
  hit: { start: 1350, end: 370, duration: 0.055, buzz: 8 },
  damage: { start: 85, end: 28, duration: 0.28, buzz: 40 },
};

export function playCue(cue: keyof typeof cues, settings: ControlSettings) {
  const { start, end, duration, buzz } = cues[cue];
  if (settings.haptics) navigator.vibrate?.(buzz);
  if (!settings.sound || audio?.state !== 'running') return;
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  oscillator.type = cue === 'damage' ? 'sawtooth' : 'triangle';
  oscillator.frequency.setValueAtTime(start, now);
  oscillator.frequency.exponentialRampToValueAtTime(end, now + duration);
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(cue === 'shot' ? 0.18 : 0.08, now + 0.003);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}
