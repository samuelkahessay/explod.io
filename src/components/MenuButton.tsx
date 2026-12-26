'use client';

import React from 'react';
import { useFingerTap } from './useFingerTap';

interface MenuButtonProps {
  onPress: () => void;
  className: string;
  children: React.ReactNode;
}

/** A button that answers a thumb whatever the other one does on the glass. */
const MenuButton: React.FC<MenuButtonProps> = ({ onPress, className, children }) => {
  const fingerTap = useFingerTap(onPress);

  return (
    <button type="button" onClick={onPress} {...fingerTap} className={className}>
      {children}
    </button>
  );
};

export default MenuButton;
