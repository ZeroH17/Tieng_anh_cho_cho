import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

const base = (size = 20, className?: string): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className,
  'aria-hidden': true,
});

/**
 * Sona Brand Emblem — Acoustic Studio Chamber
 * Dual concentric sound arcs with a signal-vermilion (#D94E2A) resonance node.
 */
export const SonaMark: React.FC<{ size?: number; className?: string }> = ({
  size = 36,
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    className={className}
    aria-label="Sona Studio"
  >
    <rect width="40" height="40" rx="11" fill="#0F4C45" />
    <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10.25" stroke="white" strokeOpacity="0.14" strokeWidth="1.5" />
    <path
      d="M11.5 26.5C11.5 18.2 15.8 12.2 21.8 12.2"
      stroke="#E6F4F1"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M16.5 26.5C16.5 21 19 17.2 22.8 17.2"
      stroke="#8FD3C7"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <circle cx="24.2" cy="23.5" r="3.4" fill="#D94E2A" />
    <circle cx="27.8" cy="14" r="1.6" fill="#E6F4F1" fillOpacity="0.75" />
  </svg>
);

export const IconHome: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5Z" fill="currentColor" fillOpacity="0.12" />
    <path d="M9.5 20.5v-5a2.5 2.5 0 0 1 5 0v5" />
  </svg>
);

export const IconListen: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M4.5 13v-1a7.5 7.5 0 0 1 15 0v1" />
    <rect x="3.5" y="13" width="3.8" height="6.5" rx="1.9" fill="currentColor" fillOpacity="0.16" />
    <rect x="16.7" y="13" width="3.8" height="6.5" rx="1.9" fill="currentColor" fillOpacity="0.16" />
    <circle cx="12" cy="14.5" r="1.6" fill="currentColor" stroke="none" />
  </svg>
);

export const IconRead: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M3.5 6.5A2.5 2.5 0 0 1 6 4h4.5a1.5 1.5 0 0 1 1.5 1.5V19.5a2 2 0 0 0-2-2H4.5a1 1 0 0 1-1-1v-10Z" fill="currentColor" fillOpacity="0.12" />
    <path d="M20.5 6.5A2.5 2.5 0 0 0 18 4h-4.5A1.5 1.5 0 0 0 12 5.5V19.5a2 2 0 0 1 2-2h5.5a1 1 0 0 0 1-1v-10Z" />
  </svg>
);

export const IconWrite: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M14.5 4.5 19.5 9.5 9.5 19.5H4.5v-5L14.5 4.5Z" fill="currentColor" fillOpacity="0.12" />
    <path d="m12.5 6.5 5 5" />
    <path d="M13 19.5h7.5" />
  </svg>
);

export const IconSrs: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="4" y="8" width="14" height="11" rx="2.5" fill="currentColor" fillOpacity="0.14" />
    <path d="M7.5 8V6.5A2.5 2.5 0 0 1 10 4h7.5A2.5 2.5 0 0 1 20 6.5V14a2.5 2.5 0 0 1-2 2.45" />
    <path d="M8.5 13.5h5" />
  </svg>
);

export const IconProgress: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="4" y="13" width="3.5" height="7" rx="1.2" fill="currentColor" fillOpacity="0.16" />
    <rect x="10.25" y="9" width="3.5" height="11" rx="1.2" fill="currentColor" fillOpacity="0.22" />
    <rect x="16.5" y="4.5" width="3.5" height="15.5" rx="1.2" fill="currentColor" fillOpacity="0.3" />
    <path d="M3 20h18" />
  </svg>
);

export const IconInput: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <circle cx="9.5" cy="12" r="5.5" fill="currentColor" fillOpacity="0.14" />
    <path d="M17.2 8.8a5 5 0 0 1 0 6.4" />
    <path d="M19.8 6.5a8.4 8.4 0 0 1 0 11" />
  </svg>
);

export const IconRecall: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="3" y="6" width="18" height="12" rx="3" fill="currentColor" fillOpacity="0.12" />
    <path d="M7 10.5h.01M10.3 10.5h.01M13.6 10.5h.01M17 10.5h.01" strokeWidth="2.1" />
    <path d="M8.5 14.2h7" />
  </svg>
);

export const IconShadowing: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="8.5" y="3.5" width="7" height="10.5" rx="3.5" fill="currentColor" fillOpacity="0.16" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
    <path d="M12 18v2.5M9 20.5h6" />
  </svg>
);

export const IconStreak: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <path
      d="M12.4 3.2c1.1 2.9 4.8 5.2 4.8 9.6a5.2 5.2 0 1 1-10.4 0c0-2.1 1.1-3.9 2.4-5.1.1 1.5 1.1 2.2 1.8 2.2-.2-2.4.1-4.8 1.4-6.7Z"
      fill="currentColor"
      fillOpacity="0.22"
    />
    <path d="M12 18.2a2.2 2.2 0 0 0 2.2-2.2c0-1.2-.8-2.2-1.9-3.2-.6 1.2-2.5 1.7-2.5 3.2a2.2 2.2 0 0 0 2.2 2.2Z" />
  </svg>
);

export const IconLevel: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <polygon
      points="12,3.2 19.6,7.6 19.6,16.4 12,20.8 4.4,16.4 4.4,7.6"
      fill="currentColor"
      fillOpacity="0.16"
    />
    <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
  </svg>
);

export const IconShortcuts: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="currentColor" fillOpacity="0.1" />
    <path d="M6.8 9.8h2.2M11 9.8h2M15 9.8h2.2M7.5 14h9" />
  </svg>
);

export const IconPalette: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.1" />
    <circle cx="9.2" cy="9.8" r="1.15" fill="currentColor" stroke="none" />
    <circle cx="14.5" cy="9.2" r="1.15" fill="currentColor" stroke="none" />
    <circle cx="15.4" cy="14" r="1.15" fill="currentColor" stroke="none" />
    <path d="M7.5 15.2a2 2 0 0 1 2.4-1.4" />
  </svg>
);

export const IconAudioMp3: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <path d="M4 12h1.5M8.5 8v8M12 5.5v13M15.5 8.5v7M19 11v2" strokeWidth="2" />
  </svg>
);

export const IconAiVoice: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.2" />
    <path d="M5.5 12a6.5 6.5 0 0 1 6.5-6.5M18.5 12a6.5 6.5 0 0 1-6.5 6.5" />
    <path d="M16.5 7.5a6.5 6.5 0 0 1 1.8 3.2" />
  </svg>
);

export const IconVerified: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.16" />
    <path d="m8.6 12.2 2.4 2.4 4.6-5" strokeWidth="2" />
  </svg>
);

export const IconProfile: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="8.2" r="3.6" fill="currentColor" fillOpacity="0.14" />
    <path d="M5 19.2c0-3.2 3.1-5.4 7-5.4s7 2.2 7 5.4" fill="currentColor" fillOpacity="0.14" />
  </svg>
);

export const IconArticles: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="4.5" y="3.5" width="15" height="17" rx="2.5" fill="currentColor" fillOpacity="0.12" />
    <path d="M8.5 8.2h7M8.5 12h7M8.5 15.8h4.5" />
  </svg>
);

export const IconGrammar: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="3.5" y="5" width="7.5" height="5.5" rx="1.5" fill="currentColor" fillOpacity="0.16" />
    <rect x="13" y="5" width="7.5" height="5.5" rx="1.5" fill="currentColor" fillOpacity="0.1" />
    <rect x="3.5" y="13.5" width="17" height="5.5" rx="1.5" fill="currentColor" fillOpacity="0.14" />
  </svg>
);

export const IconBackup: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M4.5 15v3A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5v-3" fill="currentColor" fillOpacity="0.12" />
    <path d="M12 4.5v10" />
    <path d="m8.2 10.7 3.8 3.8 3.8-3.8" />
  </svg>
);
