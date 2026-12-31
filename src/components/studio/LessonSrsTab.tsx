import React, { useState, useMemo } from 'react';
import { Volume2, Plus, Check, Layers, ArrowRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { speakText } from '../../lib/ttsEngine';
import { useLearningStore } from '../../store/useLearningStore';
import { useToast } from '../lucian/LucianToastProvider';
import type { Lesson } from '../../types/learning';

interface LessonSrsTabProps {
  lesson: Lesson;
  onPlayRange: (startSec: number, endSec: number) => void;
  onGoToSrsCenter: () => void;
}

export const LessonSrsTab: React.FC<LessonSrsTabProps> = ({
  lesson,
  onPlayRange,
  onGoToSrsCenter,
}) => {
  const { state, addSrsCard, addSrsCardsBulk, hasSrsCard } = useLearningStore();
  const { showToast } = useToast();
  const [banner, setBanner] = useState<string | null>(null);

  const missedFromThisLesson = useMemo(() => {
    return Object.values(state.weakWordsMap)
      .filter((w) => w.lessonId === lesson.id)
      .sort((a, b) => b.missCount - a.missCount);
  }, [state.weakWordsMap, lesson.id]);

  const playPhrase = (phrase: string, startSec?: number, endSec?: number) => {
    if (
      lesson.audioType === 'mp3' &&
      startSec !== undefined &&
      endSec !== undefined &&
      endSec > startSec
    ) {
      onPlayRange(Math.max(0, startSec), endSec);
    } else {
      speakText(phrase, { rate: 0.85 });
    }
  };

  const handleAddAll = () => {
    const added = addSrsCardsBulk(
      lesson.keyPhrases.map((kp) => ({
        frontText: kp.phrase,
        definitionEn: kp.definitionEn,
        pos: kp.pos,
        exampleSentence: kp.exampleSentence,
        lessonId: lesson.id,
        audioUrl: lesson.audioUrl,
        startSec: kp.startSec,
        endSec: kp.endSec,
        source: 'lesson',
      }))
    );
    const msg =
      added > 0
        ? `Đã thêm ${added} cụm từ mới vào SRS!`
        : 'Tất cả cụm từ đã có sẵn trong SRS.';
    setBanner(msg);
    showToast(msg);
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50/70 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-200/70 dark:border-amber-800/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
            <Layers className="w-4.5 h-4.5" />
          </div>
          <div>
            <h4 className="font-display font-bold text-sm text-amber-900 dark:text-amber-200">
              Ôn tập ngắt quãng (Spaced Repetition SM-2)
            </h4>
            <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5">
              Lưu các cụm từ quan trọng và những từ bạn nghe nhầm ở bài này để hệ thống tự nhắc lại đúng thời điểm não sắp quên.
            </p>
          </div>
        </div>
        <button
          onClick={handleAddAll}
          data-testid="lesson-srs-add-all"
          className="shrink-0 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Thêm tất cả ({lesson.keyPhrases.length})
        </button>
      </div>

      {banner && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
          <span>{banner}</span>
          <button
            onClick={onGoToSrsCenter}
            className="font-bold underline flex items-center gap-1 cursor-pointer"
          >
            Ôn ngay <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Missed Words from Dictation/Shadowing */}
      {missedFromThisLesson.length > 0 && (
        <div className="rounded-2xl bg-rose-50/60 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-800/50 p-4 space-y-3">
          <h5 className="font-display font-bold text-sm text-rose-800 dark:text-rose-200">
            Từ bạn vừa nghe nhầm trong bài này ({missedFromThisLesson.length})
          </h5>
          <div className="flex flex-wrap gap-2">
            {missedFromThisLesson.map((w) => {
              const saved = hasSrsCard(w.word);
              return (
                <button
                  key={w.word}
                  onClick={() =>
                    !saved &&
                    addSrsCard({
                      frontText: w.word,
                      exampleSentence: w.sampleSentence,
                      lessonId: lesson.id,
                      source: 'mistake',
                    })
                  }
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer',
                    saved
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 cursor-default'
                      : 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                  )}
                >
                  {saved ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                  {w.word}
                  <span className="text-[10px] opacity-70">×{w.missCount}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Key Phrases Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {lesson.keyPhrases.map((kp) => {
          const saved = hasSrsCard(kp.phrase);
          return (
            <div
              key={kp.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 hover:border-emerald-300/70 transition-all"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      onClick={() => playPhrase(kp.phrase, kp.startSec, kp.endSec)}
                      className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 hover:bg-emerald-100 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                        {kp.phrase}
                      </div>
                      {kp.pos && (
                        <span className="text-[11px] italic text-slate-400">{kp.pos}</span>
                      )}
                    </div>
                  </div>
                </div>
                {kp.definitionEn && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                    {kp.definitionEn}
                  </p>
                )}
                {kp.exampleSentence && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 italic line-clamp-2">
                    "{kp.exampleSentence}"
                  </p>
                )}
              </div>

              <button
                onClick={() =>
                  !saved &&
                  addSrsCard({
                    frontText: kp.phrase,
                    definitionEn: kp.definitionEn,
                    pos: kp.pos,
                    exampleSentence: kp.exampleSentence,
                    lessonId: lesson.id,
                    audioUrl: lesson.audioUrl,
                    startSec: kp.startSec,
                    endSec: kp.endSec,
                    source: 'lesson',
                  })
                }
                disabled={saved}
                className={cn(
                  'w-full py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  saved
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 cursor-default'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500 hover:text-white text-slate-700 dark:text-slate-200'
                )}
              >
                {saved ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Đã trong bộ ôn SRS
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" /> Lưu vào SRS
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Go to SRS Center CTA */}
      <div className="pt-2 flex justify-end">
        <button
          onClick={onGoToSrsCenter}
          className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold flex items-center gap-2 shadow-sm cursor-pointer"
        >
          Mở Trung tâm Ôn tập SRS <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
