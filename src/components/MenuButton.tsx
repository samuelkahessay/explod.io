'use client';

import React from 'react';
import { useSecondFingerTap } from './useSecondFingerTap';

interface MenuButtonProps {
  onPress: () => void;
  className: string;
  children: React.ReactNode;
}

/** A button that a thumb can press while the other one rests on the glass. */
const MenuButton: React.FC<MenuButtonProps> = ({ onPress, className, children }) => {
  const secondFinger = useSecondFingerTap(onPress);

  return (
    <button type="button" onClick={onPress} {...secondFinger} className={className}>
      {children}
    </button>
  );
};

export default MenuButton;
