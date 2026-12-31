import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Clock,
  Image as ImageIcon,
  Keyboard,
  Layers,
  Loader2,
  Mic,
  RotateCcw,
  Search,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { cn } from '../lib/utils';
import {
  ACCENT_PALETTES,
  getCardRadiusClass,
  getCardSurfaceClass,
  getReaderClasses,
} from '../lib/cardAppearance';
import {
  CUSTOMIZABLE_CARDS_CATALOG,
  findCardCatalogEntry,
} from '../lib/customizableCatalog';
import {
  EDITORIAL_PRESETS,
  compressImageToDataUrl,
  validateImageFile,
  verifyImageUrl,
} from '../lib/imageUtils';
import { useLearningStore } from '../store/useLearningStore';
import { useToast } from '../components/lucian/LucianToastProvider';
import { IconPalette } from '../components/icons/SonaIcons';
import type {
  CardBackgroundConfig,
  CardHeaderStyle,
  CardLayoutMode,
  CardRadiusSize,
  CardSurfaceStyle,
  ReadingFontFamily,
  ReadingFontSize,
  ReadingLineHeight,
} from '../types/learning';

type CustomizeTab = 'cards' | 'backgrounds';
type CardBgScope = 'all' | 'single';

interface CustomizeViewProps {
  initialCardId?: string | null;
  onClearInitialCard?: () => void;
}

export const CustomizeView: React.FC<CustomizeViewProps> = ({
  initialCardId,
  onClearInitialCard,
}) => {
  const {
    state,
    updateCardPrefs,
    setCardGlobalBackground,
    setSingleCardBackground,
    clearAllCardBackgrounds,
    updateTypographyPrefs,
    updateSidebarTheme,
    updatePageBackground,
  } = useLearningStore();
  const { showToast } = useToast();

  const { cardPrefs, typographyPrefs } = state;

  const [tab, setTab] = useState<CustomizeTab>('cards');
  const [scope, setScope] = useState<CardBgScope>('all');
  const [selectedCardId, setSelectedCardId] = useState<string>('basic-01');
  const [cardSearch, setCardSearch] = useState('');
  const [cardUrlInput, setCardUrlInput] = useState('');
  const [cardErr, setCardErr] = useState<string | null>(null);
  const [checkingCardUrl, setCheckingCardUrl] = useState(false);
  const cardFileRef = useRef<HTMLInputElement>(null);

  // Page / Sidebar backgrounds tab state
  const [bgTarget, setBgTarget] = useState<'page' | 'sidebar'>('page');
  const [bgUrlInput, setBgUrlInput] = useState('');
  const [bgErr, setBgErr] = useState<string | null>(null);
  const [checkingBgUrl, setCheckingBgUrl] = useState(false);
  const bgFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialCardId) {
      setTab('cards');
      setScope('single');
      setSelectedCardId(initialCardId);
      setCardErr(null);
      onClearInitialCard?.();
    } else if (initialCardId === '') {
      setTab('cards');
      onClearInitialCard?.();
    }
  }, [initialCardId, onClearInitialCard]);

  const activeCardEntry = useMemo(
    () => findCardCatalogEntry(selectedCardId) || CUSTOMIZABLE_CARDS_CATALOG[0],
    [selectedCardId]
  );

  const searchMatches = useMemo(() => {
    const q = cardSearch.toLowerCase().trim();
    if (!q) return CUSTOMIZABLE_CARDS_CATALOG.slice(0, 8);
    return CUSTOMIZABLE_CARDS_CATALOG.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.badge.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [cardSearch]);

  const currentCardBg: CardBackgroundConfig | null =
    scope === 'all'
      ? cardPrefs.globalBackground
      : cardPrefs.perCardBackgrounds[activeCardEntry.id] ?? null;

  const previewBg: CardBackgroundConfig | null =
    scope === 'all'
      ? cardPrefs.globalBackground
      : cardPrefs.perCardBackgrounds[activeCardEntry.id] ?? cardPrefs.globalBackground;

  const customCardIds = Object.keys(cardPrefs.perCardBackgrounds);

  const applyCardBg = (bg: CardBackgroundConfig | null) => {
    if (scope === 'all') {
      setCardGlobalBackground(bg);
    } else {
      setSingleCardBackground(activeCardEntry.id, bg);
    }
  };

  const updateCurrentCardBgField = (patch: Partial<CardBackgroundConfig>) => {
    if (!currentCardBg) return;
    applyCardBg({ ...currentCardBg, ...patch });
  };

  const handleUploadCardBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setCardErr(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setCardErr(err);
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file, 640, 0.74);
      applyCardBg({
        imageDataUrl: dataUrl,
        overlayOpacity: currentCardBg?.overlayOpacity ?? 0.62,
        blurPx: currentCardBg?.blurPx ?? 1,
        customLabel: currentCardBg?.customLabel,
      });
      showToast(
        scope === 'all'
          ? 'Đã áp dụng ảnh nền cho tất cả thẻ!'
          : `Đã áp dụng ảnh nền cho thẻ "${activeCardEntry.title}"!`
      );
    } catch {
      setCardErr('Không thể xử lý ảnh này (có thể bộ nhớ trình duyệt đầy). Thử ảnh nhẹ hơn nhé.');
    }
  };

  const handleApplyCardUrl = async () => {
    setCardErr(null);
    const raw = cardUrlInput.trim();
    if (!raw) {
      setCardErr('Vui lòng dán URL ảnh (http:// hoặc https://).');
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      setCardErr('Đường dẫn URL không hợp lệ.');
      return;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      setCardErr('Chỉ chấp nhận đường dẫn http:// hoặc https://.');
      return;
    }
    setCheckingCardUrl(true);
    const ok = await verifyImageUrl(parsed.toString());
    setCheckingCardUrl(false);
    if (!ok) {
      setCardErr('Không tải được ảnh từ URL này. Kiểm tra lại link hoặc tải ảnh từ máy.');
      return;
    }
    applyCardBg({
      imageDataUrl: parsed.toString(),
      overlayOpacity: currentCardBg?.overlayOpacity ?? 0.62,
      blurPx: currentCardBg?.blurPx ?? 1,
      customLabel: currentCardBg?.customLabel,
    });
    setCardUrlInput('');
    showToast(
      scope === 'all'
        ? 'Đã áp dụng ảnh nền URL cho tất cả thẻ!'
        : `Đã áp dụng ảnh nền URL cho thẻ "${activeCardEntry.title}"!`
    );
  };

  // Page & Sidebar Background helpers
  const isPage = bgTarget === 'page';
  const curEnvTheme = isPage ? state.pageBackground : state.sidebarTheme;
  const applyEnvBg = (url: string | null) => {
    if (isPage) updatePageBackground({ imageDataUrl: url });
    else updateSidebarTheme({ imageDataUrl: url });
  };

  const handleUploadEnvBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setBgErr(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setBgErr(err);
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file, isPage ? 1280 : 720, isPage ? 0.78 : 0.8);
      applyEnvBg(dataUrl);
      showToast({
        message: isPage ? 'Đã cập nhật ảnh nền trang!' : 'Đã cập nhật ảnh nền Sidebar!',
        undoLabel: 'Gỡ ảnh',
        undoneMessage: 'Đã gỡ ảnh nền',
        onUndo: () => applyEnvBg(null),
      });
    } catch {
      setBgErr('Không thể xử lý ảnh này. Thử ảnh nhẹ hơn nhé.');
    }
  };

  const handleApplyEnvUrl = async () => {
    setBgErr(null);
    const raw = bgUrlInput.trim();
    if (!raw) {
      setBgErr('Vui lòng dán đường dẫn URL ảnh (http:// hoặc https://).');
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      setBgErr('Đường dẫn URL không hợp lệ.');
      return;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      setBgErr('Chỉ chấp nhận đường dẫn http:// hoặc https://.');
      return;
    }
    setCheckingBgUrl(true);
    const ok = await verifyImageUrl(parsed.toString());
    setCheckingBgUrl(false);
    if (!ok) {
      setBgErr('Không tải được ảnh từ URL này.');
      return;
    }
    applyEnvBg(parsed.toString());
    setBgUrlInput('');
    showToast(isPage ? 'Đã áp dụng ảnh nền trang!' : 'Đã áp dụng ảnh nền Sidebar!');
  };

  const handleResetAll = () => {
    updateCardPrefs({
      layout: 'grid',
      surface: 'solid',
      radius: 'md',
      headerStyle: 'band',
      showPillars: true,
      showProgressBar: true,
      showSubtitle: true,
      showCefrBadge: true,
      itemsPerPage: 12,
      globalBackground: null,
      perCardBackgrounds: {},
    });
    updateTypographyPrefs({
      accent: 'pine',
      fontSize: 'md',
      fontFamily: 'sans',
      lineHeight: 'relaxed',
      warmPaperReader: false,
      reduceMotion: false,
    });
    showToast('Đã khôi phục giao diện & thẻ học về mặc định!');
  };

  const readerPreview = getReaderClasses(typographyPrefs);
  const previewHasBg = Boolean(previewBg?.imageDataUrl);

  return (
    <div className="space-y-5 max-w-5xl mx-auto" data-testid="customize-view">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#171B1E] dark:text-[#F1EFEA] tracking-tight flex items-center gap-2.5">
            <IconPalette size={27} className="sona-accent-text shrink-0" />
            Tùy biến giao diện &amp; Thẻ học
          </h1>
          <p className="text-sm text-[#6B7178] dark:text-slate-400 mt-1">
            Cá nhân hóa ảnh nền cho tất cả hoặc từng thẻ theo tên, đổi màu chủ đạo, kiểu chữ và ảnh nền không gian học.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetAll}
          className="sona-surface px-3.5 py-2 rounded-xl border border-[#E4E0D8] dark:border-[#232836] hover:border-[#0F766E] text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start shrink-0 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Mặc định
        </button>
      </div>

      {/* Strictly 2 Tabs */}
      <div className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-1.5 flex flex-wrap gap-1.5">
        <button
          type="button"
          data-testid="customize-tab-cards"
          onClick={() => setTab('cards')}
          className={cn(
            'flex-1 min-w-[190px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer',
            tab === 'cards'
              ? 'sona-accent-bg shadow-xs'
              : 'text-[#4C5258] dark:text-slate-400 hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C]'
          )}
        >
          <Layers className="w-4 h-4 shrink-0" />
          1. Thẻ học, Màu &amp; Chữ đọc
        </button>
        <button
          type="button"
          data-testid="customize-tab-backgrounds"
          onClick={() => setTab('backgrounds')}
          className={cn(
            'flex-1 min-w-[190px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer',
            tab === 'backgrounds'
              ? 'sona-accent-bg shadow-xs'
              : 'text-[#4C5258] dark:text-slate-400 hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C]'
          )}
        >
          <ImageIcon className="w-4 h-4 shrink-0" />
          2. Ảnh nền trang &amp; Sidebar
        </button>
      </div>

      {/* ================== TAB 1: CARDS, ACCENT & TYPOGRAPHY ================== */}
      {tab === 'cards' && (
        <div className="space-y-5">
          {/* Live Card Preview */}
          <div className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#6B7178] dark:text-slate-400">
                Xem trước trực tiếp •{' '}
                {scope === 'all' ? 'Tất cả thẻ học' : `Thẻ: ${activeCardEntry.title}`}
              </div>
              <span className="text-[11px] font-medium text-[#8E8A82]">
                {cardPrefs.itemsPerPage} bài / trang • {cardPrefs.layout === 'list' ? 'Danh sách' : cardPrefs.layout === 'compact' ? 'Thu gọn' : 'Lưới'}
              </span>
            </div>

            <div className="max-w-sm">
              <div
                className={cn(
                  'relative border overflow-hidden transition-all shadow-sm flex flex-col',
                  getCardRadiusClass(cardPrefs.radius),
                  getCardSurfaceClass(cardPrefs.surface, previewHasBg)
                )}
              >
                {previewHasBg && previewBg && (
                  <>
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-cover bg-center scale-105 pointer-events-none"
                      style={{
                        backgroundImage: `url("${previewBg.imageDataUrl}")`,
                        filter: `blur(${previewBg.blurPx}px)`,
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none"
                      style={{ backgroundColor: `rgba(11, 13, 17, ${previewBg.overlayOpacity})` }}
                    />
                  </>
                )}

                {!previewHasBg && cardPrefs.headerStyle === 'stripe' && (
                  <div className="absolute left-0 inset-y-0 w-1.5 sona-accent-bg" />
                )}

                {!previewHasBg && (cardPrefs.headerStyle === 'band' || cardPrefs.headerStyle === 'accent') && (
                  <div
                    className={cn(
                      'relative z-10 h-18 p-3.5 text-white flex flex-col justify-between',
                      cardPrefs.headerStyle === 'accent'
                        ? 'sona-accent-bg'
                        : 'bg-gradient-to-br from-[#0F4C45] to-[#115E59]'
                    )}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded bg-white/20">MP3 BẢN XỨ</span>
                      {cardPrefs.showCefrBadge && (
                        <span className="px-2 py-0.5 rounded bg-black/25">A1</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-white/90">
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> 0:59</span>
                      <span>13 câu</span>
                    </div>
                  </div>
                )}

                <div className={cn('relative z-10 p-4 space-y-2.5', !previewHasBg && cardPrefs.headerStyle === 'stripe' && 'pl-5')}>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={cn('text-[11px] font-bold uppercase', previewHasBg ? 'text-white/75' : 'text-[#8E8A82]')}>
                        {scope === 'single' ? activeCardEntry.badge : 'NGHE CƠ BẢN • #01'}
                      </span>
                      {previewBg?.customLabel && (
                        <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold">
                          {previewBg.customLabel}
                        </span>
                      )}
                    </div>
                    <div className={cn('font-display font-bold text-base mt-0.5', previewHasBg ? 'text-white' : 'text-[#171B1E] dark:text-[#F1EFEA]')}>
                      {scope === 'single' ? activeCardEntry.title : 'Actors'}
                    </div>
                    {cardPrefs.showSubtitle && (
                      <p className={cn('text-xs mt-0.5', previewHasBg ? 'text-white/80' : 'text-[#6B7178]')}>
                        {scope === 'single' ? activeCardEntry.group : 'Bài 01 • 10 cụm từ nghe điền'}
                      </p>
                    )}
                  </div>

                  {(cardPrefs.showPillars || cardPrefs.showProgressBar) && (
                    <div className={cn('space-y-1.5 pt-2 border-t', previewHasBg ? 'border-white/15' : 'border-[#EAE6DE] dark:border-[#232836]')}>
                      {cardPrefs.showPillars && (
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            {[BookOpen, Keyboard, Mic, Layers].map((Ic, i) => (
                              <span
                                key={i}
                                className={cn(
                                  'w-6 h-6 rounded-lg flex items-center justify-center',
                                  previewHasBg
                                    ? i < 2 ? 'bg-emerald-400/30 text-emerald-100' : 'bg-white/15 text-white/60'
                                    : i < 2 ? 'sona-accent-soft sona-accent-text' : 'bg-[#F0EDE6] dark:bg-[#1E2430] text-[#8E8A82]'
                                )}
                              >
                                <Ic className="w-3 h-3" />
                              </span>
                            ))}
                          </div>
                          <span className={cn('text-[11px] font-bold font-mono', previewHasBg ? 'text-white/85' : 'text-[#6B7178]')}>50%</span>
                        </div>
                      )}
                      {cardPrefs.showProgressBar && (
                        <div className={cn('h-1.5 rounded-full overflow-hidden', previewHasBg ? 'bg-white/20' : 'bg-[#EAE6DE] dark:bg-[#232836]')}>
                          <div className={cn('h-full w-1/2 rounded-full', previewHasBg ? 'bg-emerald-400' : 'sona-accent-bg')} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section A: Card Background (Global OR Per-Card by Name) */}
          <section className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
                  A. Ảnh nền cho Thẻ học bài
                </h2>
                <p className="text-xs text-[#6B7178] dark:text-slate-400 mt-0.5">
                  Đặt 1 nền chung cho toàn bộ thẻ hoặc chọn riêng theo tên từng bài học / truyện.
                </p>
              </div>

              <div className="flex gap-1 bg-[#F0EDE6] dark:bg-[#1C212C] p-1 rounded-xl self-start">
                <button
                  type="button"
                  data-testid="card-bg-scope-all"
                  onClick={() => {
                    setScope('all');
                    setCardErr(null);
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap',
                    scope === 'all'
                      ? 'bg-white dark:bg-[#101319] sona-accent-text shadow-xs'
                      : 'text-slate-500'
                  )}
                >
                  Tất cả thẻ
                </button>
                <button
                  type="button"
                  data-testid="card-bg-scope-single"
                  onClick={() => {
                    setScope('single');
                    setCardErr(null);
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap',
                    scope === 'single'
                      ? 'bg-white dark:bg-[#101319] sona-accent-text shadow-xs'
                      : 'text-slate-500'
                  )}
                >
                  Từng thẻ theo tên ({customCardIds.length})
                </button>
              </div>
            </div>

            {/* Per-card name search & selector */}
            {scope === 'single' && (
              <div className="rounded-2xl bg-[#FAF9F6] dark:bg-[#191E28] border border-[#EAE6DE] dark:border-[#262D3B] p-4 space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B7178] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    maxLength={60}
                    data-testid="card-bg-search-input"
                    value={cardSearch}
                    onChange={(e) => setCardSearch(e.target.value)}
                    placeholder="Tìm theo tên thẻ... (VD: Actors, Animals, Room 7, Cafe)"
                    className="w-full pl-9 pr-8 py-2 rounded-xl bg-white dark:bg-[#101319] border border-[#E4E0D8] dark:border-[#2A3140] focus:border-[#0F766E] text-xs outline-none"
                  />
                  {cardSearch && (
                    <button
                      type="button"
                      onClick={() => setCardSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {searchMatches.map((entry) => {
                    const isSelected = entry.id === activeCardEntry.id;
                    const hasCustom = Boolean(cardPrefs.perCardBackgrounds[entry.id]);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        data-testid={`card-bg-pick-${entry.id}`}
                        onClick={() => setSelectedCardId(entry.id)}
                        className={cn(
                          'px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5',
                          isSelected
                            ? 'sona-accent-bg border-transparent shadow-xs'
                            : 'bg-white dark:bg-[#101319] border-[#E4E0D8] dark:border-[#2A3140] text-[#4C5258] dark:text-slate-300 hover:border-[#0F766E]'
                        )}
                      >
                        <span className="truncate max-w-36">{entry.title}</span>
                        <span className={cn('text-[10px] opacity-75', isSelected ? 'text-white' : 'text-slate-400')}>
                          {entry.badge}
                        </span>
                        {hasCustom && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#D94E2A] shrink-0" title="Đã có nền riêng" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-[#EAE6DE] dark:border-[#262D3B]">
                  <span className="text-xs font-bold text-[#4C5258] dark:text-slate-300 shrink-0">
                    Nhãn riêng trên thẻ "{activeCardEntry.title}":
                  </span>
                  <input
                    type="text"
                    maxLength={32}
                    data-testid="card-custom-label-input"
                    value={currentCardBg?.customLabel || ''}
                    disabled={!currentCardBg}
                    onChange={(e) => updateCurrentCardBgField({ customLabel: e.target.value })}
                    placeholder={
                      currentCardBg
                        ? 'VD: Yêu thích, Ôn thi...'
                        : 'Chọn ảnh nền bên dưới để đặt nhãn'
                    }
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white dark:bg-[#101319] border border-[#E4E0D8] dark:border-[#2A3140] text-xs outline-none focus:border-[#0F766E] disabled:opacity-55"
                  />
                </div>

                {customCardIds.length > 0 && (
                  <div className="pt-2 border-t border-[#EAE6DE] dark:border-[#262D3B] space-y-1.5">
                    <div className="text-[11px] font-bold text-[#6B7178] uppercase">
                      Các thẻ đang có nền riêng ({customCardIds.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {customCardIds.map((cid) => {
                        const info = findCardCatalogEntry(cid);
                        return (
                          <div
                            key={cid}
                            className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-white dark:bg-[#101319] border border-[#E4E0D8] dark:border-[#2A3140] text-xs font-semibold"
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedCardId(cid)}
                              className="cursor-pointer hover:underline truncate max-w-36"
                            >
                              {info?.title || cid}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSingleCardBackground(cid, null)}
                              title="Xóa nền thẻ này"
                              className="p-0.5 rounded-full text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Upload / URL Controls */}
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => cardFileRef.current?.click()}
                className="px-4 py-2.5 rounded-xl sona-accent-bg sona-accent-bg-hover text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                <Upload className="w-4 h-4" /> Tải ảnh từ máy
              </button>
              <input
                ref={cardFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleUploadCardBg}
                className="hidden"
              />
              <div className="flex flex-1 gap-1.5">
                <input
                  type="url"
                  value={cardUrlInput}
                  onChange={(e) => {
                    setCardUrlInput(e.target.value);
                    if (cardErr) setCardErr(null);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleApplyCardUrl()}
                  placeholder="Hoặc dán URL https://..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#F6F4EF] dark:bg-[#0B0D11] border border-[#E4E0D8] dark:border-[#232836] text-xs outline-none focus:border-[#0F766E]"
                />
                <button
                  type="button"
                  disabled={checkingCardUrl}
                  onClick={handleApplyCardUrl}
                  className="px-3.5 py-2 rounded-xl bg-[#171B1E] dark:bg-white text-white dark:text-[#171B1E] text-xs font-bold cursor-pointer disabled:opacity-60 flex items-center gap-1"
                >
                  {checkingCardUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Áp dụng'}
                </button>
              </div>
            </div>

            {cardErr && (
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {cardErr}
              </div>
            )}

            {/* Editorial Presets for Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {EDITORIAL_PRESETS.map((preset) => {
                const active = (currentCardBg?.imageDataUrl || '') === preset.url;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    data-testid={`card-preset-${preset.name}`}
                    onClick={() => {
                      setCardErr(null);
                      if (!preset.url) {
                        applyCardBg(null);
                        showToast('Đã gỡ ảnh nền thẻ');
                      } else {
                        applyCardBg({
                          imageDataUrl: preset.url,
                          overlayOpacity: currentCardBg?.overlayOpacity ?? 0.55,
                          blurPx: currentCardBg?.blurPx ?? 0,
                          customLabel: currentCardBg?.customLabel,
                        });
                        showToast(
                          scope === 'all'
                            ? `Đã áp dụng "${preset.name}" cho tất cả thẻ!`
                            : `Đã áp dụng "${preset.name}" cho "${activeCardEntry.title}"!`
                        );
                      }
                    }}
                    className={cn(
                      'relative h-16 rounded-xl overflow-hidden border-2 transition-all cursor-pointer',
                      active
                        ? 'sona-accent-border ring-2 ring-[#0F766E]/25'
                        : 'border-[#E4E0D8] dark:border-[#232836] hover:border-[#0F766E]/60'
                    )}
                  >
                    {preset.url ? (
                      <img src={preset.url} alt={preset.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-[#F6F4EF] dark:bg-[#0B0D11] flex items-center justify-center text-[11px] font-bold text-slate-400">
                        Không ảnh
                      </div>
                    )}
                    <span className="absolute inset-x-0 bottom-0 px-1 py-0.5 bg-black/65 text-white text-[10px] font-bold truncate">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {currentCardBg && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Độ tối lớp phủ (giữ chữ rõ nét)</span>
                    <span className="font-mono sona-accent-text">
                      {Math.round(currentCardBg.overlayOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={0.85}
                    step={0.05}
                    value={currentCardBg.overlayOpacity}
                    onChange={(e) =>
                      updateCurrentCardBgField({ overlayOpacity: Number(e.target.value) })
                    }
                    className="w-full accent-[#0F766E] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Độ mờ ảnh thẻ (Blur)</span>
                    <span className="font-mono sona-accent-text">{currentCardBg.blurPx}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={1}
                    value={currentCardBg.blurPx}
                    onChange={(e) => updateCurrentCardBgField({ blurPx: Number(e.target.value) })}
                    className="w-full accent-[#0F766E] cursor-pointer"
                  />
                </div>
              </div>
            )}

            {(cardPrefs.globalBackground || customCardIds.length > 0) && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EAE6DE] dark:border-[#232836]">
                {currentCardBg && (
                  <button
                    type="button"
                    onClick={() => applyCardBg(null)}
                    className="px-3 py-1.5 rounded-xl bg-[#F0EDE6] dark:bg-[#1C212C] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {scope === 'all' ? 'Gỡ nền chung' : 'Gỡ nền thẻ này'}
                  </button>
                )}
                {customCardIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      clearAllCardBackgrounds();
                      showToast('Đã gỡ toàn bộ ảnh nền thẻ!');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Gỡ tất cả ảnh nền thẻ
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Section B: Layout, Surface, Radius, Header & Toggles */}
          <section className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 space-y-5">
            <h2 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
              B. Bố cục, Phong cách &amp; Chi tiết trên thẻ
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Bố cục thẻ</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['grid', 'Lưới 3 cột'],
                      ['list', 'Danh sách gọn'],
                      ['compact', 'Thu gọn 4 cột'],
                    ] as [CardLayoutMode, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`card-layout-${id}`}
                      onClick={() => updateCardPrefs({ layout: id })}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-all',
                        cardPrefs.layout === id
                          ? 'sona-accent-bg border-transparent'
                          : 'bg-[#F6F4EF] dark:bg-[#191E28] border-[#E4E0D8] dark:border-[#262D3B] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Phong cách bề mặt</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['solid', 'Nền đặc'],
                      ['warm', 'Giấy ấm'],
                      ['outline', 'Viền tối giản'],
                      ['glass', 'Kính mờ nhẹ'],
                    ] as [CardSurfaceStyle, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateCardPrefs({ surface: id })}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-all',
                        cardPrefs.surface === id
                          ? 'sona-accent-bg border-transparent'
                          : 'bg-[#F6F4EF] dark:bg-[#191E28] border-[#E4E0D8] dark:border-[#262D3B] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Bo góc thẻ</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['sm', 'Sắc nét (8px)'],
                      ['md', 'Chuẩn (16px)'],
                      ['lg', 'Mềm mại (24px)'],
                    ] as [CardRadiusSize, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateCardPrefs({ radius: id })}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-all',
                        cardPrefs.radius === id
                          ? 'sona-accent-bg border-transparent'
                          : 'bg-[#F6F4EF] dark:bg-[#191E28] border-[#E4E0D8] dark:border-[#262D3B] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Phần đầu thẻ bài học</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['band', 'Theo giáo trình'],
                      ['accent', 'Màu chủ đạo'],
                      ['stripe', 'Vạch trái'],
                      ['minimal', 'Tối giản'],
                    ] as [CardHeaderStyle, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateCardPrefs({ headerStyle: id })}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-all',
                        cardPrefs.headerStyle === id
                          ? 'sona-accent-bg border-transparent'
                          : 'bg-[#F6F4EF] dark:bg-[#191E28] border-[#E4E0D8] dark:border-[#262D3B] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#EAE6DE] dark:border-[#232836] flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#4C5258] dark:text-slate-300">
                {(
                  [
                    ['showPillars', '4 icon kỹ năng'],
                    ['showProgressBar', 'Thanh % tiến độ'],
                    ['showSubtitle', 'Mô tả phụ'],
                    ['showCefrBadge', 'Nhãn A1/A2/B1'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cardPrefs[key]}
                      onChange={(e) => updateCardPrefs({ [key]: e.target.checked })}
                      className="accent-[#0F766E] w-4 h-4 rounded cursor-pointer"
                    />
                    {label}
                  </label>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-[#4C5258] dark:text-slate-300">Số bài/trang:</span>
                {([8, 12, 16, 24] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    data-testid={`items-per-page-${n}`}
                    onClick={() => updateCardPrefs({ itemsPerPage: n })}
                    className={cn(
                      'w-8 h-8 rounded-lg font-mono font-bold text-xs cursor-pointer transition-all',
                      cardPrefs.itemsPerPage === n
                        ? 'sona-accent-bg'
                        : 'bg-[#F0EDE6] dark:bg-[#1C212C] text-[#4C5258] dark:text-slate-300'
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Section C: Accent Palette & Reading Typography */}
          <section className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 space-y-5">
            <h2 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA] flex items-center gap-2">
              <Type className="w-4.5 h-4.5 sona-accent-text" />
              C. Màu chủ đạo &amp; Cỡ chữ đọc bài
            </h2>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Bộ màu chủ đạo (Accent)</div>
              <div className="flex flex-wrap gap-2">
                {ACCENT_PALETTES.map((pal) => {
                  const active = typographyPrefs.accent === pal.id;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      data-testid={`accent-btn-${pal.id}`}
                      onClick={() => updateTypographyPrefs({ accent: pal.id })}
                      className={cn(
                        'px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-all',
                        active
                          ? 'sona-accent-border ring-2 ring-black/10 dark:ring-white/15 bg-[#FAF9F6] dark:bg-[#1C212C]'
                          : 'border-[#E4E0D8] dark:border-[#262D3B] hover:border-[#8E8A82]'
                      )}
                    >
                      <span
                        className="w-4 h-4 rounded-full shrink-0 border border-black/15"
                        style={{ backgroundColor: pal.swatch }}
                      />
                      {pal.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Cỡ chữ đọc</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['sm', 'Nhỏ'],
                      ['md', 'Chuẩn'],
                      ['lg', 'Lớn'],
                      ['xl', 'Rất lớn'],
                    ] as [ReadingFontSize, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`font-size-${id}`}
                      onClick={() => updateTypographyPrefs({ fontSize: id })}
                      className={cn(
                        'px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                        typographyPrefs.fontSize === id
                          ? 'sona-accent-bg'
                          : 'bg-[#F0EDE6] dark:bg-[#1C212C] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Kiểu chữ đọc</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['sans', 'Sans hiện đại'],
                      ['serif', 'Serif sách giấy'],
                    ] as [ReadingFontFamily, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`font-family-${id}`}
                      onClick={() => updateTypographyPrefs({ fontFamily: id })}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                        typographyPrefs.fontFamily === id
                          ? 'sona-accent-bg'
                          : 'bg-[#F0EDE6] dark:bg-[#1C212C] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Giãn dòng</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['normal', 'Gọn'],
                      ['relaxed', 'Thoáng'],
                    ] as [ReadingLineHeight, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateTypographyPrefs({ lineHeight: id })}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                        typographyPrefs.lineHeight === id
                          ? 'sona-accent-bg'
                          : 'bg-[#F0EDE6] dark:bg-[#1C212C] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#4C5258] dark:text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={typographyPrefs.warmPaperReader}
                  onChange={(e) => updateTypographyPrefs({ warmPaperReader: e.target.checked })}
                  className="accent-[#0F766E] w-4 h-4 rounded cursor-pointer"
                />
                Chế độ giấy ấm dịu mắt khi đọc bài &amp; transcript
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="reduce-motion-toggle"
                  checked={typographyPrefs.reduceMotion}
                  onChange={(e) => updateTypographyPrefs({ reduceMotion: e.target.checked })}
                  className="accent-[#0F766E] w-4 h-4 rounded cursor-pointer"
                />
                Giảm hiệu ứng chuyển động (Reduce Motion)
              </label>
            </div>

            <div className={cn('rounded-2xl border p-4 text-[#1E242B] dark:text-slate-100', readerPreview.containerClass)}>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E8A82] mb-1">
                Mẫu hiển thị đoạn đọc
              </div>
              <p className={readerPreview.textClass}>
                Listening a little every day builds real confidence. Focus on understanding the meaning first, then shadow the rhythm aloud.
              </p>
            </div>
          </section>
        </div>
      )}

      {/* ================== TAB 2: PAGE & SIDEBAR BACKGROUNDS ================== */}
      {tab === 'backgrounds' && (
        <div className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
                Ảnh nền không gian học
              </h3>
              <p className="text-xs text-[#6B7178] dark:text-slate-400 mt-0.5">
                Ảnh nền trang luôn nằm phía sau khung làm việc, không bao giờ làm mờ chữ trên thẻ học bài.
              </p>
            </div>

            <div className="flex gap-1 bg-[#F0EDE6] dark:bg-[#1C212C] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setBgTarget('page');
                  setBgErr(null);
                }}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all',
                  isPage ? 'bg-white dark:bg-[#14171F] sona-accent-text shadow-xs' : 'text-slate-500'
                )}
              >
                Nền toàn trang
              </button>
              <button
                type="button"
                onClick={() => {
                  setBgTarget('sidebar');
                  setBgErr(null);
                }}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all',
                  !isPage ? 'bg-white dark:bg-[#14171F] sona-accent-text shadow-xs' : 'text-slate-500'
                )}
              >
                Nền Sidebar
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => bgFileRef.current?.click()}
              className="px-4 py-2.5 rounded-xl sona-accent-bg sona-accent-bg-hover text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              <Upload className="w-4 h-4" /> Tải ảnh từ máy
            </button>
            <input
              ref={bgFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleUploadEnvBg}
              className="hidden"
            />
            <div className="flex flex-1 gap-1.5">
              <input
                type="url"
                value={bgUrlInput}
                onChange={(e) => {
                  setBgUrlInput(e.target.value);
                  if (bgErr) setBgErr(null);
                }}
                onKeyDown={(e) => e.key === 'Enter' && handleApplyEnvUrl()}
                placeholder="Hoặc dán URL https://..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#F6F4EF] dark:bg-[#0B0D11] border border-[#E4E0D8] dark:border-[#232836] text-xs outline-none focus:border-[#0F766E]"
              />
              <button
                type="button"
                disabled={checkingBgUrl}
                onClick={handleApplyEnvUrl}
                className="px-3.5 py-2 rounded-xl bg-[#171B1E] dark:bg-white text-white dark:text-[#171B1E] text-xs font-bold cursor-pointer disabled:opacity-60 flex items-center gap-1"
              >
                {checkingBgUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Dùng'}
              </button>
            </div>
          </div>

          {bgErr && (
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {bgErr}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {EDITORIAL_PRESETS.map((p) => {
              const active = (curEnvTheme.imageDataUrl || '') === p.url;
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setBgErr(null);
                    applyEnvBg(p.url || null);
                    showToast(p.url ? `Đã chọn: ${p.name}` : 'Đã khôi phục nền mặc định');
                  }}
                  className={cn(
                    'group relative h-20 rounded-xl overflow-hidden border-2 transition-all cursor-pointer',
                    active
                      ? 'sona-accent-border ring-2 ring-[#0F766E]/25'
                      : 'border-[#E4E0D8] dark:border-[#232836] hover:border-[#0F766E]/60'
                  )}
                >
                  {p.url ? (
                    <img src={p.url} alt={p.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-[#F6F4EF] dark:bg-[#0B0D11] flex items-center justify-center text-xs text-slate-400 font-bold">
                      <ImageIcon className="w-4 h-4 mr-1" /> Sạch
                    </div>
                  )}
                  <span className="absolute inset-x-0 bottom-0 px-1.5 py-0.5 bg-slate-950/65 text-white text-[10px] font-bold truncate">
                    {p.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>{isPage ? 'Độ phủ nền (bảo vệ độ tương phản)' : 'Độ tối lớp phủ Sidebar'}</span>
                <span className="font-mono sona-accent-text">
                  {Math.round(curEnvTheme.overlayOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={isPage ? 0.55 : 0.25}
                max={isPage ? 0.92 : 0.85}
                step={0.05}
                value={curEnvTheme.overlayOpacity}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (isPage) updatePageBackground({ overlayOpacity: v });
                  else updateSidebarTheme({ overlayOpacity: v });
                }}
                className="w-full accent-[#0F766E] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>Độ mờ ảnh nền (Blur)</span>
                <span className="font-mono sona-accent-text">{curEnvTheme.blurPx}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={isPage ? 14 : 12}
                step={1}
                value={curEnvTheme.blurPx}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (isPage) updatePageBackground({ blurPx: v });
                  else updateSidebarTheme({ blurPx: v });
                }}
                className="w-full accent-[#0F766E] cursor-pointer"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (isPage) {
                updatePageBackground({ imageDataUrl: null, overlayOpacity: 0.8, blurPx: 4 });
                showToast('Đã khôi phục nền trang mặc định!');
              } else {
                updateSidebarTheme({ imageDataUrl: null, overlayOpacity: 0.62, blurPx: 3 });
                showToast('Đã khôi phục nền Sidebar mặc định!');
              }
            }}
            className="px-4 py-2 rounded-xl bg-[#F0EDE6] dark:bg-[#1C212C] text-xs font-bold text-[#4C5258] dark:text-slate-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Khôi phục {isPage ? 'nền trang' : 'nền Sidebar'} mặc định
          </button>
        </div>
      )}
    </div>
  );
};
