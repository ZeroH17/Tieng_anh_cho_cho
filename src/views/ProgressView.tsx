import React, { useMemo } from 'react';
import {
  BarChart3,
  Volume2,
  Plus,
  Check,
  AlertTriangle,
  Flame,
  Target,
  ArrowRight,
} from 'lucide-react';
import { cn, getLastNDaysKeys } from '../lib/utils';
import { speakText } from '../lib/ttsEngine';
import { TOTAL_LESSONS_COUNT } from '../data/trackMeta';
import { useLearningStore } from '../store/useLearningStore';

interface ProgressViewProps {
  onGoToBackup?: () => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({ onGoToBackup }) => {
  const {
    state,
    setDailyGoalMinutes,
    addSrsCard,
    hasSrsCard,
  } = useLearningStore();

  const last7Days = useMemo(() => {
    return getLastNDaysKeys(7).map((d) => ({
      ...d,
      mins: state.dailyMinutesByDate[d.key] ?? 0,
    }));
  }, [state.dailyMinutesByDate]);

  const maxDayMins = Math.max(state.dailyGoalMinutes, ...last7Days.map((d) => d.mins), 5);

  const weakWordsSorted = useMemo(() => {
    return Object.values(state.weakWordsMap)
      .sort((a, b) => b.missCount - a.missCount)
      .slice(0, 20);
  }, [state.weakWordsMap]);

  const totalInputDone = Object.values(state.lessonProgress).filter((p) => p.inputCompleted).length;
  const totalRecallDone = Object.values(state.lessonProgress).filter(
    (p) => (p.clozeScore ?? 0) > 0 || p.dictationCompletedSentenceIds.length > 0
  ).length;
  const totalShadowDone = Object.values(state.lessonProgress).filter(
    (p) => p.shadowingCompletedSentenceIds.length > 0
  ).length;

  return (
    <div className="space-y-6 max-w-5xl mx-auto" data-testid="progress-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#171B1E] dark:text-[#F1EFEA] tracking-tight">
            Tiến độ &amp; Phân tích điểm yếu nghe
          </h1>
          <p className="text-sm text-[#6B7178] dark:text-slate-400 mt-1">
            Theo dõi thời lượng nghe 7 ngày qua và các từ bạn hay nghe nhầm để luyện tập có mục tiêu.
          </p>
        </div>

        {onGoToBackup && (
          <button
            type="button"
            onClick={onGoToBackup}
            className="sona-surface px-3.5 py-2 rounded-xl border border-[#E4E0D8] dark:border-[#232836] hover:border-[#0F766E] text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start shrink-0 whitespace-nowrap"
          >
            Sao lưu JSON <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 7-day Chart + Goal Setting */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-500" />
              Thời lượng nghe 7 ngày gần nhất
            </h2>
            <span className="text-xs font-bold text-slate-400">
              Mục tiêu: {state.dailyGoalMinutes}p / ngày
            </span>
          </div>

          <div className="h-44 flex items-end justify-between gap-2 sm:gap-4 pt-6 border-b border-slate-100 dark:border-slate-800 pb-2 relative">
            {/* Goal reference line */}
            <div
              className="absolute inset-x-0 border-t border-dashed border-amber-400/70 pointer-events-none"
              style={{ bottom: `${Math.min(92, (state.dailyGoalMinutes / maxDayMins) * 100)}%` }}
            />
            {last7Days.map((d) => {
              const hPct = Math.max(4, Math.round((d.mins / maxDayMins) * 100));
              const reached = d.mins >= state.dailyGoalMinutes;
              return (
                <div key={d.key} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-mono text-slate-500">
                    {d.mins > 0 ? `${d.mins.toFixed(1)}p` : ''}
                  </span>
                  <div
                    style={{ height: `${hPct}%` }}
                    className={cn(
                      'w-full max-w-10 rounded-t-xl transition-all duration-500',
                      reached
                        ? 'bg-gradient-to-t from-emerald-500 to-teal-400'
                        : d.mins > 0
                          ? 'bg-sky-400 dark:bg-sky-500'
                          : 'bg-slate-100 dark:bg-slate-800'
                    )}
                  />
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Daily Goal & Streak Box */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <Target className="w-5 h-5 text-amber-500" />
              Cài đặt mục tiêu
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Người yếu nghe nên duy trì đều đặn 15–20 phút mỗi ngày hiệu quả hơn học dồn.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Phút nghe / ngày</span>
              <span className="text-emerald-600 dark:text-emerald-400 text-base">
                {state.dailyGoalMinutes} phút
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={state.dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>5p</span>
              <span>15p</span>
              <span>30p</span>
              <span>60p</span>
            </div>
          </div>

          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/60 p-4 flex items-center gap-3">
            <Flame className="w-7 h-7 text-amber-500 fill-amber-500 shrink-0" />
            <div>
              <div className="font-display font-extrabold text-lg text-amber-800 dark:text-amber-200 leading-none">
                {state.streakDays} ngày liên tiếp
              </div>
              <div className="text-[11px] text-amber-700/80 dark:text-amber-300/80 mt-1">
                Tổng cộng {state.xp} XP đã tích lũy
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4-Pillar & 4-Skill Coverage */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Nghe hiểu i+1', val: `${totalInputDone}/${TOTAL_LESSONS_COUNT}`, desc: 'Bài đã hiểu', color: 'text-emerald-600' },
          { label: 'Chép chính tả', val: `${totalRecallDone}/${TOTAL_LESSONS_COUNT}`, desc: 'Bài đã Recall', color: 'text-sky-600' },
          { label: 'Shadowing', val: `${totalShadowDone}/${TOTAL_LESSONS_COUNT}`, desc: 'Bài đã nhại', color: 'text-indigo-600' },
          { label: 'Đọc hiểu A1', val: `${state.completedReadingIds.length}/24`, desc: 'Truyện & Reading', color: 'text-teal-600' },
          { label: 'Bài viết đã lưu', val: `${Object.keys(state.writingEntries).length}`, desc: 'Nhật ký viết', color: 'text-violet-600' },
          { label: 'Thẻ SRS', val: `${state.srsCards.length}`, desc: 'Cụm từ đang ôn', color: 'text-amber-600' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4"
          >
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{item.label}</div>
            <div className={cn('font-display font-extrabold text-2xl mt-1', item.color)}>{item.val}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
          </div>
        ))}
      </div>

      {/* Weak Words Heatmap */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-500" />
            Top từ bạn hay nghe nhầm (Weak Words)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Được tự động ghi nhận mỗi khi bạn gõ sai trong phần Chép chính tả hoặc phát âm sót khi Shadowing.
          </p>
        </div>

        {weakWordsSorted.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
            Chưa có dữ liệu từ yếu. Hãy làm bài Nghe chép chính tả hoặc Shadowing để hệ thống phân tích cho bạn!
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {weakWordsSorted.map((w) => {
              const saved = hasSrsCard(w.word);
              return (
                <div
                  key={w.word}
                  className={cn(
                    'flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-xl border text-xs font-bold',
                    w.missCount >= 4
                      ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                  )}
                >
                  <span>{w.word}</span>
                  <span className="text-[10px] opacity-70">×{w.missCount}</span>
                  <button
                    onClick={() => speakText(w.word, { rate: 0.78 })}
                    title="Nghe lại từ này"
                    className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      !saved &&
                      addSrsCard({
                        frontText: w.word,
                        exampleSentence: w.sampleSentence,
                        lessonId: w.lessonId,
                        source: 'mistake',
                      })
                    }
                    disabled={saved}
                    title={saved ? 'Đã có trong SRS' : 'Thêm vào SRS'}
                    className="p-1 rounded-lg hover:bg-black/10 disabled:opacity-60 cursor-pointer"
                  >
                    {saved ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
