import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'brand-logo-svg' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label="尋味台灣標誌"
    >
      <defs>
        <linearGradient id="tgf-bg-espresso" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#221D1A" />
          <stop offset="100%" stopColor="#14110F" />
        </linearGradient>
        <linearGradient id="tgf-gold-stroke" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E7D09C" />
          <stop offset="55%" stopColor="#D7BC84" />
          <stop offset="100%" stopColor="#BA9654" />
        </linearGradient>
      </defs>

      {/* Deep Espresso Rounded Badge */}
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="14"
        fill="url(#tgf-bg-espresso)"
        stroke="#D7BC84"
        strokeOpacity="0.38"
        strokeWidth="1.2"
      />
      {/* Hairline Champagne Gold Inner Frame */}
      <rect
        x="5"
        y="5"
        width="54"
        height="54"
        rx="10.8"
        stroke="url(#tgf-gold-stroke)"
        strokeOpacity="0.72"
        strokeWidth="1.15"
      />

      {/* Top 4-Point Culinary Star with Bordeaux Wine Core */}
      <path
        d="M32 9.4 C32.45 12.1 33.4 13.05 36.1 13.5 C33.4 13.95 32.45 14.9 32 17.6 C31.55 14.9 30.6 13.95 27.9 13.5 C30.6 13.05 31.55 12.1 32 9.4 Z"
        fill="#9E2838"
        stroke="url(#tgf-gold-stroke)"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />

      {/* Teardrop Map Pin Silhouette */}
      <path
        d="M32 20.2 C23.2 20.2 16.5 26.8 16.5 35.1 C16.5 42.4 22.9 48.6 32 55.2 C41.1 48.6 47.5 42.4 47.5 35.1 C47.5 26.8 40.8 20.2 32 20.2 Z"
        stroke="url(#tgf-gold-stroke)"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />

      {/* Bookmark Ribbon Hanging Below Inner Medallion */}
      <path
        d="M29.4 45.4 V51.2 L32 49.4 L34.6 51.2 V45.4"
        stroke="url(#tgf-gold-stroke)"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M32 46.1 V48.3" stroke="#A62B3C" strokeWidth="2" strokeLinecap="round" />

      {/* Inner Medallion Ring */}
      <circle cx="32" cy="34.9" r="10.7" fill="#181513" stroke="url(#tgf-gold-stroke)" strokeWidth="1.55" />

      {/* Minimalist Taiwan Ceramic Bowl (Back Rim) */}
      <path
        d="M24.6 34.8 A7.4 2.1 0 0 1 39.4 34.8"
        stroke="url(#tgf-gold-stroke)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Diagonal Chopsticks Resting Inside Bowl */}
      <line
        x1="30.4"
        y1="36.2"
        x2="39.2"
        y2="26.1"
        stroke="url(#tgf-gold-stroke)"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <line
        x1="32.9"
        y1="36.2"
        x2="41.1"
        y2="28.1"
        stroke="url(#tgf-gold-stroke)"
        strokeWidth="1.65"
        strokeLinecap="round"
      />

      {/* Minimalist Taiwan Ceramic Bowl (Front Body & Front Rim) */}
      <path
        d="M24.6 34.8 A7.4 2.1 0 0 0 39.4 34.8 C39.4 39.3 36.4 42.1 32 42.1 C27.6 42.1 24.6 39.3 24.6 34.8 Z"
        fill="#181513"
        stroke="url(#tgf-gold-stroke)"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      {/* Bowl Foot Ring */}
      <path
        d="M29.1 41.9 L29.5 43.3 H34.5 L34.9 41.9"
        stroke="url(#tgf-gold-stroke)"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
