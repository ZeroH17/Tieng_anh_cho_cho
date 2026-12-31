import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Headphones,
  Search,
  SlidersHorizontal,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { cn, cleanClickableWord } from '../lib/utils';
import {
  getCardRadiusClass,
  getCardSurfaceClass,
  getReaderClasses,
  resolveCardBackground,
} from '../lib/cardAppearance';
import { speakText, stopSpeaking } from '../lib/ttsEngine';
import { ALL_LESSONS, TRACK_META } from '../data/lessons';
import { Pagination } from '../components/Pagination';
import { IconArticles } from '../components/icons/SonaIcons';
import { useLearningStore } from '../store/useLearningStore';
import type { Lesson, TrackId } from '../types/learning';

const WordPopover = React.lazy(() =>
  import('../components/WordPopover').then((m) => ({ default: m.WordPopover }))
);

interface ArticlesViewProps {
  onOpenLesson: (lessonId: string) => void;
  onCustomizeCard?: (cardId: string) => void;
}

export const ArticlesView: React.FC<ArticlesViewProps> = ({ onOpenLesson, onCustomizeCard }) => {
  const { state } = useLearningStore();
  const { cardPrefs } = state;
  const readerClasses = getReaderClasses(state.typographyPrefs);
  const pageSize = cardPrefs.itemsPerPage;

  const [articleTrack, setArticleTrack] = useState<TrackId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [readingAloud, setReadingAloud] = useState(false);

  const [popover, setPopover] = useState<{
    word: string;
    context: string;
    position: { x: number; y: number };
    lessonId?: string;
  } | null>(null);

  useEffect(() => {
    setPage(1);
  }, [articleTrack, searchQuery, pageSize]);

  useEffect(() => {
    stopSpeaking();
    setReadingAloud(false);
    setPopover(null);
  }, [selectedLesson?.id]);

  useEffect(() => () => stopSpeaking(), []);

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return ALL_LESSONS.filter((l) => {
      if (articleTrack !== 'all' && l.track !== articleTrack) return false;
      if (q) {
        const hay = `${l.title} ${l.subtitle || ''} ${l.sentences[0]?.text || ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [articleTrack, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const handleToggleReadAloud = (text: string) => {
    if (readingAloud) {
      stopSpeaking();
      setReadingAloud(false);
      return;
    }
    setReadingAloud(true);
    speakText(text, {
      rate: 0.9,
      onEnd: () => setReadingAloud(false),
    });
  };

  const handleWordClick = (raw: string, context: string, e: React.MouseEvent, lessonId?: string) => {
    const clean = cleanClickableWord(raw);
    if (clean.length < 2) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPopover({
      word: clean,
      context,
      lessonId,
      position: { x: rect.left + rect.width / 2, y: rect.bottom },
    });
  };

  const renderClickableParagraph = (para: string, lessonId?: string) =>
    para.split(' ').map((tok, i, arr) => (
      <React.Fragment key={i}>
        <span
          onClick={(e) => handleWordClick(tok, para, e, lessonId)}
          className="cursor-pointer rounded px-0.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 hover:text-emerald-800 dark:hover:text-emerald-200 transition-colors"
        >
          {tok}
        </span>
        {i < arr.length - 1 ? ' ' : ''}
      </React.Fragment>
    ));

  if (selectedLesson) {
    const fullText = selectedLesson.sentences.map((s) => s.text).join(' ');
    const meta = TRACK_META[selectedLesson.track];

    return (
      <div className="space-y-5 max-w-4xl mx-auto" data-testid="articles-detail-view">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setSelectedLesson(null)}
            className="sona-surface px-3.5 py-2 rounded-xl border border-[#E4E0D8] dark:border-[#232836] hover:border-[#0F766E] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Danh sách bài đọc
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleToggleReadAloud(fullText)}
              className={cn(
                'px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all',
                readingAloud
                  ? 'bg-rose-500 text-white'
                  : 'bg-[#E9F2F0] dark:bg-teal-950/60 text-[#0F4C45] dark:text-teal-300 border border-[#0F766E]/30'
              )}
            >
              {readingAloud ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
              {readingAloud ? 'Dừng đọc' : 'Nghe AI đọc'}
            </button>
            <button
              onClick={() => onOpenLesson(selectedLesson.id)}
              className="px-3.5 py-2 rounded-xl bg-[#0F4C45] hover:bg-[#0D403A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5" /> Mở Studio Nghe
            </button>
          </div>
        </div>

        <article className={cn('rounded-3xl border p-6 sm:p-8 shadow-sm space-y-5', readerClasses.containerClass)}>
          <div className="border-b border-[#EAE6DE] dark:border-[#232836] pb-4 space-y-2">
            <div className="flex items-center gap-2">
              <span className={cn('px-2.5 py-0.5 rounded-full text-[11px] font-bold', meta.accentBg, meta.accentText)}>
                {meta.shortName}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#F0EDE6] dark:bg-[#1C212C] text-[11px] font-bold">
                {selectedLesson.cefr}
              </span>
            </div>
            <h1 className="font-display font-extrabold text-2xl text-[#171B1E] dark:text-[#F1EFEA]">
              {selectedLesson.title}
            </h1>
            <p className="text-xs text-[#6B7178] dark:text-slate-400">
              Nhấp vào bất kỳ từ nào để tra nghĩa nhanh &amp; lưu vào bộ ôn SRS.
            </p>
          </div>

          <div className={cn('space-y-3 text-[#1E242B] dark:text-slate-100', readerClasses.textClass)}>
            {selectedLesson.sentences.map((s) => (
              <p key={s.id}>
                {s.speaker && (
                  <span className="inline-block mr-2 px-2 py-0.5 rounded bg-[#F0EDE6] dark:bg-[#1C212C] text-[11px] font-bold uppercase text-[#4C5258] dark:text-slate-300 align-middle">
                    {s.speaker}
                  </span>
                )}
                {renderClickableParagraph(s.text, selectedLesson.id)}
              </p>
            ))}
          </div>

          {selectedLesson.keyPhrases.length > 0 && (
            <div className="pt-4 border-t border-[#EAE6DE] dark:border-[#232836] space-y-2">
              <div className="text-xs font-bold text-[#6B7178] dark:text-slate-400 uppercase tracking-wide">
                Từ &amp; cụm từ trọng tâm
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedLesson.keyPhrases.slice(0, 12).map((kp) => (
                  <span
                    key={kp.id}
                    className="px-2.5 py-1 rounded-lg bg-[#FDF3E7] dark:bg-amber-950/50 border border-[#F2D5AF] dark:border-amber-800/50 text-xs font-semibold text-[#7C470C] dark:text-amber-200"
                  >
                    {kp.phrase}
                  </span>
                ))}
              </div>
            </div>
          )}
        </article>

        {popover && (
          <Suspense fallback={null}>
            <WordPopover
              word={popover.word}
              contextSentence={popover.context}
              lessonId={popover.lessonId}
              position={popover.position}
              onClose={() => setPopover(null)}
            />
          </Suspense>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="articles-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#171B1E] dark:text-[#F1EFEA] tracking-tight flex items-center gap-2.5">
            <IconArticles size={27} className="text-[#0F766E] dark:text-teal-400 shrink-0" />
            Đọc mở rộng ({ALL_LESSONS.length} bài)
          </h1>
          <p className="text-sm text-[#6B7178] dark:text-slate-400 mt-1">
            Đọc transcript sạch từ toàn bộ bài nghe, nhấp vào từ để tra nhanh và lưu sang SRS.
          </p>
        </div>
        <span className="px-3 py-1.5 rounded-full bg-[#E9F2F0] dark:bg-teal-950/60 border border-[#0F766E]/30 text-xs font-bold text-[#0F4C45] dark:text-teal-300 self-start whitespace-nowrap">
          {totalPages > 1
            ? `Trang ${safePage}/${totalPages} • ${filtered.length} bài`
            : `${filtered.length} bài`}
        </span>
      </div>

      {/* Filter Toolbar */}
      <div className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', `Tất cả (${ALL_LESSONS.length})`],
              ['a1', `${TRACK_META.a1.shortName} (${TRACK_META.a1.count})`],
              ['basic', `${TRACK_META.basic.shortName} (${TRACK_META.basic.count})`],
              ['voa', `${TRACK_META.voa.shortName} (${TRACK_META.voa.count})`],
              ['intermediate', `${TRACK_META.intermediate.shortName} (${TRACK_META.intermediate.count})`],
            ] as const
          ).map(([tid, label]) => (
            <button
              key={tid}
              type="button"
              onClick={() => setArticleTrack(tid)}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all',
                articleTrack === tid
                  ? 'bg-[#0F4C45] text-white'
                  : 'bg-[#F6F4EF] dark:bg-[#191E28] text-[#4C5258] dark:text-slate-300 hover:bg-[#EAE6DE] dark:hover:bg-[#232938]'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative md:w-64">
          <Search className="w-4 h-4 text-[#6B7178] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            maxLength={80}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm bài đọc..."
            className="w-full pl-9 pr-8 py-1.5 rounded-xl bg-[#F6F4EF] dark:bg-[#191E28] border border-[#E4E0D8] dark:border-[#262D3B] focus:border-[#0F766E] text-xs outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Xóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="sona-surface rounded-2xl border border-dashed border-[#D6D1C7] dark:border-[#2A3140] p-12 text-center space-y-2">
          <IconArticles size={36} className="text-slate-300 mx-auto" />
          <div className="font-display font-bold text-[#4C5258] dark:text-slate-300">
            Không tìm thấy bài đọc phù hợp
          </div>
          <p className="text-xs text-[#6B7178]">Thử xóa từ khóa hoặc chuyển sang tab Tất cả.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className={cn(
              cardPrefs.layout === 'list'
                ? 'flex flex-col gap-3'
                : cardPrefs.layout === 'compact'
                  ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
            )}
          >
            {paginated.map((l) => {
              const meta = TRACK_META[l.track];
              const customBg = resolveCardBackground(l.id, cardPrefs);
              const hasBg = Boolean(customBg?.imageDataUrl);
              return (
                <div
                  key={l.id}
                  onClick={() => setSelectedLesson(l)}
                  data-testid={`reading-article-card-${l.id}`}
                  className={cn(
                    'group relative overflow-hidden border p-4 cursor-pointer transition-all hover:shadow-md flex flex-col justify-between gap-2.5',
                    getCardRadiusClass(cardPrefs.radius),
                    getCardSurfaceClass(cardPrefs.surface, hasBg),
                    !hasBg && 'hover:border-[#0F766E]'
                  )}
                >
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
                        style={{ backgroundColor: `rgba(11, 13, 17, ${customBg.overlayOpacity})` }}
                      />
                    </>
                  )}
                  {onCustomizeCard && (
                    <button
                      type="button"
                      title="Tùy chỉnh nền thẻ này"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCustomizeCard(l.id);
                      }}
                      className={cn(
                        'absolute top-2 right-2 z-20 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer',
                        hasBg ? 'bg-black/35 text-white' : 'bg-[#F0EDE6]/90 dark:bg-[#232938]/90 text-[#4C5258] dark:text-slate-200'
                      )}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="relative z-10 flex items-center justify-between pr-6">
                    <span className={cn('px-2 py-0.5 rounded-md text-[10px] font-bold', hasBg ? 'bg-white/20 text-white' : cn(meta.accentBg, meta.accentText))}>
                      {meta.shortName}
                    </span>
                    {cardPrefs.showCefrBadge && (
                      <span className={cn('text-[11px] font-bold', hasBg ? 'text-white/80' : 'text-slate-400')}>
                        {l.cefr}
                      </span>
                    )}
                  </div>
                  <div className="relative z-10">
                    <h4 className={cn('font-display font-bold text-sm line-clamp-1', hasBg ? 'text-white' : 'text-[#171B1E] dark:text-[#F1EFEA]')}>
                      {l.title}
                    </h4>
                    {cardPrefs.showSubtitle && (
                      <p className={cn('text-xs mt-1 line-clamp-2', hasBg ? 'text-white/80' : 'text-[#6B7178] dark:text-slate-400')}>
                        {l.sentences[0]?.text}
                      </p>
                    )}
                  </div>
                  <div className={cn('relative z-10 text-[11px] font-bold flex items-center gap-1 pt-1', hasBg ? 'text-emerald-300' : 'sona-accent-text')}>
                    Đọc sạch &amp; Tra từ <ArrowRight className="w-3 h-3" />
                  </div>
                </div>
              );
            })}
          </div>

          <Pagination
            currentPage={safePage}
            totalItems={filtered.length}
            pageSize={pageSize}
            itemLabel="bài đọc"
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
};
