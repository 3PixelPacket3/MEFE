import React from 'react';

interface Props {
  className?: string;
  size?: number;
  variant?: 'logo' | 'monogram';
}

export const MefeSymbol: React.FC<Props> = ({
  className = 'w-9 h-9',
  size,
  variant = 'logo',
}) => {
  const baseUrl = import.meta.env.BASE_URL || './';
  const logoSrc = `${baseUrl}mefe-logo.jpg`;

  if (variant === 'logo') {
    return (
      <img
        src={logoSrc}
        alt="MEFE Coat-Hanger Gold Monogram Logo"
        className={`${className} object-cover`}
        style={size ? { width: size, height: size } : undefined}
        loading="eager"
      />
    );
  }

  // Scalable brushed-gold coat-hanger MEFE monogram for embossed overlays (e.g. Closet Doors)
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={size ? { width: size, height: size } : undefined}
      aria-label="MEFE Coat-Hanger Monogram"
    >
      <defs>
        <linearGradient id="mefeGoldGrad" x1="8" y1="6" x2="72" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3DFB0" />
          <stop offset="50%" stopColor="#C5A059" />
          <stop offset="100%" stopColor="#8E6B32" />
        </linearGradient>
      </defs>
      {/* Coat hanger hook & swooping shoulders */}
      <path
        d="M40 16C40 11 45 8 48 11C51 14 47 19 42 21L14 42C8 46 10 53 18 52L64 36C72 34 72 44 65 49L44 64"
        stroke="url(#mefeGoldGrad)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="23"
        y="40"
        fill="url(#mefeGoldGrad)"
        fontFamily="Playfair Display, Georgia, serif"
        fontWeight="700"
        fontSize="19"
        letterSpacing="1.5"
      >
        ME
      </text>
      <text
        x="26"
        y="60"
        fill="url(#mefeGoldGrad)"
        fontFamily="Playfair Display, Georgia, serif"
        fontWeight="700"
        fontSize="19"
        letterSpacing="1.5"
      >
        FE
      </text>
      {/* Couture star sparkle */}
      <path
        d="M62 24L63.5 27.5L67 29L63.5 30.5L62 34L60.5 30.5L57 29L60.5 27.5L62 24Z"
        fill="#F3DFB0"
      />
    </svg>
  );
};
