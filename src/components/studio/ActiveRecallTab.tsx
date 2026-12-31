import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Play,
  Turtle,
  Lightbulb,
  Eye,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Plus,
  Keyboard,
  FileEdit,
} from 'lucide-react';
import { IconVerified } from '../icons/SonaIcons';
import { cn } from '../../lib/utils';
import {
  buildWordMask,
  checkClozeAnswer,
  compareWords,
  getNextHintWord,
} from '../../lib/textDiff';
import { useLearningStore } from '../../store/useLearningStore';
import type { Lesson } from '../../types/learning';

interface ActiveRecallTabProps {
  lesson: Lesson;
  activeSentenceIndex: number;
  onPlaySentence: (index: number, overrideRate?: number) => void;
  onPlayRange: (startSec: number, endSec: number, overrideRate?: number) => void;
  onActiveSentenceChange: (index: number) => void;
  onSwitchToShadowing: () => void;
}

type RecallMode = 'cloze' | 'dictation';

export const ActiveRecallTab: React.FC<ActiveRecallTabProps> = ({
  lesson,
  activeSentenceIndex,
  onPlaySentence,
  onPlayRange,
  onActiveSentenceChange,
  onSwitchToShadowing,
}) => {
  const {
    state,
    getLessonProgress,
    saveClozeProgress,
    markDictationSentence,
    recordWeakWords,
    addSrsCardsBulk,
    updateDictationPrefs,
  } = useLearningStore();

  const progress = getLessonProgress(lesson.id);
  const [mode, setMode] = useState<RecallMode>(lesson.hasCloze ? 'cloze' : 'dictation');

  // Reset mode when lesson changes
  useEffect(() => {
    setMode(lesson.hasCloze ? 'cloze' : 'dictation');
  }, [lesson.id, lesson.hasCloze]);

  // =================== CLOZE STATE ===================
  const [clozeInputs, setClozeInputs] = useState<Record<number, string>>(
    () => progress?.clozeAnswers ?? {}
  );
  const [clozeChecked, setClozeChecked] = useState<Record<number, 'correct' | 'close' | 'wrong'>>({});
  const [clozeRevealed, setClozeRevealed] = useState<Record<number, boolean>>({});
  const [addedMissedMsg, setAddedMissedMsg] = useState<string | null>(null);
  const [clozeErr, setClozeErr] = useState<string | null>(null);

  useEffect(() => {
    setClozeInputs(getLessonProgress(lesson.id)?.clozeAnswers ?? {});
    setClozeChecked({});
    setClozeRevealed({});
    setAddedMissedMsg(null);
  }, [lesson.id, getLessonProgress]);

  const allBlanks = useMemo(() => {
    const list: { blankId: number; answer: string; startSec?: number; endSec?: number }[] = [];
    (lesson.clozeLines || []).forEach((line) => {
      line.parts.forEach((pt) => {
        if (pt.type === 'blank' && pt.blankId !== undefined && pt.answer) {
          list.push({
            blankId: pt.blankId,
            answer: pt.answer,
            startSec: pt.startSec,
            endSec: pt.endSec,
          });
        }
      });
    });
    return list;
  }, [lesson.clozeLines]);

  const handleCheckClozeSingle = (blankId: number, answer: string) => {
    const val = clozeInputs[blankId] || '';
    const status = checkClozeAnswer(val, answer);
    setClozeChecked((prev) => ({ ...prev, [blankId]: status }));
    if (status === 'wrong') {
      recordWeakWords(answer.split(' '), answer, lesson.id);
    }
  };

  const handleCheckClozeAll = () => {
    const filledCount = allBlanks.filter((b) => (clozeInputs[b.blankId] || '').trim().length > 0).length;
    if (filledCount === 0) {
      setClozeErr('Hãy nghe và điền ít nhất 1 chỗ trống trước khi kiểm tra nhé!');
      return;
    }
    setClozeErr(null);
    const nextStatus: Record<number, 'correct' | 'close' | 'wrong'> = {};
    let correctScore = 0;
    const wrongWords: string[] = [];

    for (const b of allBlanks) {
      const val = clozeInputs[b.blankId] || '';
      const st = checkClozeAnswer(val, b.answer);
      nextStatus[b.blankId] = st;
      if (st === 'correct') correctScore += 1;
      else if (st === 'close') correctScore += 0.75;
      else wrongWords.push(...b.answer.split(' '));
    }
    setClozeChecked(nextStatus);
    const pct = Math.round((correctScore / Math.max(1, allBlanks.length)) * 100);
    saveClozeProgress(lesson.id, pct, clozeInputs);
    if (wrongWords.length > 0) {
      recordWeakWords(wrongWords, lesson.title, lesson.id);
    }
  };

  const handleAddMissedClozeToSrs = () => {
    const missed = allBlanks.filter(
      (b) => clozeChecked[b.blankId] === 'wrong' || clozeChecked[b.blankId] === 'close'
    );
    const source = missed.length > 0 ? missed : allBlanks;
    const added = addSrsCardsBulk(
      source.map((b) => ({
        frontText: b.answer,
        exampleSentence: lesson.sentences.find((s) =>
          s.text.toLowerCase().includes(b.answer.toLowerCase())
        )?.text,
        lessonId: lesson.id,
        audioUrl: lesson.audioUrl,
        startSec: b.startSec,
        endSec: b.endSec,
        source: missed.length > 0 ? 'mistake' : 'lesson',
      }))
    );
    setAddedMissedMsg(
      added > 0
        ? `Đã thêm ${added} cụm từ vào bộ ôn tập SRS!`
        : 'Tất cả cụm từ này đã có sẵn trong SRS của bạn.'
    );
  };

  const handleHintBlank = (blankId: number, answer: string) => {
    const current = (clozeInputs[blankId] || '').trim();
    const firstWord = answer.split(' ')[0] || answer;
    if (!current) {
      setClozeInputs((prev) => ({ ...prev, [blankId]: firstWord.slice(0, 2) }));
    } else {
      const next = answer.slice(0, Math.min(answer.length, current.length + 2));
      setClozeInputs((prev) => ({ ...prev, [blankId]: next }));
    }
  };

  // =================== PARROTO SENTENCE DICTATION STATE ===================
  const [dictInput, setDictInput] = useState('');
  const [dictErr, setDictErr] = useState<string | null>(null);
  const [dictSubmitted, setDictSubmitted] = useState(false);
  const [dictRevealed, setDictRevealed] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const curSentence = lesson.sentences[activeSentenceIndex] || lesson.sentences[0];
  const completedIds = progress?.dictationCompletedSentenceIds || [];

  useEffect(() => {
    setDictInput('');
    setDictSubmitted(false);
    setDictRevealed(false);
  }, [activeSentenceIndex, lesson.id]);

  const liveDiff = useMemo(() => {
    if (!curSentence) return null;
    return compareWords(dictInput, curSentence.text, !dictSubmitted);
  }, [dictInput, curSentence, dictSubmitted]);

  const handleDictSubmit = () => {
    if (!curSentence) return;
    if (!dictInput.trim()) {
      setDictErr('Hãy gõ câu bạn nghe được trước khi kiểm tra!');
      inputRef.current?.focus();
      return;
    }
    setDictErr(null);
    setDictSubmitted(true);
    const res = compareWords(dictInput, curSentence.text, false);
    if (res.accuracy >= 70) {
      markDictationSentence(lesson.id, curSentence.id, res.accuracy, lesson.sentences.length);
    }
    if (res.missedWords.length > 0) {
      recordWeakWords(res.missedWords, curSentence.text, lesson.id);
    }
  };

  const handleSmartHint = () => {
    if (!curSentence) return;
    const hintWord = getNextHintWord(dictInput, curSentence.text);
    if (!hintWord) return;
    const trimmed = dictInput.trim();
    const nextVal = trimmed ? `${trimmed} ${hintWord} ` : `${hintWord} `;
    setDictInput(nextVal);
    inputRef.current?.focus();
  };

  const handleNextSentence = () => {
    if (activeSentenceIndex + 1 < lesson.sentences.length) {
      const nextIdx = activeSentenceIndex + 1;
      onActiveSentenceChange(nextIdx);
      if (state.dictationPrefs.autoPlayNext) {
        setTimeout(() => onPlaySentence(nextIdx), 150);
      }
      inputRef.current?.focus();
    }
  };

  const handleDictKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      onPlaySentence(activeSentenceIndex);
    } else if (e.altKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onPlaySentence(activeSentenceIndex, 0.75);
    } else if (e.altKey && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      handleSmartHint();
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (dictSubmitted && liveDiff && liveDiff.accuracy >= 70) {
        handleNextSentence();
      } else {
        handleDictSubmit();
      }
    }
  };

  const clozeCorrectCount = Object.values(clozeChecked).filter((s) => s === 'correct').length;

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {lesson.hasCloze && (
            <button
              onClick={() => setMode('cloze')}
              data-testid="recall-mode-cloze"
              className={cn(
                'px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer',
                mode === 'cloze'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              )}
            >
              <FileEdit className="w-3.5 h-3.5" />
              Điền chỗ trống (Dễ)
            </button>
          )}
          <button
            onClick={() => setMode('dictation')}
            data-testid="recall-mode-dictation"
            className={cn(
              'px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer',
              mode === 'dictation'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            )}
          >
            <Keyboard className="w-3.5 h-3.5" />
            Nghe chép từng câu
          </button>
        </div>

        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-2">
          {mode === 'cloze' ? (
            <span>
              Đúng:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {clozeCorrectCount}/{allBlanks.length}
              </strong>
            </span>
          ) : (
            <span>
              Hoàn thành:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {completedIds.length}/{lesson.sentences.length} câu
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* ================== MODE 1: GUIDED CLOZE ================== */}
      {mode === 'cloze' && lesson.hasCloze && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Nghe &amp; Điền cụm từ còn thiếu
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Phù hợp để bắt đầu nếu bạn nghe còn yếu. Bấm Enter trong ô để kiểm tra ngay hoặc bấm nút ▶ cạnh ô để nghe lại đoạn đó.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCheckClozeAll}
                data-testid="cloze-check-all"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm shadow-emerald-500/20 cursor-pointer transition-all"
              >
                Kiểm tra tất cả
              </button>
              <button
                onClick={() => {
                  const rev: Record<number, boolean> = {};
                  allBlanks.forEach((b) => (rev[b.blankId] = true));
                  setClozeRevealed(rev);
                }}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Hiện đáp án
              </button>
              <button
                onClick={() => {
                  setClozeInputs({});
                  setClozeChecked({});
                  setClozeRevealed({});
                  setAddedMissedMsg(null);
                }}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Làm lại từ đầu"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-4 leading-[2.4] text-[15px] text-slate-800 dark:text-slate-100">
            {clozeErr && (
              <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2 rounded-xl leading-normal">
                {clozeErr}
              </div>
            )}
            {(lesson.clozeLines || []).map((line) => (
              <p key={line.id} className="leading-[2.5]">
                {line.speaker && (
                  <span className="inline-block mr-2 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 align-middle leading-normal">
                    {line.speaker}
                  </span>
                )}
                {line.parts.map((pt, i) => {
                  if (pt.type === 'text') {
                    return <React.Fragment key={i}>{pt.value}</React.Fragment>;
                  }
                  const bid = pt.blankId!;
                  const ans = pt.answer || '';
                  const st = clozeChecked[bid];
                  const val = clozeInputs[bid] || '';
                  const isRev = Boolean(clozeRevealed[bid]);
                  const widthCh = Math.max(12, Math.min(28, ans.length + 3));

                  return (
                    <span key={i} className="inline-flex items-center gap-1 mx-1 align-baseline">
                      <span className="text-[11px] font-bold text-slate-400">({bid})</span>
                      <input
                        type="text"
                        data-testid={`cloze-input-${bid}`}
                        value={isRev ? ans : val}
                        onChange={(e) => {
                          setClozeRevealed((p) => ({ ...p, [bid]: false }));
                          setClozeInputs((p) => ({ ...p, [bid]: e.target.value }));
                          if (clozeChecked[bid]) {
                            setClozeChecked((p) => {
                              const cp = { ...p };
                              delete cp[bid];
                              return cp;
                            });
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCheckClozeSingle(bid, ans);
                          }
                        }}
                        style={{ width: `${widthCh}ch` }}
                        placeholder={pt.hint || '...'}
                        className={cn(
                          'px-2.5 py-0.5 rounded-lg border-2 text-sm font-medium outline-none transition-all leading-normal',
                          isRev
                            ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-400 text-sky-800 dark:text-sky-200'
                            : st === 'correct'
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                              : st === 'close'
                                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-800 dark:text-amber-200'
                                : st === 'wrong'
                                  ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-700 dark:text-rose-200'
                                  : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-600 focus:border-emerald-500'
                        )}
                      />
                      {pt.startSec !== undefined && pt.endSec !== undefined && (
                        <button
                          type="button"
                          onClick={() => onPlayRange(Math.max(0, pt.startSec! - 0.3), pt.endSec! + 0.3)}
                          title="Nghe lại đoạn có ô trống này"
                          className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-slate-500 hover:text-emerald-600 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current ml-0.5" />
                        </button>
                      )}
                      {st !== 'correct' && !isRev && (
                        <button
                          type="button"
                          onClick={() => handleHintBlank(bid, ans)}
                          title="Gợi ý chữ cái đầu"
                          className="w-6 h-6 rounded-full hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-500 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Lightbulb className="w-3 h-3" />
                        </button>
                      )}
                      {st === 'wrong' && !isRev && (
                        <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded leading-normal">
                          {ans}
                        </span>
                      )}
                    </span>
                  );
                })}
              </p>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={handleAddMissedClozeToSrs}
                className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm cụm từ cần ôn vào SRS
              </button>
              {addedMissedMsg && (
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {addedMissedMsg}
                </span>
              )}
            </div>

            <button
              onClick={() => setMode('dictation')}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              Thử thách chép từng câu <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ================== MODE 2: PARROTO SENTENCE DICTATION ================== */}
      {mode === 'dictation' && curSentence && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          {/* Sentence Stepper Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onActiveSentenceChange(Math.max(0, activeSentenceIndex - 1))}
                disabled={activeSentenceIndex === 0}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="text-sm font-display font-bold">
                Câu {activeSentenceIndex + 1}{' '}
                <span className="text-slate-400 font-medium">/ {lesson.sentences.length}</span>
              </div>
              <button
                onClick={handleNextSentence}
                disabled={activeSentenceIndex >= lesson.sentences.length - 1}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              {completedIds.includes(curSentence.id) && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Đã chép đúng
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={state.dictationPrefs.showWordMask}
                  onChange={(e) => updateDictationPrefs({ showWordMask: e.target.checked })}
                  className="accent-emerald-500 rounded"
                />
                Hiện khung độ dài từ
              </label>
              <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={state.dictationPrefs.autoPlayNext}
                  onChange={(e) => updateDictationPrefs({ autoPlayNext: e.target.checked })}
                  className="accent-emerald-500 rounded"
                />
                Tự phát câu tiếp
              </label>
            </div>
          </div>

          {/* Mini Sentence Dots Progress */}
          <div className="flex flex-wrap gap-1.5">
            {lesson.sentences.map((s, idx) => {
              const done = completedIds.includes(s.id);
              const active = idx === activeSentenceIndex;
              return (
                <button
                  key={s.id}
                  onClick={() => onActiveSentenceChange(idx)}
                  title={`Câu ${idx + 1}`}
                  className={cn(
                    'h-2 rounded-full transition-all cursor-pointer',
                    active ? 'w-7 bg-emerald-500' : done ? 'w-3 bg-emerald-300 dark:bg-emerald-700' : 'w-3 bg-slate-200 dark:bg-slate-700'
                  )}
                />
              );
            })}
          </div>

          {/* Playback Focus Actions */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 py-2">
            <button
              onClick={() => onPlaySentence(activeSentenceIndex)}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold flex items-center gap-2 shadow-sm shadow-emerald-500/25 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Nghe câu (Tab)
            </button>
            <button
              onClick={() => onPlaySentence(activeSentenceIndex, 0.72)}
              className="px-4 py-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <Turtle className="w-4 h-4" />
              Nghe chậm 0.7x (Alt+S)
            </button>
            <button
              onClick={handleSmartHint}
              className="px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4" />
              Gợi ý 1 từ (Alt+H)
            </button>
          </div>

          {/* Word-Length Mask / Live Feedback Area */}
          {state.dictationPrefs.showWordMask && !dictSubmitted && !dictRevealed && (
            <div className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 font-mono text-sm text-slate-400 dark:text-slate-500 tracking-wider text-center leading-relaxed select-none">
              {buildWordMask(curSentence.text)}
            </div>
          )}

          {/* Typing Input */}
          <div>
            {curSentence.speaker && (
              <div className="mb-1.5 text-xs font-bold text-slate-500 uppercase tracking-wide">
                Người nói: {curSentence.speaker}
              </div>
            )}
            <textarea
              ref={inputRef}
              rows={2}
              value={dictInput}
              onChange={(e) => {
                setDictInput(e.target.value);
                if (dictErr) setDictErr(null);
                if (dictSubmitted) setDictSubmitted(false);
              }}
              onKeyDown={handleDictKeyDown}
              data-testid="dictation-textarea"
              placeholder="Gõ lại chính xác những gì bạn vừa nghe được... (Nhấn Tab để nghe lại, Enter để kiểm tra)"
              className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 focus:border-emerald-500 bg-slate-50 dark:bg-slate-950/60 px-4 py-3.5 text-base font-medium text-slate-900 dark:text-white outline-none transition-all resize-none"
            />
            {dictErr && (
              <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">{dictErr}</p>
            )}
          </div>

          {/* Live Word-by-Word Feedback Pills */}
          {liveDiff && (dictInput.trim().length > 0 || dictSubmitted || dictRevealed) && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <IconVerified size={15} className="text-[#0F766E] dark:text-teal-400" />
                  Đánh giá từng từ
                </span>
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full',
                    liveDiff.accuracy >= 85
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                      : liveDiff.accuracy >= 50
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                  )}
                >
                  Độ chính xác: {liveDiff.accuracy}%
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 text-sm leading-relaxed">
                {liveDiff.words.map((w, idx) => {
                  if (w.status === 'correct') {
                    return (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 font-semibold"
                      >
                        {w.target}
                      </span>
                    );
                  }
                  if (w.status === 'close') {
                    return (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 font-semibold"
                        title={`Gần đúng! Bạn gõ: ${w.typed}`}
                      >
                        {dictSubmitted || dictRevealed ? w.target : w.typed}
                      </span>
                    );
                  }
                  if (w.status === 'wrong') {
                    return (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-200 line-through font-medium"
                      >
                        {w.typed}
                      </span>
                    );
                  }
                  if (w.status === 'missing' && (dictSubmitted || dictRevealed)) {
                    return (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border border-dashed border-rose-300 dark:border-rose-700 font-medium"
                      >
                        {dictRevealed ? w.target : '___'}
                      </span>
                    );
                  }
                  return (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-700/70 text-transparent select-none"
                    >
                      {w.target}
                    </span>
                  );
                })}
              </div>

              {(dictSubmitted || dictRevealed) && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300">
                  <strong className="text-slate-800 dark:text-slate-100">Đáp án chuẩn:</strong>{' '}
                  {curSentence.text}
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
            <div className="flex items-center gap-2">
              <button
                onClick={handleDictSubmit}
                data-testid="dictation-check-btn"
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-sm cursor-pointer"
              >
                Kiểm tra (Enter)
              </button>
              <button
                onClick={() => setDictRevealed(true)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> Hiện câu
              </button>
            </div>

            {activeSentenceIndex < lesson.sentences.length - 1 ? (
              <button
                onClick={handleNextSentence}
                className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                Câu tiếp <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={onSwitchToShadowing}
                className="px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                Sang Bước 3: Shadowing <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
