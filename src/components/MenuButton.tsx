'use client';

import React, { useRef } from 'react';

interface MenuButtonProps {
  onPress: () => void;
  className: string;
  children: React.ReactNode;
}

/**
 * Browsers make no click of a tap while another finger rests on the glass, so
 * a finger or a pen presses when it lifts. It has to have landed on the button
 * and still be on it. The mouse, the keyboard and screen readers click.
 */
const MenuButton: React.FC<MenuButtonProps> = ({ onPress, className, children }) => {
  const landed = useRef<number | null>(null);

  const onUp = (event: React.PointerEvent) => {
    if (landed.current !== event.pointerId) return;
    landed.current = null;
    const under = document.elementFromPoint(event.clientX, event.clientY);
    if (event.currentTarget.contains(under)) onPress();
  };

  return (
    <button
      type="button"
      onPointerDown={(event) => { if (event.pointerType !== 'mouse') landed.current = event.pointerId; }}
      onPointerUp={onUp}
      onClick={onPress}
      className={className}
    >
      {children}
    </button>
  );
};

export default MenuButton;
