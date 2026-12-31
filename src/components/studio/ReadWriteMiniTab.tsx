import React, { useMemo, useState } from 'react';
import { BookOpenText, PenLine, Check, Volume2, Save, AlertCircle, ArrowRight } from 'lucide-react';
import { IconVerified } from '../icons/SonaIcons';
import { cn } from '../../lib/utils';
import { analyzeWriting } from '../../lib/writingAnalyzer';
import { speakText } from '../../lib/ttsEngine';
import { A1_RW_BY_LESSON_ID } from '../../data/readWrite';
import { useLearningStore } from '../../store/useLearningStore';
import type { Lesson } from '../../types/learning';

interface ReadWriteMiniTabProps {
  lesson: Lesson;
  onGoToReading?: (passageId?: string) => void;
  onGoToWriting?: (promptId?: string) => void;
}

export const ReadWriteMiniTab: React.FC<ReadWriteMiniTabProps> = ({
  lesson,
  onGoToReading,
  onGoToWriting,
}) => {
  const { state, saveWritingEntry } = useLearningStore();
  const promptId = lesson.track === 'a1'
    ? `write-a1-${String(lesson.order).padStart(2, '0')}`
    : `write-topic-${lesson.id}`;
  const a1Unit = A1_RW_BY_LESSON_ID[lesson.id];

  const [draft, setDraft] = useState(state.writingEntries[promptId]?.content || '');
  const [savedMsg, setSavedMsg] = useState(false);
  const [writeErr, setWriteErr] = useState<string | null>(null);

  const targetPhrases = useMemo(
    () => lesson.keyPhrases.slice(0, 6).map((k) => k.phrase),
    [lesson.keyPhrases]
  );

  const analysis = useMemo(
    () => analyzeWriting(draft, targetPhrases, 25),
    [draft, targetPhrases]
  );

  const handleSave = () => {
    const trimmed = draft.trim();
    if (analysis.wordCount < 5) {
      setWriteErr('Hãy viết ít nhất 5 từ trước khi lưu!');
      return;
    }
    if (trimmed.length > 3000) {
      setWriteErr('Bài viết tối đa 3.000 ký tự.');
      return;
    }
    setWriteErr(null);
    saveWritingEntry({
      id: promptId,
      promptId,
      title: `Tóm tắt & Phản hồi: ${lesson.title}`,
      content: trimmed,
      wordCount: analysis.wordCount,
      usedPhrases: analysis.usedPhrases,
      updatedAt: Date.now(),
      lessonId: lesson.id,
    });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  };

  return (
    <div className="space-y-4">
      {/* If this is an A1 unit, offer direct links to its full Reading + Story + Grammar */}
      {a1Unit && (
        <div className="rounded-2xl bg-gradient-to-r from-teal-50 to-emerald-50/70 dark:from-teal-950/40 dark:to-emerald-950/30 border border-teal-200/70 dark:border-teal-800/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <BookOpenText className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-display font-bold text-sm text-teal-900 dark:text-teal-200">
                Unit {a1Unit.unit} có sẵn bài Đọc hiểu &amp; Truyện Room 7!
              </div>
              <p className="text-xs text-teal-800/80 dark:text-teal-300/80 mt-0.5">
                Đọc "{a1Unit.mainReading.title}" hoặc tập truyện "{a1Unit.story.title}" kèm câu hỏi Đúng/Sai &amp; Trắc nghiệm.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              onClick={() => onGoToReading?.(a1Unit.mainReading.id)}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-xs font-bold text-teal-700 dark:text-teal-300 cursor-pointer flex items-center gap-1"
            >
              Đọc hiểu <ArrowRight className="w-3 h-3" />
            </button>
            <button
              onClick={() => onGoToReading?.(a1Unit.story.id)}
              className="px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer flex items-center gap-1"
            >
              Truyện Room 7 <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* Guided Mini Writing Box using Lesson's Key Phrases */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <PenLine className="w-4.5 h-4.5 text-indigo-500" />
              Viết nhanh để nhớ sâu bài "{lesson.title}"
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tự viết 3–5 câu tóm tắt nội dung hoặc cảm nghĩ của bạn, cố gắng lồng ghép các cụm từ vừa nghe bên dưới!
            </p>
          </div>
          {onGoToWriting && (
            <button
              onClick={() => onGoToWriting(promptId)}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Mở Xưởng Viết đầy đủ <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Target Phrases */}
        {targetPhrases.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {targetPhrases.map((tp) => {
              const used = analysis.usedPhrases.includes(tp);
              return (
                <span
                  key={tp}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-bold border flex items-center gap-1',
                    used
                      ? 'bg-emerald-100 dark:bg-emerald-900/60 border-emerald-400 text-emerald-800 dark:text-emerald-200'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  )}
                >
                  {used && <Check className="w-3 h-3" />}
                  {tp}
                </span>
              );
            })}
          </div>
        )}

        <textarea
          rows={5}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ví dụ: I think this topic is very interesting. In my opinion, ..."
          className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 focus:border-indigo-500 bg-slate-50 dark:bg-slate-950/60 p-3.5 text-sm leading-relaxed outline-none resize-y"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-500">
            {analysis.wordCount} từ • Đã dùng {analysis.usedPhrases.length}/{targetPhrases.length} cụm •{' '}
            <span className="text-indigo-600 dark:text-indigo-400">Điểm: {analysis.score}%</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => draft.trim() && speakText(draft, { rate: 0.9 })}
              disabled={!draft.trim()}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" /> Nghe lại
            </button>
            <button
              onClick={handleSave}
              disabled={!draft.trim()}
              className="px-4 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> {savedMsg ? 'Đã lưu!' : 'Lưu bài viết'}
            </button>
          </div>
        </div>

        {writeErr && (
          <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {writeErr}
          </div>
        )}

        {draft.trim().length > 0 && analysis.issues.length > 0 && (
          <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/50 p-3 space-y-1">
            {analysis.issues.map((iss, i) => (
              <div key={i} className="text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {iss.message}
              </div>
            ))}
          </div>
        )}
        {draft.trim().length > 0 && analysis.issues.length === 0 && (
          <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
            <IconVerified size={15} /> Không có lỗi viết hoa, dấu câu hay ngữ pháp cơ bản nào!
          </div>
        )}
      </div>
    </div>
  );
};
