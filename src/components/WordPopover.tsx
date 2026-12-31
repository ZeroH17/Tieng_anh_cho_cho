import React, { useEffect, useState } from 'react';
import { Volume2, Plus, Check, X, Loader2, Languages } from 'lucide-react';
import {
  lookupWord,
  translateSentenceVi,
  type DictionaryResult,
} from '../lib/dictionary';
import { speakText } from '../lib/ttsEngine';
import { useLearningStore } from '../store/useLearningStore';
import { useToast } from './lucian/LucianToastProvider';

interface WordPopoverProps {
  word: string;
  contextSentence?: string;
  lessonId?: string;
  audioUrl?: string;
  startSec?: number;
  endSec?: number;
  position: { x: number; y: number };
  onClose: () => void;
}

export const WordPopover: React.FC<WordPopoverProps> = ({
  word,
  contextSentence,
  lessonId,
  audioUrl,
  startSec,
  endSec,
  position,
  onClose,
}) => {
  const { addSrsCard, hasSrsCard } = useLearningStore();
  const { showToast } = useToast();
  const [result, setResult] = useState<DictionaryResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [savedNow, setSavedNow] = useState(false);

  const [sentenceVi, setSentenceVi] = useState<string | null>(null);
  const [translatingSent, setTranslatingSent] = useState(false);

  const alreadySaved = savedNow || hasSrsCard(word);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSavedNow(false);
    setSentenceVi(null);
    setTranslatingSent(false);
    lookupWord(word).then((res) => {
      if (active) {
        setResult(res);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [word]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handlePlay = () => {
    if (result?.audioUrl) {
      const a = new Audio(result.audioUrl);
      a.play().catch(() => speakText(word, { rate: 0.85 }));
    } else {
      speakText(word, { rate: 0.85 });
    }
  };

  const handleTranslateSentence = async () => {
    if (!contextSentence || translatingSent || sentenceVi) return;
    setTranslatingSent(true);
    const tr = await translateSentenceVi(contextSentence);
    setSentenceVi(tr || 'Chưa dịch được câu này khi mất kết nối.');
    setTranslatingSent(false);
  };

  const handleSave = () => {
    if (alreadySaved) return;
    addSrsCard({
      frontText: word,
      meaningVi: result?.meaningVi,
      definitionEn: result?.meanings[0]?.definition,
      pos: result?.meanings[0]?.partOfSpeech,
      ipa: result?.ipa,
      exampleSentence: contextSentence || result?.meanings[0]?.example,
      lessonId,
      audioUrl,
      startSec,
      endSec,
      source: 'lookup',
    });
    setSavedNow(true);
    showToast(`Đã lưu "${word}" vào bộ ôn SRS!`);
  };

  // Clamp position safely inside desktop & mobile viewports so header + Save button are always visible
  const maxPopH = Math.min(440, window.innerHeight - 24);
  const left = Math.min(Math.max(12, position.x - 160), Math.max(12, window.innerWidth - 332));
  const preferTop = position.y + 10;
  const top =
    preferTop + maxPopH <= window.innerHeight - 12
      ? Math.max(12, preferTop)
      : Math.max(12, window.innerHeight - maxPopH - 12);

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        data-testid="word-popover"
        style={{ left, top, maxHeight: maxPopH }}
        className="fixed z-50 w-80 max-w-[calc(100vw-24px)] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-4 animate-in fade-in zoom-in-95 duration-150 gap-3"
      >
        {/* Header: Word, Play, IPA */}
        <div className="flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="font-display font-bold text-lg text-slate-900 dark:text-white leading-tight truncate">
                {word}
              </h4>
              <button
                onClick={handlePlay}
                title="Nghe phát âm"
                className="p-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 cursor-pointer shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
            </div>
            {result?.ipa && (
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                {result.ipa}
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Đóng từ điển"
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
        {loading ? (
          <div className="py-5 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            Đang tra nghĩa Anh–Việt...
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Prominent Vietnamese Meaning */}
            {result?.meaningVi && (
              <div
                data-testid="word-meaning-vi"
                className="rounded-xl bg-[#E9F2F0] dark:bg-teal-950/60 border border-[#0F766E]/25 px-3 py-2.5 space-y-1.5"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-teal-300">
                  Nghĩa tiếng Việt
                </div>
                <div className="font-display font-bold text-[15px] text-[#0F4C45] dark:text-teal-100 leading-snug">
                  {result.meaningVi}
                </div>
                {result.viByPos && result.viByPos.length > 0 && (
                  <div className="flex flex-col gap-1 pt-1 border-t border-[#0F766E]/15">
                    {result.viByPos.slice(0, 2).map((grp) => (
                      <div key={grp.pos} className="text-[11px] text-[#274642] dark:text-teal-200/90 leading-snug">
                        <span className="font-semibold">{grp.posVi}:</span>{' '}
                        {grp.terms.join(', ')}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Translate Full Context Sentence */}
            {contextSentence && (
              <div className="space-y-1.5">
                {!sentenceVi ? (
                  <button
                    type="button"
                    data-testid="word-translate-sentence"
                    onClick={handleTranslateSentence}
                    disabled={translatingSent}
                    className="w-full py-1.5 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {translatingSent ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Languages className="w-3.5 h-3.5" />
                    )}
                    {translatingSent ? 'Đang dịch câu...' : 'Dịch cả câu này sang tiếng Việt'}
                  </button>
                ) : (
                  <div
                    data-testid="word-sentence-vi"
                    className="rounded-xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-800/50 px-3 py-2 text-xs text-amber-950 dark:text-amber-100 leading-relaxed"
                  >
                    <span className="block text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300 mb-0.5">
                      Nghĩa cả câu
                    </span>
                    {sentenceVi}
                  </div>
                )}
              </div>
            )}

            {/* Secondary English Definitions */}
            {result?.meanings && result.meanings.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Giải thích tiếng Anh
                </div>
                {result.meanings.map((m, i) => (
                  <div key={i} className="text-xs leading-relaxed">
                    <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold italic mr-1.5 text-[11px]">
                      {m.partOfSpeechVi ? `${m.partOfSpeechVi} (${m.partOfSpeech})` : m.partOfSpeech}
                    </span>
                    <span className="text-slate-700 dark:text-slate-200">{m.definition}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        </div>

        <button
          onClick={handleSave}
          disabled={alreadySaved}
          data-testid="word-save-srs-btn"
          className={`shrink-0 w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            alreadySaved
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 cursor-default'
              : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm shadow-emerald-500/25'
          }`}
        >
          {alreadySaved ? (
            <>
              <Check className="w-3.5 h-3.5" /> Đã lưu vào SRS
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" /> Lưu vào SRS để ôn tập
            </>
          )}
        </button>
      </div>
    </>
  );
};
