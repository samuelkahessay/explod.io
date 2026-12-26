import { GAME_CONFIG } from '@/config/gameConfig';

export const defaultControls = {
  sensitivity: 1,
  aimAssist: true,
  sound: true,
  haptics: true,
  leftHanded: false,
  size: 1,
  lift: 12,
  inset: 0,
  jumpAbove: false,
};

export type ControlSettings = typeof defaultControls;
const key = 'explodio-controls';

export function loadControls(): ControlSettings {
  try {
    const data: Record<string, unknown> = JSON.parse(window.localStorage.getItem(key) ?? '{}');
    const flag = (name: 'aimAssist' | 'sound' | 'haptics' | 'leftHanded' | 'jumpAbove') =>
      typeof data[name] === 'boolean' ? data[name] : defaultControls[name];
    const number = (name: 'sensitivity' | 'size' | 'lift' | 'inset', min: number, max: number) => {
      const value = data[name];
      return typeof value === 'number' && Number.isFinite(value)
        ? Math.max(min, Math.min(max, value)) : defaultControls[name];
    };
    return {
      sensitivity: number('sensitivity', 0.5, 2),
      aimAssist: flag('aimAssist'),
      sound: flag('sound'),
      haptics: flag('haptics'),
      leftHanded: flag('leftHanded'),
      size: number('size', 0.85, 1.2),
      lift: number('lift', 0, 40),
      inset: number('inset', 0, 60),
      jumpAbove: flag('jumpAbove'),
    };
  } catch {
    return { ...defaultControls };
  }
}

export function saveControls(settings: ControlSettings): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(settings));
  } catch {}
}

export function touchLayout(safeWidth: number, safeHeight: number, settings: ControlSettings) {
  const slowTimeLabelBottom = 96;
  const lessonBottom = 134;
  const edge = 10;
  const gap = 8;
  const available = Math.min(190, safeHeight - slowTimeLabelBottom);
  const room = Math.min(safeWidth * 0.55 - edge - gap * 2, available - edge - gap);
  const scale = Math.min(settings.size, room / (78 + 54));
  const fire = Math.round(78 * scale);
  const small = Math.max(44, Math.round(54 * scale));
  const stickRoom = Math.min(safeWidth * 0.45 - edge * 2, safeHeight - lessonBottom - edge);
  const radius = Math.min(Math.round(GAME_CONFIG.TOUCH.STICK_RADIUS * scale), Math.floor(stickRoom / 2));
  const bottom = Math.min(edge + settings.lift, available - fire - small - gap, safeHeight - lessonBottom - 2 * radius);
  const button = (offset: number, bottom: number, size: number) => ({
    left: settings.leftHanded ? offset : safeWidth - offset - size, bottom, width: size, height: size,
  });
  const reach = Math.max(edge, Math.min(edge + settings.inset, safeWidth * 0.55 - fire - gap - small));
  const beside = button(reach + fire + gap, bottom, small);
  const above = button(reach + (fire - small) / 2, bottom + fire + gap, small);
  return {
    fire: button(reach, bottom, fire),
    jump: settings.jumpAbove ? above : beside,
    aim: settings.jumpAbove ? beside : above,
    stick: { left: settings.leftHanded ? safeWidth - edge - 6 - 2 * radius : edge + 6, bottom, radius },
  };
}

export type Lesson = 'fire' | 'slow' | 'jump' | 'done';

export function advanceLesson(lesson: Lesson, state: { shots?: number; timeScale?: number; jumps?: number }): Lesson {
  switch (lesson) {
    case 'fire': return state.shots ? 'slow' : lesson;
    case 'slow': return (state.timeScale ?? 1) <= 0.15 ? 'jump' : lesson;
    case 'jump': return state.jumps ? 'done' : lesson;
    case 'done': return lesson;
  }
}
