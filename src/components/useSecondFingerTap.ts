import { useRef, type PointerEvent } from 'react';

/** From this distance in CSS pixels on, a finger swipes and does not tap. */
const SWIPE = 16;

/**
 * Browsers make no click of a tap while another finger rests on the glass. That
 * happens a lot with a thumb on either side of a phone. Beside an onClick, these
 * handlers let a button answer such a tap as well, and only such a tap.
 */
export function useSecondFingerTap(onTap: () => void) {
  const landed = useRef<{ id: number; x: number; y: number } | null>(null);

  return {
    onPointerDown: ({ isPrimary, pointerId, clientX, clientY }: PointerEvent) => {
      if (!isPrimary) landed.current = { id: pointerId, x: clientX, y: clientY };
    },
    onPointerUp: ({ pointerId, clientX, clientY }: PointerEvent) => {
      const from = landed.current;
      if (from?.id !== pointerId) return;
      landed.current = null;
      if (Math.hypot(clientX - from.x, clientY - from.y) < SWIPE) onTap();
    },
  };
}
