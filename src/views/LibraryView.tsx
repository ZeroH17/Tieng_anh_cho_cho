import React, { useMemo, useState, useEffect } from 'react';
import {
  Headphones,
  Play,
  Clock,
  Volume2,
  BookOpen,
  Keyboard,
  Mic,
  Layers,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { cn, formatTime } from '../lib/utils';
import {
  getCardRadiusClass,
  getCardSurfaceClass,
  resolveCardBackground,
} from '../lib/cardAppearance';
import { ALL_LESSONS, TRACK_META } from '../data/lessons';
import { useLearningStore } from '../store/useLearningStore';
import { LessonSkeletonCard } from '../components/lucian/LessonSkeletonCard';
import { Pagination } from '../components/Pagination';
import type { CefrLevel, TrackId } from '../types/learning';

interface LibraryViewProps {
  initialTrack: TrackId | 'all';
  globalSearch: string;
  onGlobalSearchChange: (q: string) => void;
  onOpenLesson: (lessonId: string) => void;
  onCustomizeCard?: (cardId: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  initialTrack,
  globalSearch,
  onGlobalSearchChange,
  onOpenLesson,
  onCustomizeCard,
}) => {
  const { state, getLessonProgress } = useLearningStore();
  const { cardPrefs } = state;
  const pageSize = cardPrefs.itemsPerPage;

  const [trackFilter, setTrackFilter] = useState<TrackId | 'all'>(initialTrack);
  const [cefrFilter, setCefrFilter] = useState<CefrLevel | 'all'>('all');
  const [loadingTrack, setLoadingTrack] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setTrackFilter(initialTrack);
  }, [initialTrack]);

  useEffect(() => {
    setPage(1);
  }, [trackFilter, cefrFilter, globalSearch, pageSize]);

  const handleSelectTrack = (t: TrackId | 'all') => {
    if (t === trackFilter) return;
    setLoadingTrack(true);
    setTrackFilter(t);
    window.setTimeout(() => setLoadingTrack(false), 320);
  };

  const filtered = useMemo(() => {
    const q = globalSearch.toLowerCase().trim();
    return ALL_LESSONS.filter((l) => {
      if (trackFilter !== 'all' && l.track !== trackFilter) return false;
      if (cefrFilter !== 'all' && l.cefr !== cefrFilter) return false;
      if (q) {
        const hay = `${l.title} ${l.subtitle || ''} ${l.tags.join(' ')}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [trackFilter, cefrFilter, globalSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedLessons = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const trackTabs: { id: TrackId | 'all'; label: string; count: number }[] = [
    { id: 'all', label: 'Tất cả', count: ALL_LESSONS.length },
    { id: 'a1', label: TRACK_META.a1.shortName, count: TRACK_META.a1.count },
    { id: 'basic', label: TRACK_META.basic.shortName, count: TRACK_META.basic.count },
    { id: 'voa', label: TRACK_META.voa.shortName, count: TRACK_META.voa.count },
    { id: 'intermediate', label: TRACK_META.intermediate.shortName, count: TRACK_META.intermediate.count },
  ];

  const radiusCls = getCardRadiusClass(cardPrefs.radius);
  const gridCls =
    cardPrefs.layout === 'list'
      ? 'flex flex-col gap-3'
      : cardPrefs.layout === 'compact'
        ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
        : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#171B1E] dark:text-[#F1EFEA] tracking-tight">
            Thư viện luyện nghe
          </h1>
          <p className="text-sm text-[#6B7178] dark:text-slate-400 mt-1">
            Toàn bộ {ALL_LESSONS.length} bài học tương tác — chọn bộ giáo trình phù hợp trình độ của bạn.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onCustomizeCard && (
            <button
              type="button"
              onClick={() => onCustomizeCard('')}
              className="sona-surface px-3 py-1.5 rounded-full border border-[#E4E0D8] dark:border-[#232836] hover:border-[#0F766E] text-xs font-bold text-[#4C5258] dark:text-slate-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Tùy chỉnh thẻ
            </button>
          )}
          <div className="text-xs font-bold sona-accent-soft sona-accent-text border sona-accent-border/30 px-3 py-1.5 rounded-full whitespace-nowrap">
            {totalPages > 1
              ? `Trang ${safePage}/${totalPages} • ${filtered.length} bài`
              : `Hiển thị ${filtered.length} bài`}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {trackTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => handleSelectTrack(t.id)}
              data-testid={`track-tab-${t.id}`}
              className={cn(
                'px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5',
                trackFilter === t.id
                  ? 'sona-accent-bg shadow-xs'
                  : 'bg-[#F6F4EF] dark:bg-[#191E28] text-[#4C5258] dark:text-slate-300 hover:bg-[#EAE6DE] dark:hover:bg-[#232938]'
              )}
            >
              <span>{t.label}</span>
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded-full text-[10px]',
                  trackFilter === t.id
                    ? 'bg-white/25 text-white'
                    : 'bg-white dark:bg-[#101319] text-slate-500'
                )}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EAE6DE] dark:border-[#232836]">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[#6B7178] mr-1">Trình độ:</span>
            {(['all', 'A1', 'A2', 'B1'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setCefrFilter(lvl)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer',
                  cefrFilter === lvl
                    ? 'bg-[#171B1E] dark:bg-white text-white dark:text-[#171B1E] border-transparent'
                    : 'border-[#E4E0D8] dark:border-[#2A3140] text-[#4C5258] dark:text-slate-400 hover:bg-[#F6F4EF] dark:hover:bg-[#191E28]'
                )}
              >
                {lvl === 'all' ? 'Mọi cấp độ' : lvl}
              </button>
            ))}
          </div>

          <div className="relative sm:hidden w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => onGlobalSearchChange(e.target.value)}
              placeholder="Tìm bài học..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#F6F4EF] dark:bg-[#191E28] text-xs outline-none"
            />
          </div>
        </div>
      </div>

      {/* Lessons Grid / List */}
      {loadingTrack ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <LessonSkeletonCard key={i} isLoading />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="sona-surface rounded-2xl border border-dashed border-[#D6D1C7] dark:border-[#2A3140] p-12 text-center space-y-2">
          <Headphones className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="font-display font-bold text-[#4C5258] dark:text-slate-300">
            Không tìm thấy bài học phù hợp
          </div>
          <p className="text-xs text-[#6B7178]">Hãy thử xóa từ khóa tìm kiếm hoặc chuyển sang tab Tất cả.</p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className={gridCls} data-testid="library-lessons-container">
            {paginatedLessons.map((lesson) => {
              const meta = TRACK_META[lesson.track];
              const prog = getLessonProgress(lesson.id);
              const pInput = Boolean(prog?.inputCompleted);
              const pRecall = (prog?.clozeScore ?? 0) >= 50 || (prog?.dictationCompletedSentenceIds.length ?? 0) > 0;
              const pShadow = (prog?.shadowingCompletedSentenceIds.length ?? 0) > 0;
              const pSrs = (prog?.srsAddedCount ?? 0) > 0;
              const masteryPct = ([pInput, pRecall, pShadow, pSrs].filter(Boolean).length / 4) * 100;

              const customBg = resolveCardBackground(lesson.id, cardPrefs);
              const hasBg = Boolean(customBg?.imageDataUrl);
              const surfaceCls = getCardSurfaceClass(cardPrefs.surface, hasBg);
              const isList = cardPrefs.layout === 'list';

              return (
                <div
                  key={lesson.id}
                  onClick={() => onOpenLesson(lesson.id)}
                  data-testid={`lesson-card-${lesson.id}`}
                  className={cn(
                    'group relative border overflow-hidden cursor-pointer transition-all hover:shadow-lg hover:-translate-y-0.5',
                    radiusCls,
                    surfaceCls,
                    !hasBg && meta.borderHover,
                    isList ? 'flex flex-col sm:flex-row sm:items-center justify-between' : 'flex flex-col'
                  )}
                >
                  {/* Custom Card Background Layer */}
                  {hasBg && customBg && (
                    <>
                      <div
                        data-testid="card-custom-bg"
                        aria-hidden="true"
                        className="absolute inset-0 bg-cover bg-center scale-105 pointer-events-none"
                        style={{
                          backgroundImage: `url("${customBg.imageDataUrl}")`,
                          filter: `blur(${customBg.blurPx}px)`,
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          backgroundColor: `rgba(11, 13, 17, ${customBg.overlayOpacity})`,
                        }}
                      />
                    </>
                  )}

                  {/* Left Stripe Mode */}
                  {!hasBg && cardPrefs.headerStyle === 'stripe' && (
                    <div
                      aria-hidden="true"
                      className={cn(
                        'absolute left-0 inset-y-0 w-1.5 bg-gradient-to-b',
                        meta.gradient
                      )}
                    />
                  )}

                  {/* Optional Quick-Customize Button */}
                  {onCustomizeCard && (
                    <button
                      type="button"
                      data-testid={`customize-card-btn-${lesson.id}`}
                      title="Tùy chỉnh nền thẻ này"
                      aria-label={`Tùy chỉnh nền thẻ ${lesson.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onCustomizeCard(lesson.id);
                      }}
                      className={cn(
                        'absolute top-2.5 right-2.5 z-20 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer',
                        hasBg || (cardPrefs.headerStyle !== 'minimal' && cardPrefs.headerStyle !== 'stripe' && !isList)
                          ? 'bg-black/35 hover:bg-black/55 text-white'
                          : 'bg-[#F0EDE6]/90 dark:bg-[#232938]/90 text-[#4C5258] dark:text-slate-200 hover:bg-[#E4E0D8]'
                      )}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Header Band (only for non-list grid/compact when band/accent enabled & no custom bg) */}
                  {!isList && !hasBg && (cardPrefs.headerStyle === 'band' || cardPrefs.headerStyle === 'accent') && (
                    <div
                      className={cn(
                        'relative z-10 p-4 text-white flex flex-col justify-between',
                        cardPrefs.layout === 'compact' ? 'h-16 p-3' : 'h-20',
                        cardPrefs.headerStyle === 'accent'
                          ? 'sona-accent-bg'
                          : cn('bg-gradient-to-br', meta.gradient)
                      )}
                    >
                      <div className="flex items-center justify-between pr-7">
                        <span className="px-2 py-0.5 rounded-md bg-white/20 backdrop-blur-xs text-[10px] font-bold uppercase tracking-wide flex items-center gap-1">
                          {lesson.audioType === 'mp3' ? <Volume2 className="w-3 h-3" /> : <Headphones className="w-3 h-3" />}
                          {lesson.audioType === 'mp3' ? 'MP3 Bản xứ' : 'AI Voice'}
                        </span>
                        {cardPrefs.showCefrBadge && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-950/25 text-[11px] font-extrabold">
                            {lesson.cefr}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-semibold text-white/90">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatTime(lesson.durationSec)}
                        </span>
                        <span>{lesson.sentences.length} câu</span>
                      </div>
                      <div className="absolute right-3.5 bottom-3 w-8 h-8 rounded-full bg-white text-slate-900 flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all">
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      </div>
                    </div>
                  )}

                  {/* Card Body */}
                  <div
                    className={cn(
                      'relative z-10 flex-1 flex justify-between gap-3',
                      cardPrefs.layout === 'compact' ? 'p-3.5 flex-col' : isList ? 'p-4 flex-col sm:flex-row sm:items-center' : 'p-4 flex-col',
                      !hasBg && cardPrefs.headerStyle === 'stripe' && 'pl-5'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 pr-6">
                        <span
                          className={cn(
                            'text-[11px] font-bold uppercase tracking-wide',
                            hasBg ? 'text-white/75' : 'text-[#8E8A82] dark:text-slate-400'
                          )}
                        >
                          {meta.shortName} • #{String(lesson.order).padStart(2, '0')}
                        </span>
                        {cardPrefs.showCefrBadge && (hasBg || isList || cardPrefs.headerStyle === 'stripe' || cardPrefs.headerStyle === 'minimal') && (
                          <span
                            className={cn(
                              'px-1.5 py-0.5 rounded text-[10px] font-extrabold',
                              hasBg ? 'bg-white/20 text-white' : 'bg-[#F0EDE6] dark:bg-[#1E2430] text-[#4C5258] dark:text-slate-300'
                            )}
                          >
                            {lesson.cefr}
                          </span>
                        )}
                        {customBg?.customLabel && (
                          <span
                            data-testid="card-custom-label"
                            className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold"
                          >
                            {customBg.customLabel}
                          </span>
                        )}
                      </div>

                      <h3
                        className={cn(
                          'font-display font-bold mt-0.5 line-clamp-1 transition-colors',
                          cardPrefs.layout === 'compact' ? 'text-sm' : 'text-base',
                          hasBg ? 'text-white' : 'text-[#171B1E] dark:text-[#F1EFEA] group-hover:text-[#0F766E] dark:group-hover:text-teal-300'
                        )}
                      >
                        {lesson.title}
                      </h3>
                      {cardPrefs.showSubtitle && lesson.subtitle && (
                        <p
                          className={cn(
                            'text-xs mt-1 line-clamp-1',
                            hasBg ? 'text-white/80' : 'text-[#6B7178] dark:text-slate-400'
                          )}
                        >
                          {lesson.subtitle}
                        </p>
                      )}

                      {(hasBg || isList || cardPrefs.headerStyle === 'stripe' || cardPrefs.headerStyle === 'minimal') && (
                        <div
                          className={cn(
                            'mt-1.5 flex items-center gap-3 text-[11px] font-medium',
                            hasBg ? 'text-white/75' : 'text-[#8E8A82] dark:text-slate-400'
                          )}
                        >
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {formatTime(lesson.durationSec)}
                          </span>
                          <span>{lesson.sentences.length} câu</span>
                        </div>
                      )}
                    </div>

                    {/* Pillars + Progress */}
                    {(cardPrefs.showPillars || cardPrefs.showProgressBar) && (
                      <div
                        className={cn(
                          'space-y-2',
                          isList ? 'sm:w-52 shrink-0' : cn('pt-2 border-t', hasBg ? 'border-white/15' : 'border-[#EAE6DE] dark:border-[#232836]')
                        )}
                      >
                        {cardPrefs.showPillars && (
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              {[
                                { active: pInput, icon: BookOpen, title: 'Nghe hiểu i+1' },
                                { active: pRecall, icon: Keyboard, title: 'Chép chính tả' },
                                { active: pShadow, icon: Mic, title: 'Shadowing' },
                                { active: pSrs, icon: Layers, title: 'Đã lưu SRS' },
                              ].map((dot, idx) => {
                                const Icon = dot.icon;
                                return (
                                  <span
                                    key={idx}
                                    title={dot.title}
                                    className={cn(
                                      'w-6 h-6 rounded-lg flex items-center justify-center',
                                      hasBg
                                        ? dot.active
                                          ? 'bg-emerald-400/30 text-emerald-100'
                                          : 'bg-white/15 text-white/65'
                                        : dot.active
                                          ? 'sona-accent-soft sona-accent-text'
                                          : 'bg-[#F0EDE6] text-[#8E8A82] dark:bg-[#1E2430] dark:text-slate-500'
                                    )}
                                  >
                                    <Icon className="w-3 h-3" />
                                  </span>
                                );
                              })}
                            </div>
                            <span
                              className={cn(
                                'text-[11px] font-bold font-mono',
                                hasBg ? 'text-white/85' : 'text-[#6B7178]'
                              )}
                            >
                              {Math.round(masteryPct)}%
                            </span>
                          </div>
                        )}
                        {cardPrefs.showProgressBar && (
                          <div
                            className={cn(
                              'h-1.5 w-full rounded-full overflow-hidden',
                              hasBg ? 'bg-white/20' : 'bg-[#EAE6DE] dark:bg-[#232836]'
                            )}
                          >
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                hasBg ? 'bg-emerald-400' : 'sona-accent-bg'
                              )}
                              style={{ width: `${masteryPct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <Pagination
            currentPage={safePage}
            totalItems={filtered.length}
            pageSize={pageSize}
            itemLabel="bài học"
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
};
