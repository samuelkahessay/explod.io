import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceLesson, defaultControls, loadControls, saveControls, touchLayout } from '@/utils/controls';

test('controls round trip and recover per field from older or corrupt saves', () => {
  let saved = '';
  const localStorage = {
    getItem: () => saved,
    setItem: (_key: string, value: string) => { saved = value; },
  };
  Object.assign(globalThis, { window: { localStorage } });
  try {
    const custom = { ...defaultControls, leftHanded: true, inset: 42, jumpAbove: true, sound: false, haptics: false, sensitivity: 1.25 };
    saveControls(custom);
    assert.deepEqual(loadControls(), custom);
    saved = '{"sensitivity":99,"size":-3,"lift":400,"leftHanded":"false","sound":false}';
    assert.deepEqual(loadControls(), { ...defaultControls, sensitivity: 2, size: 0.85, lift: 40, sound: false });
    saved = 'invalid';
    assert.deepEqual(loadControls(), defaultControls);
  } finally {
    Reflect.deleteProperty(globalThis, 'window');
  }
  assert.deepEqual(loadControls(), defaultControls);
  assert.doesNotThrow(() => saveControls(defaultControls));
});

test('both layouts keep buttons and stick separate and inside the safe play area', () => {
  for (const [width, height] of [[280, 500], [320, 480], [390, 740], [480, 260], [740, 320]]) {
    for (const size of [0.85, 1, 1.2]) {
      for (const lift of [0, 40]) {
        const settings = { ...defaultControls, size, lift };
        const normal = touchLayout(width, height, settings);
        const mirror = touchLayout(width, height, { ...settings, leftHanded: true });
        for (const key of ['fire', 'jump', 'aim'] as const) {
          const button = normal[key];
          assert.ok(button.width >= 44 && button.left + button.width <= width);
          assert.ok(button.left >= 0.45 * width);
          assert.ok(button.bottom >= 0 && button.bottom + button.height <= Math.min(height - 96, 190));
          assert.equal(mirror[key].left, width - button.left - button.width);
        }
        const { stick, jump, fire, aim } = normal;
        assert.ok(stick.left + stick.radius * 2 <= 0.45 * width);
        assert.ok(stick.bottom + stick.radius * 2 <= height - 134);
        assert.equal(mirror.stick.left, width - stick.left - stick.radius * 2);
        assert.ok(jump.left + jump.width < fire.left);
        assert.ok(fire.bottom + fire.height < aim.bottom);
        const shifted = touchLayout(width, height, { ...settings, inset: 60, jumpAbove: true });
        assert.ok(shifted.fire.left <= fire.left);
        assert.ok(shifted.aim.left >= width * 0.45 - 1e-6);
        assert.ok(shifted.jump.bottom > shifted.fire.bottom + shifted.fire.height);
        assert.equal(shifted.aim.bottom, shifted.fire.bottom);
        if (width >= 480) assert.equal(shifted.fire.left, fire.left - 60);
      }
    }
  }
});

test('the prompts wait for a shot, bullet time and a rocket jump, then stay dismissed', () => {
  assert.equal(advanceLesson('fire', { timeScale: 0.05 }), 'fire');
  assert.equal(advanceLesson('fire', { shots: 1 }), 'slow');
  assert.equal(advanceLesson('slow', { timeScale: 0.8 }), 'slow');
  assert.equal(advanceLesson('slow', { timeScale: 0.05 }), 'jump');
  assert.equal(advanceLesson('jump', { shots: 3, jumps: 0 }), 'jump');
  assert.equal(advanceLesson('jump', { jumps: 1 }), 'done');
  assert.equal(advanceLesson('done', {}), 'done');
});
