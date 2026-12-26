import { useRef, type TouchEvent } from 'react';

/** From this distance in CSS pixels on, a finger swipes and does not tap. */
const SWIPE = 16;

/**
 * Lets a button answer the tap of a thumb whatever the other thumb does. Browsers
 * click for a tap only while no other finger is on the glass, and Safari also clicks
 * between two fingers that pinch. So these handlers judge every finger that lands on
 * the button and take the click away from the browser. Mouse, keyboard and screen
 * readers still click, which is what the onClick beside them is for.
 */
export function useFingerTap(onTap: () => void) {
  /** The last finger that landed on the button, until it swipes or lifts. */
  const finger = useRef<{ id: number; x: number; y: number } | null>(null);

  /** Whether that finger is among the changed ones. A swipe makes it forget the finger. */
  const follow = ({ changedTouches }: TouchEvent) => {
    const from = finger.current;
    const touch = Array.from(changedTouches).find(({ identifier }) => identifier === from?.id);
    if (!from || !touch) return false;
    if (Math.hypot(touch.clientX - from.x, touch.clientY - from.y) < SWIPE) return true;
    finger.current = null;
    return false;
  };

  return {
    onTouchStart: ({ targetTouches }: TouchEvent) => {
      const { identifier: id, clientX: x, clientY: y } = targetTouches[targetTouches.length - 1];
      finger.current = { id, x, y };
    },
    onTouchMove: (event: TouchEvent) => { follow(event); },
    onTouchEnd: (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault();
      if (!follow(event)) return;
      finger.current = null;
      onTap();
    },
    onTouchCancel: () => { finger.current = null; },
  };
}
