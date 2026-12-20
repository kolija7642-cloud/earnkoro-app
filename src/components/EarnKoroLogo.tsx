import React from 'react';

interface EarnKoroLogoProps {
  size?: number;
  showWordmark?: boolean;
  inverted?: boolean;
}

/**
 * Modern E + Taka (৳) monogram emblem in Emerald Green and Brushed Gold.
 */
export const EarnKoroLogo: React.FC<EarnKoroLogoProps> = ({
  size = 34,
  showWordmark = true,
  inverted = false,
}) => {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="ekBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#065F46" />
            <stop offset="100%" stopColor="#022C22" />
          </linearGradient>
          <linearGradient id="ekGold" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F3D174" />
            <stop offset="55%" stopColor="#C8961E" />
            <stop offset="100%" stopColor="#9E710B" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#ekBg)" />
        <rect x="3" y="3" width="42" height="42" rx="12" stroke="url(#ekGold)" strokeOpacity="0.45" strokeWidth="1.2" />
        {/* Stylized geometric E fused with Taka crossbar */}
        <path
          d="M15 14.5H31.5C32.3 14.5 33 15.2 33 16V17.4C33 18.2 32.3 18.9 31.5 18.9H19.4V22.4H29.6C30.4 22.4 31.1 23.1 31.1 23.9V25.1C31.1 25.9 30.4 26.6 29.6 26.6H19.4V30.1H31.8C32.6 30.1 33.3 30.8 33.3 31.6V33C33.3 33.8 32.6 34.5 31.8 34.5H16.5C15.1 34.5 14 33.4 14 32V16C14 15.2 14.4 14.5 15 14.5Z"
          fill="#FFFFFF"
        />
        {/* Golden Taka (৳) vertical curve accent crossing the E */}
        <path
          d="M27.8 11C29.4 11 30.5 12.1 30.5 13.7C30.5 15.1 29.6 16.2 28.4 16.6V31.3C28.4 34.2 30.5 36.2 33.2 36.2C34.4 36.2 35.4 35.8 36.2 35.1"
          stroke="url(#ekGold)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M24.2 21.1H34.5"
          stroke="url(#ekGold)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span
          className={`text-[18px] font-extrabold tracking-tight ${
            inverted ? 'text-white' : 'text-[#064E3B]'
          }`}
        >
          Earn<span className={inverted ? 'text-[#E8C158]' : 'text-[#B8860B]'}>Koro</span>
        </span>
      )}
    </span>
  );
};
