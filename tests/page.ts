// A page for Node's test runner, just real enough to run the whole game: events,
// pointer lock, a clock that only moves when a test advances it, and a WebGL
// context that accepts every call and draws nothing.
import { Game, type GameOptions } from '@/game/core/Game';
import type { SceneManager } from '@/game/core/SceneManager';
import type { HumanoidEnemy } from '@/game/entities/HumanoidEnemy';
import type { Player } from '@/game/entities/Player';
import type { ThemeType } from '@/config/themeConfig';

type Listener = EventListenerOrEventListenerObject | null;

/** Remembers its listeners, so a test can name one that was left behind. */
class Target extends EventTarget {
  private kept = new Map<Listener, string>();
  addEventListener(type: string, listener: Listener) {
    this.kept.set(listener, type);
    super.addEventListener(type, listener);
  }
  removeEventListener(type: string, listener: Listener) {
    this.kept.delete(listener);
    super.removeEventListener(type, listener);
  }
  listeners() {
    return [...this.kept.values()];
  }
}

const canvas2d = new Proxy(
  {},
  {
    get: (_, key) => {
      if (key === 'getImageData' || key === 'createImageData') {
        return (a: number, b: number, w = a, h = b) => ({ data: new Uint8ClampedArray(4 * w * h) });
      }
      return /Gradient/.test(String(key)) ? () => ({ addColorStop() {} }) : () => {};
    },
    set: () => true,
  }
);

function webgl() {
  let lost = false;
  const answers: Record<string, unknown> = {
    isContextLost: () => lost,
    getExtension: () => ({ loseContext: () => { lost = true; } }),
    getContextAttributes: () => ({}),
    getShaderPrecisionFormat: () => ({ precision: 23 }),
    getParameter: (name: unknown) =>
      name === 'VERSION' ? 'WebGL 2.0' : /BOX|VIEWPORT/.test(String(name)) ? [0, 0, 0, 0] : 16,
    getProgramParameter: () => 0,
    getProgramInfoLog: () => '',
    getShaderInfoLog: () => '',
  };
  return new Proxy(answers, {
    // Constants answer with their own name, calls with an empty object.
    get: (known, key) =>
      known[String(key)] ?? (/^[A-Z]/.test(String(key)) ? String(key) : () => ({})),
  });
}

export function openPage({ pointerLock = true } = {}) {
  const contexts: { isContextLost(): boolean }[] = [];
  const createElement = () => {
    const context = webgl();
    return Object.assign(new Target(), {
      width: 0,
      height: 0,
      style: {},
      getContext: (kind: string) => {
        if (kind === '2d') return canvas2d;
        contexts.push(context as unknown as { isContextLost(): boolean });
        return context;
      },
    });
  };
  // iPhones have none of the pointer lock API
  const document: Target & { pointerLockElement?: object | null } = Object.assign(
    new Target(),
    { createElement, createElementNS: createElement },
    pointerLock && { pointerLockElement: null, exitPointerLock: () => lock(null) }
  );
  const window = Object.assign(new Target(), { devicePixelRatio: 1 });
  const container = Object.assign(new Target(), {
    ownerDocument: document,
    clientWidth: 1280,
    clientHeight: 720,
    appendChild() {},
    removeChild() {},
  });

  // Reports a new size when the page has its new layout
  const observers = new Set<() => void>();
  class ResizeObserver {
    constructor(private callback: () => void) {}
    observe() {
      observers.add(this.callback);
    }
    disconnect() {
      observers.delete(this.callback);
    }
  }

  let now = 0;
  let frame: (() => void) | null = null;
  Object.assign(globalThis, {
    self: globalThis,
    document,
    window,
    ResizeObserver,
    requestAnimationFrame: (callback: () => void) => {
      frame = callback;
      return 1;
    },
    cancelAnimationFrame: () => {
      frame = null;
    },
  });
  performance.now = () => now;

  const send = (type: string, detail: object = {}) =>
    document.dispatchEvent(Object.assign(new Event(type), detail));
  const lock = (element: object | null) => {
    document.pointerLockElement = element;
    send('pointerlockchange');
  };

  return {
    send,
    lock: () => lock(container),
    resize: (width: number, height: number) => {
      Object.assign(container, { clientWidth: width, clientHeight: height });
      observers.forEach((report) => report());
    },
    listeners: () => [
      ...[document, window, container].flatMap((target) => target.listeners()),
      ...[...observers].map(() => 'size'),
    ],
    contexts,
    newGame: (theme: ThemeType = 'DEFAULT', options: GameOptions = {}) => {
      const game = new Game(container as unknown as HTMLElement, theme, options);
      game.init();
      const { player, sceneManager, enemies } = game as unknown as {
        player: Player;
        sceneManager: SceneManager;
        enemies: HumanoidEnemy[];
      };
      return { game, player, sceneManager, enemies };
    },
    advance: (seconds: number, fps = 60) => {
      for (let i = 0; i < Math.round(seconds * fps); i++) {
        now += 1000 / fps;
        frame?.();
      }
    },
  };
}
