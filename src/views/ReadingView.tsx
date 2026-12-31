import React, { Suspense, useState, useEffect } from 'react';
import {
  BookOpenText,
  Volume2,
  Square,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  PenLine,
  SlidersHorizontal,
} from 'lucide-react';
import { IconVerified } from '../components/icons/SonaIcons';
import { cn, cleanClickableWord } from '../lib/utils';
import {
  getCardRadiusClass,
  getCardSurfaceClass,
  getReaderClasses,
  resolveCardBackground,
} from '../lib/cardAppearance';
import { speakText, stopSpeaking } from '../lib/ttsEngine';
import { A1_MAIN_READINGS, A1_STORY_EPISODES } from '../data/readWrite';
import { useLearningStore } from '../store/useLearningStore';
import { useToast } from '../components/lucian/LucianToastProvider';
import type { ReadingPassage } from '../types/learning';

const WordPopover = React.lazy(() =>
  import('../components/WordPopover').then((m) => ({ default: m.WordPopover }))
);

type ReadingCategory = 'story' | 'a1';

interface ReadingViewProps {
  initialPassageId?: string | null;
  onGoToWriting: (promptId?: string) => void;
  onCustomizeCard?: (cardId: string) => void;
}

export const ReadingView: React.FC<ReadingViewProps> = ({
  initialPassageId,
  onGoToWriting,
  onCustomizeCard,
}) => {
  const { state, saveReadingResult } = useLearningStore();
  const readerClasses = getReaderClasses(state.typographyPrefs);
  const { cardPrefs } = state;
  const { showToast } = useToast();
  const [category, setCategory] = useState<ReadingCategory>('story');
  const [selectedPassage, setSelectedPassage] = useState<ReadingPassage | null>(null);
  const [readingAloud, setReadingAloud] = useState(false);

  // Quiz state for A1 readings & Room 7 story
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [quizWarn, setQuizWarn] = useState<string | null>(null);

  // Word lookup popover
  const [popover, setPopover] = useState<{
    word: string;
    context: string;
    position: { x: number; y: number };
    lessonId?: string;
  } | null>(null);

  useEffect(() => {
    if (initialPassageId) {
      const p =
        A1_STORY_EPISODES.find((x) => x.id === initialPassageId) ||
        A1_MAIN_READINGS.find((x) => x.id === initialPassageId);
      if (p) {
        setCategory(p.kind === 'story' ? 'story' : 'a1');
        setSelectedPassage(p);
      }
    }
  }, [initialPassageId]);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    stopSpeaking();
    setReadingAloud(false);
  }, [selectedPassage?.id]);

  useEffect(() => () => stopSpeaking(), []);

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

  const renderClickableParagraph = (para: string, lessonId?: string) => {
    return para.split(' ').map((tok, i, arr) => (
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
  };

  const handleSubmitQuiz = () => {
    if (!selectedPassage) return;
    const total = selectedPassage.questions.length;
    const unanswered = total - selectedPassage.questions.filter((q) => answers[q.id] !== undefined).length;
    if (unanswered > 0 && !quizWarn) {
      setQuizWarn(`Bạn còn ${unanswered} câu chưa chọn đáp án. Hãy chọn thêm hoặc bấm "Nộp bài" lần nữa để chấm điểm ngay.`);
      return;
    }
    setQuizWarn(null);
    setSubmitted(true);
    const correct = selectedPassage.questions.filter(
      (q) => answers[q.id] === q.answerIndex
    ).length;
    const pct = Math.round((correct / Math.max(1, total)) * 100);
    saveReadingResult(selectedPassage.id, pct);
    showToast(`Hoàn thành đọc hiểu: ${correct}/${total} câu (${pct}%)`);
  };

  // ================= DETAIL VIEW: A1 READING / STORY =================
  if (selectedPassage) {
    const fullText = selectedPassage.paragraphs.join(' ');
    const correctCount = selectedPassage.questions.filter(
      (q) => answers[q.id] === q.answerIndex
    ).length;
    const scorePct = Math.round(
      (correctCount / Math.max(1, selectedPassage.questions.length)) * 100
    );
    const list = selectedPassage.kind === 'story' ? A1_STORY_EPISODES : A1_MAIN_READINGS;
    const curIdx = list.findIndex((x) => x.id === selectedPassage.id);
    const nextPassage = curIdx >= 0 && curIdx + 1 < list.length ? list[curIdx + 1] : null;

    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setSelectedPassage(null)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              )}
            >
              {readingAloud ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" /> Dừng đọc
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" /> Nghe AI đọc bài
                </>
              )}
            </button>
            <button
              onClick={() => onGoToWriting(`write-a1-${String(selectedPassage.unit).padStart(2, '0')}`)}
              className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <PenLine className="w-3.5 h-3.5" /> Luyện viết Unit {selectedPassage.unit}
            </button>
          </div>
        </div>

        {/* Passage Reader Card */}
        <article className={cn('rounded-3xl border p-6 sm:p-8 shadow-sm space-y-5', readerClasses.containerClass)}>
          <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                {selectedPassage.kind === 'story' ? 'Truyện Room 7' : 'Đọc hiểu A1'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold">
                Unit {selectedPassage.unit} • {selectedPassage.cefr}
              </span>
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white leading-tight">
              {selectedPassage.title}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mẹo: Nhấp vào bất kỳ từ tiếng Anh nào để tra nghĩa nhanh &amp; lưu vào bộ ôn SRS!
            </p>
          </div>

          <div className={cn('space-y-4 text-slate-800 dark:text-slate-100', readerClasses.textClass)}>
            {selectedPassage.paragraphs.map((p, idx) => (
              <p key={idx}>{renderClickableParagraph(p, selectedPassage.lessonId)}</p>
            ))}
          </div>
        </article>

        {/* Comprehension Quiz Card */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                Câu hỏi đọc hiểu (Active Recall)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Trả lời hết {selectedPassage.questions.length} câu rồi bấm kiểm tra để xem điểm &amp; đáp án.
              </p>
            </div>
            {submitted && (
              <span
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-sm font-extrabold flex items-center gap-1.5',
                  scorePct >= 75
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
                )}
              >
                <IconVerified size={16} />
                {correctCount}/{selectedPassage.questions.length} câu ({scorePct}%)
              </span>
            )}
          </div>

          <div className="space-y-4">
            {selectedPassage.questions.map((q, qi) => {
              const chosen = answers[q.id];
              return (
                <div
                  key={q.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-2.5"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    <span className="inline-block mr-2 px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[11px] font-bold">
                      {q.type === 'tf' ? 'Đ/S' : `Q${qi + 1}`}
                    </span>
                    {q.prompt}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((opt, oi) => {
                      const isPicked = chosen === oi;
                      const isCorrectOpt = oi === q.answerIndex;
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => {
                            if (submitted) return;
                            setAnswers((prev) => ({ ...prev, [q.id]: oi }));
                          }}
                          className={cn(
                            'px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer',
                            submitted
                              ? isCorrectOpt
                                ? 'bg-emerald-100 dark:bg-emerald-900/60 border-emerald-500 text-emerald-800 dark:text-emerald-200 font-bold'
                                : isPicked
                                  ? 'bg-rose-100 dark:bg-rose-900/60 border-rose-500 text-rose-700 dark:text-rose-200'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 opacity-50'
                              : isPicked
                                ? 'bg-emerald-500 text-white border-emerald-500 shadow-xs'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                          )}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {quizWarn && !submitted && (
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 rounded-xl">
              {quizWarn}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {!submitted ? (
              <button
                onClick={handleSubmitQuiz}
                data-testid="reading-check-btn"
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-sm cursor-pointer"
              >
                Nộp bài &amp; Chấm điểm
              </button>
            ) : (
              <button
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold cursor-pointer"
              >
                Làm lại
              </button>
            )}

            {nextPassage && (
              <button
                onClick={() => setSelectedPassage(nextPassage)}
                className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                Bài tiếp: {nextPassage.title.slice(0, 24)} <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>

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

  // ================= LIBRARY LIST VIEW =================
  const currentPassages = category === 'story' ? A1_STORY_EPISODES : A1_MAIN_READINGS;
  const doneCount = state.completedReadingIds.length;

  return (
    <div className="space-y-5" data-testid="reading-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight">
            Đọc hiểu &amp; Truyện (Reading)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Đọc truyện dài kỳ <strong>Room 7</strong> và 12 bài đọc hiểu A1 kèm câu hỏi Đúng/Sai &amp; Trắc nghiệm.
          </p>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 self-start">
          Đã hoàn thành: {doneCount}/24 bài A1
        </span>
      </div>

      {/* Category Tabs (strictly 2 functions) */}
      <div className="sona-surface flex flex-wrap gap-1.5 p-1.5 rounded-2xl border border-[#E4E0D8] dark:border-[#232836]">
        {(
          [
            ['story', '1. Truyện dài kỳ Room 7 (12)', BookMarked],
            ['a1', '2. Đọc hiểu A1 + Đúng/Sai (12)', BookOpenText],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setCategory(id)}
            data-testid={`reading-tab-${id}`}
            className={cn(
              'flex-1 min-w-[180px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer',
              category === id
                ? 'bg-[#0F4C45] text-white shadow-xs'
                : 'text-[#4C5258] dark:text-slate-400 hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C]'
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </button>
        ))}
      </div>

      {/* Grid of A1 Stories / Readings */}
      <div
        className={cn(
          cardPrefs.layout === 'list'
            ? 'flex flex-col gap-3'
            : cardPrefs.layout === 'compact'
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
        )}
      >
        {currentPassages.map((p) => {
          const done = state.completedReadingIds.includes(p.id);
          const score = state.readingScores[p.id];
          const customBg = resolveCardBackground(p.id, cardPrefs);
          const hasBg = Boolean(customBg?.imageDataUrl);
          return (
            <div
              key={p.id}
              onClick={() => setSelectedPassage(p)}
              data-testid={`reading-card-${p.id}`}
              className={cn(
                'relative overflow-hidden group border p-5 cursor-pointer transition-all hover:shadow-md flex flex-col justify-between gap-4',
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
                    onCustomizeCard(p.id);
                  }}
                  className={cn(
                    'absolute top-2.5 right-2.5 z-20 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer',
                    hasBg
                      ? 'bg-black/35 hover:bg-black/55 text-white'
                      : 'bg-[#F0EDE6]/90 dark:bg-[#232938]/90 text-[#4C5258] dark:text-slate-200'
                  )}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              )}

              <div className="relative z-10 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1 pr-6">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-[11px] font-bold',
                        hasBg
                          ? 'bg-white/20 text-white'
                          : category === 'story'
                            ? 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300'
                            : 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                      )}
                    >
                      Unit {p.unit}{cardPrefs.showCefrBadge ? ` • ${p.cefr}` : ''}
                    </span>
                    {customBg?.customLabel && (
                      <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold">
                        {customBg.customLabel}
                      </span>
                    )}
                  </div>
                  {done && (
                    <span className={cn('flex items-center gap-1 text-xs font-bold', hasBg ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400')}>
                      <CheckCircle2 className="w-4 h-4" /> {score}%
                    </span>
                  )}
                </div>
                <h3 className={cn('font-display font-bold text-base transition-colors', hasBg ? 'text-white' : 'text-[#171B1E] dark:text-[#F1EFEA] group-hover:text-[#0F766E] dark:group-hover:text-teal-300')}>
                  {p.title}
                </h3>
                {cardPrefs.showSubtitle && (
                  <p className={cn('text-xs line-clamp-2 leading-relaxed', hasBg ? 'text-white/80' : 'text-[#6B7178] dark:text-slate-400')}>
                    {p.paragraphs[0]}
                  </p>
                )}
              </div>

              <div className={cn('relative z-10 flex items-center justify-between text-xs font-bold pt-2 border-t', hasBg ? 'border-white/15' : 'border-[#EAE6DE] dark:border-[#232836]')}>
                <span className={hasBg ? 'text-white/75' : 'text-slate-400'}>{p.questions.length} câu hỏi</span>
                <span className={cn('flex items-center gap-1', hasBg ? 'text-emerald-300' : 'sona-accent-text')}>
                  Đọc ngay <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
