import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Play,
  CheckCircle2,
  Lightbulb,
  Volume2,
  BookOpen,
} from 'lucide-react';
import { IconInput } from '../icons/SonaIcons';
import { cn, cleanClickableWord, formatTime } from '../../lib/utils';
import { getReaderClasses } from '../../lib/cardAppearance';
import { useLearningStore } from '../../store/useLearningStore';
import { useToast } from '../lucian/LucianToastProvider';
import type { Lesson, Sentence } from '../../types/learning';

interface ComprehensibleInputTabProps {
  lesson: Lesson;
  activeSentenceIndex: number;
  onPlaySentence: (index: number) => void;
  onWordClick: (word: string, sentence: Sentence, event: React.MouseEvent) => void;
  onSwitchToRecall: () => void;
}

type VisibilityMode = 'show' | 'blur' | 'hide';

export const ComprehensibleInputTab: React.FC<ComprehensibleInputTabProps> = ({
  lesson,
  activeSentenceIndex,
  onPlaySentence,
  onWordClick,
  onSwitchToRecall,
}) => {
  const { state, getLessonProgress, markInputCompleted } = useLearningStore();
  const { showToast } = useToast();
  const readerClasses = getReaderClasses(state.typographyPrefs);
  const [visibility, setVisibility] = useState<VisibilityMode>('show');
  const [highlightKey, setHighlightKey] = useState(true);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const progress = getLessonProgress(lesson.id);
  const inputDone = Boolean(progress?.inputCompleted);

  const toggleRevealSentence = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderWords = (sent: Sentence) => {
    const tokens = sent.text.split(' ');
    const kpLower = (sent.keyPhrases || []).map((k) => k.toLowerCase());

    return tokens.map((tok, i) => {
      const clean = cleanClickableWord(tok);
      const isHighlighted =
        highlightKey &&
        clean.length >= 3 &&
        kpLower.some((kp) => kp.split(' ').includes(clean.toLowerCase()));

      return (
        <React.Fragment key={i}>
          <span
            onClick={(e) => {
              e.stopPropagation();
              if (clean.length >= 2) {
                onWordClick(clean, sent, e);
              }
            }}
            className={cn(
              'cursor-pointer rounded px-0.5 transition-colors hover:bg-emerald-100 dark:hover:bg-emerald-900/60 hover:text-emerald-800 dark:hover:text-emerald-200',
              isHighlighted &&
                'bg-amber-100/80 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 font-medium'
            )}
          >
            {tok}
          </span>
          {i < tokens.length - 1 ? ' ' : ''}
        </React.Fragment>
      );
    });
  };

  return (
    <div className="space-y-4">
      {/* Guided i+1 Strategy Strip */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50/70 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-200/70 dark:border-emerald-800/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
            <BookOpen className="w-4.5 h-4.5" />
          </div>
          <div>
            <h4 className="font-display font-bold text-sm text-emerald-900 dark:text-emerald-200">
              Quy trình Nghe Hiểu i+1 (Comprehensible Input)
            </h4>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 mt-0.5 leading-relaxed">
              <strong>Lần 1:</strong> Chọn <em>Ẩn / Làm mờ</em> để nghe ý chính không nhìn chữ.{' '}
              <strong>Lần 2:</strong> Bấm <em>Hiện chữ</em>, nhấp vào từ lạ để tra từ điển &amp; lưu SRS.{' '}
              <strong>Lần 3:</strong> Nghe lại tốc độ 0.85x–1.0x cho đến khi hiểu trơn tru.
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            markInputCompleted(lesson.id);
            showToast('Hoàn thành Nghe hiểu i+1 (+15 XP)!');
          }}
          className={cn(
            'shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer',
            inputDone
              ? 'bg-emerald-600 text-white'
              : 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-50'
          )}
        >
          <CheckCircle2 className="w-4 h-4" />
          {inputDone ? 'Đã hiểu bài (+15 XP)' : 'Đánh dấu đã hiểu'}
        </button>
      </div>

      {/* VOA Pronunciation & Learning Strategy Tips (when available) */}
      {(lesson.pronunciationTip || lesson.learningStrategy) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {lesson.pronunciationTip && (
            <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/50 p-3.5">
              <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 mb-1">
                <Volume2 className="w-3.5 h-3.5" />
                {lesson.pronunciationTip.title}
              </div>
              {lesson.pronunciationTip.slow && lesson.pronunciationTip.fast && (
                <div className="flex flex-wrap gap-2 text-xs mb-1.5">
                  <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-indigo-200/70 dark:border-indigo-800">
                    Chậm: <strong>{lesson.pronunciationTip.slow}</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 font-semibold text-indigo-800 dark:text-indigo-200">
                    Nhanh: {lesson.pronunciationTip.fast}
                  </span>
                </div>
              )}
              {lesson.pronunciationTip.note && (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lesson.pronunciationTip.note}
                </p>
              )}
            </div>
          )}
          {lesson.learningStrategy && (
            <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/50 p-3.5">
              <div className="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5 mb-1">
                <Lightbulb className="w-3.5 h-3.5" />
                Chiến lược tự học gợi ý
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {lesson.learningStrategy}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Transcript Scaffolding Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {(
            [
              ['show', 'Hiện đầy đủ', Eye],
              ['blur', 'Làm mờ (di chuột)', IconInput],
              ['hide', 'Ẩn để nghe', EyeOff],
            ] as const
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              onClick={() => {
                setVisibility(mode);
                setRevealedIds({});
              }}
              data-testid={`transcript-mode-${mode}`}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer',
                visibility === mode
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer px-2">
          <input
            type="checkbox"
            checked={highlightKey}
            onChange={(e) => setHighlightKey(e.target.checked)}
            className="rounded accent-emerald-500 w-3.5 h-3.5"
          />
          Tô sáng cụm từ chính
        </label>
      </div>

      {/* Synchronized Interactive Transcript */}
      <div className="space-y-2">
        {lesson.sentences.map((sent, idx) => {
          const isActive = idx === activeSentenceIndex;
          const isRevealed = Boolean(revealedIds[sent.id]);
          const hideCompletely = visibility === 'hide' && !isRevealed;
          const isBlurred = visibility === 'blur' && !isRevealed;

          return (
            <div
              key={sent.id}
              onClick={() => onPlaySentence(idx)}
              className={cn(
                'group rounded-2xl p-3.5 sm:p-4 border transition-all cursor-pointer flex items-start gap-3',
                isActive
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-700 shadow-xs'
                  : cn(readerClasses.containerClass, 'hover:border-emerald-300/70 dark:hover:border-emerald-700/70')
              )}
            >
              {/* Play Index Pill */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlaySentence(idx);
                }}
                className={cn(
                  'w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold transition-all',
                  isActive
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-emerald-100 group-hover:text-emerald-700'
                )}
              >
                {isActive ? <Play className="w-3.5 h-3.5 fill-current ml-0.5" /> : idx + 1}
              </button>

              {/* Sentence Body */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2">
                    {sent.speaker && (
                      <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {sent.speaker}
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-slate-400">
                      {formatTime(sent.startSec)}
                    </span>
                  </div>

                  {visibility !== 'show' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleRevealSentence(sent.id);
                      }}
                      className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {isRevealed ? 'Ẩn lại' : 'Xem câu'}
                    </button>
                  )}
                </div>

                {hideCompletely ? (
                  <div className="h-6 rounded-lg bg-slate-100 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 flex items-center px-3 text-xs text-slate-400 italic">
                    Bấm để nghe câu này • Bấm "Xem câu" nếu chưa nghe ra
                  </div>
                ) : (
                  <p
                    className={cn(
                      'text-slate-800 dark:text-slate-100',
                      readerClasses.textClass,
                      isBlurred && 'transcript-blur'
                    )}
                  >
                    {renderWords(sent)}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Next Step CTA */}
      <div className="pt-2 flex justify-end">
        <button
          onClick={onSwitchToRecall}
          className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-sm shadow-emerald-500/25 transition-all cursor-pointer"
        >
          Chuyển sang Bước 2: Nghe chép chính tả →
        </button>
      </div>
    </div>
  );
};
