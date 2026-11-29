import React from 'react';
import { WeaponId } from '../game/types';

interface WeaponIconProps {
  weaponId: WeaponId;
  className?: string;
}

export const WeaponIcon: React.FC<WeaponIconProps> = ({
  weaponId,
  className = 'w-14 h-6',
}) => {
  if (weaponId === 'awm') {
    return (
      <svg viewBox="0 0 120 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M6 21h18l6-3h26v-3h10v3h42v3H68l-3 5h-8l-2-5H36l-4 7H22l3-7H6v-0z"
          fill="currentColor"
        />
        <rect x="42" y="9" width="26" height="4" rx="1" fill="currentColor" />
        <rect x="49" y="13" width="3" height="3" fill="currentColor" />
        <rect x="60" y="13" width="3" height="3" fill="currentColor" />
      </svg>
    );
  }
  if (weaponId === 'm1887') {
    return (
      <svg viewBox="0 0 120 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 24l12-8h26v-2h54v3H52v3h36v3H42l-7 7H22l5-6H12z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (weaponId === 'mp40') {
    return (
      <svg viewBox="0 0 120 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M18 17h18v-3h46v3h20v3H72v4H62l-3 9h-6l2-9H42l-3 7h-7l3-7H18v-7z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (weaponId === 'ak47') {
    return (
      <svg viewBox="0 0 120 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M8 22l18-5h14v-3h36v3h30v3H76v3H62c1 4 4 8 8 10l-7 2c-5-3-8-7-9-12H42l-4 7h-7l4-7H8v-1z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (weaponId === 'm249') {
    return (
      <svg viewBox="0 0 120 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M10 19h22v-4h48v3h28v3H80v4H64v8H48v-8H36l-4 6H22l3-6H10v-6z"
          fill="currentColor"
        />
        <rect x="86" y="21" width="4" height="9" transform="rotate(18 86 21)" fill="currentColor" />
      </svg>
    );
  }
  // SCAR-Titan default
  return (
    <svg viewBox="0 0 120 36" fill="none" className={className} aria-hidden="true">
      <path
        d="M10 18h20v-4h46v3h32v3H76v3H64l-2 9h-8l2-9H42l-3 7h-7l3-7H10v-5z"
        fill="currentColor"
      />
      <rect x="44" y="10" width="14" height="3.5" rx="0.8" fill="currentColor" />
    </svg>
  );
};
