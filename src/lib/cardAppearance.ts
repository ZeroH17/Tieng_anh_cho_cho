import type {
  AccentPaletteId,
  CardAppearancePrefs,
  CardBackgroundConfig,
  CardRadiusSize,
  CardSurfaceStyle,
  TypographyPrefs,
} from '../types/learning';

export interface AccentPaletteMeta {
  id: AccentPaletteId;
  label: string;
  swatch: string;
}

export const ACCENT_PALETTES: AccentPaletteMeta[] = [
  { id: 'pine', label: 'Rừng thông', swatch: '#0F4C45' },
  { id: 'indigo', label: 'Xanh chàm', swatch: '#312E81' },
  { id: 'terracotta', label: 'Đất nung', swatch: '#9A3412' },
  { id: 'slate', label: 'Đá phiến', swatch: '#1E293B' },
  { id: 'olive', label: 'Xanh ô-liu', swatch: '#3F4E2C' },
];

export function resolveCardBackground(
  cardId: string,
  cardPrefs: CardAppearancePrefs
): CardBackgroundConfig | null {
  return cardPrefs.perCardBackgrounds[cardId] ?? cardPrefs.globalBackground ?? null;
}

export function getCardRadiusClass(radius: CardRadiusSize): string {
  if (radius === 'sm') return 'rounded-lg';
  if (radius === 'lg') return 'rounded-3xl';
  return 'rounded-2xl';
}

export function getCardSurfaceClass(surface: CardSurfaceStyle, hasCustomBg: boolean): string {
  if (hasCustomBg) {
    return 'bg-[#0B0D11] text-white border-white/20';
  }
  if (surface === 'warm') {
    return 'bg-[#FAF6EE] dark:bg-[#191714] border-[#E6DEC8] dark:border-[#2E2921]';
  }
  if (surface === 'outline') {
    return 'bg-white dark:bg-[#101319] border-[#D8D3C9] dark:border-[#2D3443] shadow-none';
  }
  if (surface === 'glass') {
    return 'bg-white/88 dark:bg-[#14171F]/88 backdrop-blur-md border-white/70 dark:border-white/12';
  }
  return 'sona-surface border-[#E4E0D8] dark:border-[#232836]';
}

export function getReaderClasses(typo: TypographyPrefs): {
  textClass: string;
  containerClass: string;
} {
  const sizeClass =
    typo.fontSize === 'sm'
      ? 'text-[14.5px]'
      : typo.fontSize === 'lg'
        ? 'text-[18px]'
        : typo.fontSize === 'xl'
          ? 'text-[20px]'
          : 'text-[16px]';

  const lineClass = typo.lineHeight === 'relaxed' ? 'leading-[1.95]' : 'leading-[1.6]';
  const fontClass = typo.fontFamily === 'serif' ? 'font-reader-serif' : '';

  const containerClass = typo.warmPaperReader
    ? 'bg-[#F8F3E8] dark:bg-[#1A1814] border-[#E6DEC8] dark:border-[#302B22]'
    : 'sona-surface border-[#E4E0D8] dark:border-[#232836]';

  return {
    textClass: `${sizeClass} ${lineClass} ${fontClass}`.trim(),
    containerClass,
  };
}
