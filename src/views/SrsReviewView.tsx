import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Volume2,
  RotateCw,
  Layers,
  Keyboard,
  Plus,
  Trash2,
  CheckCircle2,
  Headphones,
  List,
} from 'lucide-react';
import { IconVerified, IconAudioMp3 } from '../components/icons/SonaIcons';
import { Pagination } from '../components/Pagination';
import { cn, formatTime } from '../lib/utils';
import { formatNextInterval, getCardStage, previewNextInterval, type ReviewQuality } from '../lib/sm2';
import { speakText, stopSpeaking } from '../lib/ttsEngine';
import { checkClozeAnswer } from '../lib/textDiff';
import { useLearningStore } from '../store/useLearningStore';
import { useToast } from '../components/lucian/LucianToastProvider';
import type { SrsCard } from '../types/learning';

type SrsTab = 'review' | 'manage';
type ReviewMode = 'flashcard' | 'typing';

function playSrsFeedbackTone(good: boolean): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(good ? 587 : 310, ctx.currentTime);
    if (good) osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
    window.setTimeout(() => ctx.close().catch(() => {}), 260);
  } catch {
    // ignore Web Audio errors
  }
}

function renderClozePrompt(sentence: string, phrase: string): React.ReactNode {
  const cleanPhrase = phrase.trim();
  if (!cleanPhrase) return `"${sentence}"`;
  const escaped = cleanPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${escaped})`, 'gi');
  const parts = sentence.split(re);
  if (parts.length === 1) return `"${sentence}"`;
  return (
    <>
      &ldquo;
      {parts.map((part, idx) =>
        part.toLowerCase() === cleanPhrase.toLowerCase() ? (
          <span
            key={idx}
            className="inline-block px-3 py-0.5 mx-1 rounded-lg bg-[#E9F2F0] dark:bg-teal-950/70 border border-dashed border-[#0F766E] text-[#0F4C45] dark:text-teal-300 font-mono text-xs font-bold tracking-widest align-middle"
          >
            ______
          </span>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
      &rdquo;
    </>
  );
}

function hasValidMp3Range(card: SrsCard): card is SrsCard & { audioUrl: string; startSec: number; endSec: number } {
  return Boolean(
    card.audioUrl &&
      card.startSec !== undefined &&
      card.endSec !== undefined &&
      Number.isFinite(card.startSec) &&
      Number.isFinite(card.endSec) &&
      card.endSec > card.startSec
  );
}

function isCardFullSentence(card: SrsCard): boolean {
  if (!card.exampleSentence) return true;
  const f = card.frontText.toLowerCase().trim().replace(/[^\w\s']/g, '');
  const e = card.exampleSentence.toLowerCase().trim().replace(/[^\w\s']/g, '');
  if (!e) return true;
  return f.length >= e.length * 0.8;
}

function renderHighlightedSentence(sentence: string, phrase: string): React.ReactNode {
  const cleanPhrase = phrase.trim();
  if (!cleanPhrase) return `"${sentence}"`;
  const escaped = cleanPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${escaped})`, 'gi');
  const parts = sentence.split(re);
  if (parts.length === 1) return `"${sentence}"`;
  return (
    <>
      &ldquo;
      {parts.map((part, idx) =>
        part.toLowerCase() === cleanPhrase.toLowerCase() ? (
          <mark
            key={idx}
            className="bg-amber-200/80 dark:bg-amber-500/35 text-[#171B1E] dark:text-amber-100 px-1 rounded font-semibold not-italic"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
      &rdquo;
    </>
  );
}

export const SrsReviewView: React.FC = () => {
  const { state, dueCards, submitSrsReview, addSrsCard, deleteSrsCard, hasSrsCard } = useLearningStore();
  const { showToast } = useToast();
  const [tab, setTab] = useState<SrsTab>('review');
  const [mode, setMode] = useState<ReviewMode>('flashcard');
  const [flipped, setFlipped] = useState(false);
  const [typingInput, setTypingInput] = useState('');
  const [typingErr, setTypingErr] = useState<string | null>(null);
  const [typingStatus, setTypingStatus] = useState<'idle' | 'correct' | 'close' | 'wrong'>('idle');
  const [reviewedInSession, setReviewedInSession] = useState(0);

  // Card manager state
  const [stageFilter, setStageFilter] = useState<'all' | 'due' | 'learning' | 'mastered'>('all');
  const [managePage, setManagePage] = useState(1);
  const [newPhrase, setNewPhrase] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newExample, setNewExample] = useState('');
  const [customErr, setCustomErr] = useState<string | null>(null);

  const audioClipRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const metaHandlerRef = useRef<(() => void) | null>(null);
  const curCard: SrsCard | undefined = dueCards[0];

  const stopAudioPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const a = audioClipRef.current;
    if (a) {
      if (metaHandlerRef.current) {
        a.removeEventListener('loadedmetadata', metaHandlerRef.current);
        metaHandlerRef.current = null;
      }
      a.pause();
    }
    stopSpeaking();
  }, []);

  const playMp3Slice = useCallback(
    (audioUrl: string, startSec: number, endSec: number, slow = false, fallbackText?: string) => {
      stopAudioPlayback();
      const a = audioClipRef.current ?? new Audio();
      audioClipRef.current = a;
      const resolvedUrl = new URL(audioUrl, window.location.origin).href;
      const srcChanged = a.src !== resolvedUrl;

      const startFromTarget = () => {
        try {
          a.playbackRate = slow ? 0.72 : 0.95;
          a.currentTime = Math.max(0, startSec);
        } catch {
          // ignore seek error before ready
        }
        const playPromise = a.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            if (fallbackText) speakText(fallbackText, { rate: slow ? 0.7 : 0.9 });
          });
        }
        const tick = () => {
          if (a.paused || a.ended || a.currentTime >= endSec) {
            if (!a.paused) a.pause();
            rafRef.current = null;
            return;
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      };

      if (!srcChanged && a.readyState >= 1) {
        startFromTarget();
      } else {
        const onLoaded = () => {
          a.removeEventListener('loadedmetadata', onLoaded);
          metaHandlerRef.current = null;
          startFromTarget();
        };
        metaHandlerRef.current = onLoaded;
        a.addEventListener('loadedmetadata', onLoaded, { once: true });
        if (srcChanged) {
          a.src = audioUrl;
        }
        a.load();
      }
    },
    [stopAudioPlayback]
  );

  // Primary speaker: always matches card.frontText word-for-word
  const playCardPhrase = useCallback(
    (card: SrsCard, slow = false) => {
      if (hasValidMp3Range(card) && isCardFullSentence(card)) {
        playMp3Slice(card.audioUrl, card.startSec, card.endSec, slow, card.frontText);
      } else {
        stopAudioPlayback();
        speakText(card.frontText, { rate: slow ? 0.7 : 0.9 });
      }
    },
    [playMp3Slice, stopAudioPlayback]
  );

  // Secondary context speaker: plays exact Whisper-aligned native MP3 sentence slice
  const playCardContextMp3 = useCallback(
    (card: SrsCard, slow = false) => {
      if (!hasValidMp3Range(card)) return;
      playMp3Slice(
        card.audioUrl,
        card.startSec,
        card.endSec,
        slow,
        card.exampleSentence || card.frontText
      );
    },
    [playMp3Slice]
  );

  useEffect(() => {
    stopAudioPlayback();
    setFlipped(false);
    setTypingInput('');
    setTypingErr(null);
    setTypingStatus('idle');
  }, [curCard?.id, tab, stopAudioPlayback]);

  useEffect(() => () => stopAudioPlayback(), [stopAudioPlayback]);

  useEffect(() => {
    setManagePage(1);
  }, [stageFilter]);

  const srsSessionLimit = state.learningPrefs.srsSessionLimit;
  const srsFrontMode = state.learningPrefs.srsFrontMode;
  const srsSoundFx = state.learningPrefs.srsSoundFx;
  const managePageSize = state.cardPrefs.itemsPerPage;
  const sessionLimitReached = srsSessionLimit > 0 && reviewedInSession >= srsSessionLimit;

  const handleRate = (q: ReviewQuality) => {
    if (!curCard) return;
    if (srsSoundFx) playSrsFeedbackTone(q >= 4);
    submitSrsReview(curCard.id, q);
    setReviewedInSession((c) => c + 1);
    setFlipped(false);
    setTypingInput('');
    setTypingStatus('idle');
  };

  const handleTypingCheck = () => {
    if (!curCard) return;
    if (!typingInput.trim()) {
      setTypingErr('Hãy gõ cụm từ bạn nghe được trước khi kiểm tra!');
      return;
    }
    setTypingErr(null);
    const res = checkClozeAnswer(typingInput, curCard.frontText);
    setTypingStatus(res);
    setFlipped(true);
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const p = newPhrase.trim();
    const m = newMeaning.trim();
    const ex = newExample.trim();
    if (p.length < 2 || !/[a-zA-Z0-9]/.test(p)) {
      setCustomErr('Từ / cụm từ tiếng Anh phải có ít nhất 2 ký tự hợp lệ.');
      return;
    }
    if (p.length > 120) {
      setCustomErr('Cụm từ tối đa 120 ký tự.');
      return;
    }
    if (hasSrsCard(p)) {
      setCustomErr(`"${p}" đã có sẵn trong bộ ôn SRS của bạn!`);
      return;
    }
    if (m.length > 160) {
      setCustomErr('Nghĩa tiếng Việt tối đa 160 ký tự.');
      return;
    }
    if (ex.length > 260) {
      setCustomErr('Câu ví dụ tối đa 260 ký tự.');
      return;
    }
    setCustomErr(null);
    addSrsCard({
      frontText: p,
      meaningVi: m || undefined,
      exampleSentence: ex || undefined,
      source: 'custom',
    });
    setNewPhrase('');
    setNewMeaning('');
    setNewExample('');
    showToast(`Đã thêm "${p}" vào bộ ôn SRS!`);
  };

  const masteredCount = state.srsCards.filter((c) => getCardStage(c) === 'mastered').length;
  const learningCount = state.srsCards.filter((c) => getCardStage(c) === 'learning').length;

  const managedCards = state.srsCards.filter((c) => {
    if (stageFilter === 'due') return c.nextReviewAt <= Date.now();
    if (stageFilter === 'learning') return getCardStage(c) === 'learning';
    if (stageFilter === 'mastered') return getCardStage(c) === 'mastered';
    return true;
  });

  const manageTotalPages = Math.max(1, Math.ceil(managedCards.length / managePageSize));
  const safeManagePage = Math.min(managePage, manageTotalPages);
  const paginatedManagedCards = managedCards.slice(
    (safeManagePage - 1) * managePageSize,
    safeManagePage * managePageSize
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight">
            Trung tâm Ôn tập SRS (SM-2)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Phương pháp <strong>Nghe trước — Nhìn chữ sau</strong> giúp ép não nhận diện âm thanh trực tiếp thay vì đọc mặt chữ.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 self-start">
          <button
            onClick={() => setTab('review')}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all',
              tab === 'review' ? 'bg-emerald-500 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
            )}
          >
            <Headphones className="w-3.5 h-3.5" /> Ôn tập ({dueCards.length})
          </button>
          <button
            onClick={() => setTab('manage')}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all',
              tab === 'manage' ? 'bg-emerald-500 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
            )}
          >
            <List className="w-3.5 h-3.5" /> Quản lý ({state.srsCards.length})
          </button>
        </div>
      </div>

      {/* Mini Stats Row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Cần ôn hôm nay', val: dueCards.length, color: 'text-rose-600 dark:text-rose-400' },
          { label: 'Đang ghi nhớ', val: learningCount, color: 'text-amber-600 dark:text-amber-400' },
          { label: 'Đã thành thạo', val: masteredCount, color: 'text-emerald-600 dark:text-emerald-400' },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 text-center"
          >
            <div className={cn('font-display font-extrabold text-2xl', s.color)}>{s.val}</div>
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* ================= TAB 1: REVIEW SESSION ================= */}
      {tab === 'review' && (
        <div className="space-y-4">
          {/* Review Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setMode('flashcard')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap',
                  mode === 'flashcard'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                )}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" /> Nghe &amp; Nhớ
              </button>
              <button
                onClick={() => setMode('typing')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap',
                  mode === 'typing'
                    ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                )}
              >
                <Keyboard className="w-3.5 h-3.5 shrink-0" /> Nghe &amp; Gõ lại
              </button>
            </div>
            <span className="text-xs font-semibold text-slate-400 px-2 whitespace-nowrap">
              Phiên này: <strong className="text-emerald-500">{reviewedInSession}{srsSessionLimit > 0 ? `/${srsSessionLimit}` : ''}</strong> thẻ
            </span>
          </div>

          {sessionLimitReached ? (
            <div className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-10 text-center space-y-4">
              <div className="w-14 h-14 rounded-full sona-accent-soft sona-accent-text flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="font-display font-extrabold text-xl text-[#171B1E] dark:text-[#F1EFEA]">
                Hoàn thành phiên ôn ({reviewedInSession} thẻ)
              </h3>
              <p className="text-sm text-[#6B7178] dark:text-slate-400 max-w-md mx-auto">
                Bạn đã đạt giới hạn phiên ôn đã đặt trong Hồ sơ cá nhân. Nghỉ ngắn một chút hoặc tiếp tục nếu còn {dueCards.length} thẻ đến hạn.
              </p>
              {dueCards.length > 0 && (
                <button
                  type="button"
                  onClick={() => setReviewedInSession(0)}
                  className="px-5 py-2.5 rounded-xl sona-accent-bg sona-accent-bg-hover text-white text-sm font-bold cursor-pointer"
                >
                  Tiếp tục phiên mới ({dueCards.length} thẻ)
                </button>
              )}
            </div>
          ) : !curCard ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-12 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="font-display font-extrabold text-xl text-slate-900 dark:text-white">
                Bạn đã ôn hết thẻ đến hạn hôm nay
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Quay lại thư viện nghe để thêm các cụm từ mới từ bài học hoặc từ các câu bạn nghe nhầm nhé.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Audio-First Card */}
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-md p-6 sm:p-8 min-h-[290px] flex flex-col items-center justify-between gap-6">
                <div className="w-full flex items-center justify-between text-xs">
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-bold text-slate-500 uppercase tracking-wide">
                    {curCard.source === 'mistake'
                      ? 'Từ hay nghe nhầm'
                      : curCard.source === 'lookup'
                        ? 'Từ bạn tra'
                        : curCard.source === 'custom'
                          ? 'Thẻ tự thêm'
                          : 'Cụm từ bài học'}
                  </span>
                  <span className="text-slate-400 font-mono">
                    Lặp: {curCard.repetitions} • EF {curCard.easeFactor}
                  </span>
                </div>

                {/* Audio Buttons */}
                <div className="flex flex-col items-center gap-3 text-center w-full">
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      onClick={() => playCardPhrase(curCard, false)}
                      data-testid="srs-play-audio"
                      className="h-14 px-5 rounded-full bg-[#0F4C45] hover:bg-[#0D403A] active:scale-95 text-white flex items-center justify-center gap-2 shadow-lg shadow-[#0F4C45]/25 transition-all cursor-pointer font-display font-bold text-sm whitespace-nowrap"
                      title="Nghe đúng cụm từ / câu của thẻ"
                    >
                      <Volume2 className="w-5 h-5 shrink-0" />
                      <span>{isCardFullSentence(curCard) ? 'Nghe câu' : 'Nghe cụm từ'}</span>
                    </button>
                    <button
                      onClick={() => playCardPhrase(curCard, true)}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                    >
                      Nghe chậm 0.7x
                    </button>
                  </div>

                  {hasValidMp3Range(curCard) && !isCardFullSentence(curCard) && (
                    <button
                      type="button"
                      onClick={() => playCardContextMp3(curCard, false)}
                      data-testid="srs-play-context-mp3"
                      className="px-3.5 py-1.5 rounded-full bg-[#E9F2F0] dark:bg-teal-950/60 hover:bg-[#DCEBE8] dark:hover:bg-teal-900/60 border border-[#0F766E]/30 text-[#0F4C45] dark:text-teal-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                    >
                      <IconAudioMp3 size={14} className="shrink-0" />
                      <span>
                        Nghe câu gốc MP3 ({formatTime(curCard.startSec)}–{formatTime(curCard.endSec)})
                      </span>
                    </button>
                  )}

                  {/* Hidden / Revealed Front Text */}
                  {!flipped ? (
                    <div className="space-y-2.5 w-full max-w-md pt-2">
                      {srsFrontMode === 'cloze-sentence' && curCard.exampleSentence && (
                        <div
                          data-testid="srs-cloze-prompt"
                          className="text-sm text-[#171B1E] dark:text-slate-100 bg-[#FAF9F6] dark:bg-[#191E28] border border-[#E4E0D8] dark:border-[#262D3B] px-4 py-3 rounded-2xl leading-relaxed"
                        >
                          {renderClozePrompt(curCard.exampleSentence, curCard.frontText)}
                        </div>
                      )}
                      <p className="text-xs font-semibold text-slate-400">
                        {mode === 'flashcard'
                          ? 'Bấm loa để nghe và thử hình dung cụm từ trong đầu trước khi lật thẻ!'
                          : 'Nghe kỹ và gõ lại chính xác cụm từ bạn nghe được:'}
                      </p>

                      {mode === 'typing' && (
                        <div className="space-y-1.5 pt-1">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={typingInput}
                              onChange={(e) => {
                                setTypingInput(e.target.value);
                                if (typingErr) setTypingErr(null);
                              }}
                              onKeyDown={(e) => e.key === 'Enter' && handleTypingCheck()}
                              placeholder="Gõ cụm từ bạn nghe được..."
                              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border-2 border-slate-200 dark:border-slate-700 focus:border-emerald-500 text-sm font-medium outline-none"
                            />
                            <button
                              onClick={handleTypingCheck}
                              className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold cursor-pointer"
                            >
                              Kiểm tra
                            </button>
                          </div>
                          {typingErr && (
                            <p className="text-xs font-semibold text-rose-500 text-left">{typingErr}</p>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5 pt-2 max-w-lg animate-in fade-in duration-150">
                      {typingStatus !== 'idle' && (
                        <div
                          className={cn(
                            'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold',
                            typingStatus === 'correct'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                              : typingStatus === 'close'
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                          )}
                        >
                          <IconVerified size={13} />
                          {typingStatus === 'correct'
                            ? 'Chính xác hoàn toàn!'
                            : typingStatus === 'close'
                              ? 'Gần đúng — lưu ý chính tả!'
                              : `Bạn gõ: "${typingInput}"`}
                        </div>
                      )}
                      <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white">
                        {curCard.frontText}
                      </h2>
                      {(curCard.ipa || curCard.pos) && (
                        <div className="text-xs text-slate-500 font-mono">
                          {curCard.ipa} {curCard.pos && <span className="italic font-sans ml-1">({curCard.pos})</span>}
                        </div>
                      )}
                      {curCard.meaningVi && (
                        <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                          {curCard.meaningVi}
                        </div>
                      )}
                      {curCard.definitionEn && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {curCard.definitionEn}
                        </p>
                      )}
                      {curCard.exampleSentence && (
                        <p className="text-xs italic text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 rounded-xl leading-relaxed">
                          {renderHighlightedSentence(curCard.exampleSentence, curCard.frontText)}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Flip / SM-2 Rating Controls */}
                {!flipped ? (
                  <button
                    onClick={() => setFlipped(true)}
                    data-testid="srs-reveal-btn"
                    className="w-full max-w-sm py-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-display font-bold text-sm flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer transition-all"
                  >
                    <RotateCw className="w-4 h-4" /> Hiện đáp án &amp; Đánh giá
                  </button>
                ) : (
                  <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        { q: 0 as ReviewQuality, label: 'Quên', cls: 'bg-rose-50 hover:bg-rose-500 text-rose-700 hover:text-white border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800' },
                        { q: 2 as ReviewQuality, label: 'Khó', cls: 'bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' },
                        { q: 4 as ReviewQuality, label: 'Nhớ tốt', cls: 'bg-emerald-50 hover:bg-emerald-500 text-emerald-700 hover:text-white border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' },
                        { q: 5 as ReviewQuality, label: 'Quá dễ', cls: 'bg-sky-50 hover:bg-sky-500 text-sky-700 hover:text-white border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800' },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.q}
                        onClick={() => handleRate(btn.q)}
                        data-testid={`srs-rate-${btn.q}`}
                        className={cn(
                          'py-3 px-2 rounded-2xl border font-bold transition-all cursor-pointer flex flex-col items-center gap-0.5',
                          btn.cls
                        )}
                      >
                        <span className="text-sm">{btn.label}</span>
                        <span className="text-[10px] opacity-80">
                          {previewNextInterval(curCard, btn.q)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: CARD MANAGER ================= */}
      {tab === 'manage' && (
        <div className="space-y-5">
          {/* Add Custom Card Form */}
          <form
            noValidate
            onSubmit={handleAddCustom}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3"
          >
            <h3 className="font-display font-bold text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-emerald-500" /> Thêm thẻ nghe mới thủ công
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                maxLength={120}
                value={newPhrase}
                onChange={(e) => {
                  setNewPhrase(e.target.value);
                  if (customErr) setCustomErr(null);
                }}
                placeholder="Từ / cụm từ tiếng Anh * (VD: catch up on)"
                className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                maxLength={160}
                value={newMeaning}
                onChange={(e) => {
                  setNewMeaning(e.target.value);
                  if (customErr) setCustomErr(null);
                }}
                placeholder="Nghĩa tiếng Việt (tuỳ chọn)"
                className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                maxLength={260}
                value={newExample}
                onChange={(e) => {
                  setNewExample(e.target.value);
                  if (customErr) setCustomErr(null);
                }}
                placeholder="Câu ví dụ ngữ cảnh (tuỳ chọn)"
                className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold cursor-pointer shrink-0"
              >
                Thêm thẻ
              </button>
            </div>
            {customErr && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{customErr}</p>
            )}
          </form>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `Tất cả (${state.srsCards.length})`],
                ['due', `Đến hạn (${dueCards.length})`],
                ['learning', `Đang học (${learningCount})`],
                ['mastered', `Thành thạo (${masteredCount})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setStageFilter(id)}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all',
                  stageFilter === id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Cards List (12 / page) */}
          <div className="space-y-2">
            {paginatedManagedCards.map((c) => (
              <div
                key={c.id}
                data-testid={`srs-managed-card-${c.id}`}
                className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => playCardPhrase(c, false)}
                    title="Nghe cụm từ"
                    className="w-9 h-9 rounded-xl bg-[#E9F2F0] dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-400 flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#DCEBE8]"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-[#171B1E] dark:text-[#F1EFEA] truncate">
                      {c.frontText}
                    </div>
                    <div className="text-xs text-[#6B7178] dark:text-slate-400 truncate">
                      {c.meaningVi || c.definitionEn || c.exampleSentence || '—'}
                    </div>
                    {hasValidMp3Range(c) && (
                      <button
                        type="button"
                        onClick={() => playCardContextMp3(c, false)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        <IconAudioMp3 size={12} />
                        Câu gốc {formatTime(c.startSec)}–{formatTime(c.endSec)}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    Chu kỳ: {formatNextInterval(c.intervalDays)}
                  </span>
                  <button
                    onClick={() => deleteSrsCard(c.id)}
                    title="Xóa thẻ"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <Pagination
            currentPage={safeManagePage}
            totalItems={managedCards.length}
            pageSize={managePageSize}
            itemLabel="thẻ SRS"
            onPageChange={setManagePage}
          />
        </div>
      )}
    </div>
  );
};
