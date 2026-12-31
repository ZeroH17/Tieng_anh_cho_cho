import React, { useEffect, useState } from 'react';
import { Play, ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { cn } from '../lib/utils';
import { DEFAULT_FIRST_LESSON, TOTAL_LESSONS_COUNT, TRACK_META } from '../data/trackMeta';
import { useLearningStore } from '../store/useLearningStore';
import { MarqueeStrip } from '../components/lucian/MarqueeStrip';
import { ProfileXpCard } from '../components/lucian/ProfileXpCard';
import { StreakFlameCard } from '../components/lucian/StreakFlameCard';
import { MobileScrollShowcase } from '../components/lucian/MobileScrollShowcase';
import { useToast } from '../components/lucian/LucianToastProvider';
import {
  IconInput,
  IconRecall,
  IconShadowing,
  IconRead,
  IconWrite,
  IconSrs,
  IconAudioMp3,
  IconAiVoice,
} from '../components/icons/SonaIcons';
import type { NavTab, TrackId } from '../types/learning';

interface DashboardViewProps {
  onOpenLesson: (lessonId: string, initialTab?: 'input' | 'recall' | 'shadowing' | 'srs') => void;
  onNavigate: (tab: NavTab, trackFilter?: TrackId | 'all') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onOpenLesson, onNavigate }) => {
  const { state, dueCards, todayMinutes, checkInToday } = useLearningStore();
  const { showToast } = useToast();

  const targetLessonId = state.lastLessonId || DEFAULT_FIRST_LESSON.id;
  const [recommendedLesson, setRecommendedLesson] = useState<{ id: string; title: string }>({
    id: targetLessonId,
    title: targetLessonId === DEFAULT_FIRST_LESSON.id ? DEFAULT_FIRST_LESSON.title : 'Bài học gần nhất',
  });

  useEffect(() => {
    if (targetLessonId === DEFAULT_FIRST_LESSON.id) {
      setRecommendedLesson({ id: DEFAULT_FIRST_LESSON.id, title: DEFAULT_FIRST_LESSON.title });
      return;
    }
    let active = true;
    import('../data/lessons').then(({ getLessonById }) => {
      const found = getLessonById(targetLessonId);
      if (active && found) {
        setRecommendedLesson({ id: found.id, title: found.title });
      }
    });
    return () => {
      active = false;
    };
  }, [targetLessonId]);

  const goalPct = Math.min(100, Math.round((todayMinutes / Math.max(1, state.dailyGoalMinutes)) * 100));

  const routines = [
    {
      key: 'inputDone',
      done: state.dailyHabits.inputDone,
      title: 'Nghe hiểu i+1',
      subtitle: 'Làm mờ chữ, nghe tốc độ 0.6x–1.0x',
      icon: IconInput,
      tone: 'text-[#0F766E] dark:text-teal-300 bg-[#E9F2F0] dark:bg-teal-950/60',
      action: () => onOpenLesson(recommendedLesson.id, 'input'),
    },
    {
      key: 'recallDone',
      done: state.dailyHabits.recallDone,
      title: 'Chép chính tả',
      subtitle: 'Điền chỗ trống & gõ lại từng câu',
      icon: IconRecall,
      tone: 'text-[#1E293B] dark:text-slate-200 bg-[#EAECEF] dark:bg-slate-800',
      action: () => onOpenLesson(recommendedLesson.id, 'recall'),
    },
    {
      key: 'shadowingDone',
      done: state.dailyHabits.shadowingDone,
      title: 'Shadowing',
      subtitle: 'Nghe mẫu, ghi âm & đối chiếu giọng',
      icon: IconShadowing,
      tone: 'text-[#8C3723] dark:text-orange-300 bg-[#FBECE8] dark:bg-orange-950/50',
      action: () => onOpenLesson(recommendedLesson.id, 'shadowing'),
    },
    {
      key: 'srsDone',
      done: state.dailyHabits.srsDone,
      title: 'Ôn tập SRS',
      subtitle: `${dueCards.length} thẻ đang đến hạn hôm nay`,
      icon: IconSrs,
      tone: 'text-[#9A5B13] dark:text-amber-300 bg-[#FDF3E7] dark:bg-amber-950/50',
      action: () => onNavigate('srs'),
    },
  ];

  const routinesDone = routines.filter((h) => h.done).length;

  return (
    <div className="space-y-7">
      {/* Editorial Hero Banner synced with Sona Accent Palette */}
      <section className="relative overflow-hidden rounded-3xl sona-accent-bg p-6 sm:p-8 border border-white/15 shadow-lg">
        {/* Subtle acoustic arc motif matching SonaMark */}
        <svg
          aria-hidden="true"
          viewBox="0 0 420 260"
          className="hidden sm:block absolute right-0 top-0 h-full w-auto opacity-[0.14] pointer-events-none"
        >
          <circle cx="340" cy="130" r="95" stroke="#E6F4F1" strokeWidth="1.5" fill="none" />
          <circle cx="340" cy="130" r="145" stroke="#E6F4F1" strokeWidth="1.5" fill="none" />
          <circle cx="340" cy="130" r="195" stroke="#E6F4F1" strokeWidth="1.5" fill="none" />
          <circle cx="340" cy="130" r="10" fill="#D94E2A" />
        </svg>

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold tracking-wide text-[#D9EFEA]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D94E2A]" />
              Sona Studio • {TOTAL_LESSONS_COUNT} bài học tương tác
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-[36px] tracking-tight leading-[1.18]">
              Luyện nghe vững chắc, học đủ 4 kỹ năng mỗi ngày.
            </h1>
            <p className="text-sm sm:text-[15px] text-[#CDE4DF] leading-relaxed max-w-xl">
              Lộ trình tự học cá nhân kết hợp <strong>Nghe hiểu i+1</strong>,{' '}
              <strong>Chép chính tả</strong>, <strong>Shadowing</strong>, <strong>Đọc &amp; Viết</strong> và{' '}
              <strong>Ôn tập ngắt quãng SM-2</strong>.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onOpenLesson(recommendedLesson.id, 'input')}
                data-testid="hero-continue-btn"
                className="px-5 py-3 rounded-2xl bg-[#F6F4EF] text-[#0F4C45] hover:bg-white font-display font-bold text-sm flex items-center gap-2 shadow-sm transition-all cursor-pointer active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                {state.lastLessonId ? `Tiếp tục: ${recommendedLesson.title}` : 'Bắt đầu bài nghe đầu tiên'}
              </button>
              <button
                onClick={() => onNavigate('reading')}
                className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/20 text-white font-display font-bold text-sm flex items-center gap-2 transition-all cursor-pointer"
              >
                <IconRead size={17} />
                Đọc hiểu
              </button>
              <button
                onClick={() => onNavigate('writing')}
                className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/20 text-white font-display font-bold text-sm flex items-center gap-2 transition-all cursor-pointer"
              >
                <IconWrite size={17} />
                Luyện viết
              </button>
            </div>
          </div>

          {/* Goal Progress Ring */}
          <div className="shrink-0 bg-[#0A3833]/80 border border-white/15 rounded-2xl p-5 flex items-center gap-4 lg:flex-col lg:text-center lg:w-44">
            <div className="relative w-18 h-18">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                <path
                  className="text-white/18"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className="text-[#E9A23B] transition-all duration-500"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={`${goalPct}, 100`}
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center font-display font-extrabold text-base">
                {goalPct}%
              </span>
            </div>
            <div>
              <div className="text-xs font-semibold text-[#CDE4DF]">Nghe hôm nay</div>
              <div className="text-sm font-bold font-mono mt-0.5">
                {todayMinutes.toFixed(1)} / {state.dailyGoalMinutes}p
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lucian #421 Marquee Strip */}
      <MarqueeStrip />

      {/* Mobile-only Lucian cards (#372 Profile, #379 Streak & #251 Scroll) */}
      <section className="md:hidden flex flex-col items-center gap-5 w-full">
        <ProfileXpCard
          profile={state.profile}
          totalXp={state.xp}
          stats={{
            lessons: TOTAL_LESSONS_COUNT,
            dueSrs: dueCards.length,
            writings: Object.keys(state.writingEntries).length,
          }}
          onEditProfile={() => onNavigate('profile')}
          onNavigateAction={(id) =>
            onNavigate(id === 'listen' ? 'library' : id === 'srs' ? 'srs' : 'writing')
          }
        />
        <StreakFlameCard
          streakDays={state.streakDays}
          dailyMinutesByDate={state.dailyMinutesByDate}
          checkedInDates={state.checkedInDates}
          onCheckIn={() => {
            const res = checkInToday();
            showToast(
              res.alreadyDone
                ? 'Hôm nay bạn đã điểm danh rồi!'
                : `Điểm danh thành công! Chuỗi ${res.streakDays} ngày (+15 XP)`
            );
          }}
        />
        <MobileScrollShowcase
          onSelectFeature={(target) => {
            if (target === 'reading') onNavigate('reading');
            else if (target === 'writing') onNavigate('writing');
            else if (target === 'srs') onNavigate('srs');
            else onOpenLesson(recommendedLesson.id, target);
          }}
        />
      </section>

      {/* Single Clean Daily 4-Step Routine (solid opaque card!) */}
      <section className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-lg text-[#171B1E] dark:text-[#F1EFEA]">
              Chu trình luyện tập hôm nay
            </h2>
            <p className="text-xs text-[#6B7178] dark:text-slate-400 mt-0.5">
              Hoàn thành 4 bước ngắn mỗi ngày để xây phản xạ nghe tự nhiên và nhớ từ lâu bền.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#E9F2F0] dark:bg-teal-950/60 text-[#0F4C45] dark:text-teal-300 text-xs font-bold font-mono">
            {routinesDone}/4 hoàn thành
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {routines.map((h) => {
            const Icon = h.icon;
            return (
              <button
                key={h.key}
                onClick={h.action}
                className={cn(
                  'text-left rounded-2xl p-4 border transition-all cursor-pointer group flex flex-col justify-between gap-3',
                  h.done
                    ? 'bg-[#E9F2F0]/80 dark:bg-teal-950/30 border-[#0F766E]/50'
                    : 'bg-[#FAF9F6] dark:bg-[#191E28] border-[#EAE6DE] dark:border-[#262D3B] hover:border-[#0F766E]'
                )}
              >
                <div className="flex items-start justify-between">
                  <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', h.tone)}>
                    <Icon size={19} />
                  </div>
                  {h.done ? (
                    <CheckCircle2 className="w-5 h-5 text-[#0F766E] dark:text-teal-400" />
                  ) : (
                    <Circle className="w-5 h-5 text-[#D1CCC2] dark:text-slate-600 group-hover:text-[#0F766E]" />
                  )}
                </div>
                <div>
                  <div className="font-display font-bold text-sm text-[#171B1E] dark:text-[#F1EFEA]">
                    {h.title}
                  </div>
                  <div className="text-xs text-[#6B7178] dark:text-slate-400 mt-0.5 leading-snug">
                    {h.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4 Curated Curriculum Tracks */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-[#171B1E] dark:text-[#F1EFEA]">
              Hệ thống giáo trình
            </h2>
            <p className="text-xs text-[#6B7178] dark:text-slate-400 mt-0.5">
              Lộ trình tăng dần từ mất gốc: bắt đầu với <strong>Tiếng Anh Nền Tảng</strong> hoặc <strong>Luyện Nghe Đoạn Ngắn</strong>, rồi tiến lên <strong>Hội Thoại 52 Tập</strong> và <strong>Trung Cấp</strong>.
            </p>
          </div>
          <button
            onClick={() => onNavigate('library', 'all')}
            className="text-xs font-bold text-[#0F766E] dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
          >
            Xem cả {TOTAL_LESSONS_COUNT} bài <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['a1', 'basic', 'voa', 'intermediate'] as TrackId[]).map((tid) => {
            const meta = TRACK_META[tid];
            const isMp3 = tid === 'basic' || tid === 'intermediate';
            return (
              <button
                key={tid}
                onClick={() => onNavigate('library', tid)}
                className={cn(
                  'sona-surface text-left rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-5 transition-all hover:shadow-md cursor-pointer group flex flex-col gap-3',
                  meta.borderHover
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className={cn('w-11 h-11 rounded-2xl bg-gradient-to-br flex items-center justify-center text-white shrink-0', meta.gradient)}>
                    {isMp3 ? <IconAudioMp3 size={20} /> : <IconAiVoice size={20} />}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={cn('px-2.5 py-0.5 rounded-full text-[11px] font-bold', meta.accentBg, meta.accentText)}>
                      {meta.audioBadge}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F0EDE6] dark:bg-[#1C212C] text-[#4C5258] dark:text-slate-300 text-[11px] font-bold">
                      {meta.cefrRange}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA] group-hover:text-[#0F766E] dark:group-hover:text-teal-300 transition-colors">
                    {meta.name}
                  </h3>
                  <p className="text-xs text-[#6B7178] dark:text-slate-400 mt-1 leading-relaxed">
                    {meta.description}
                  </p>
                </div>

                <div className="mt-auto pt-2 flex items-center justify-between text-xs font-bold">
                  <span className="text-[#6B7178] dark:text-slate-400">{meta.count} bài học</span>
                  <span className="text-[#0F766E] dark:text-teal-400 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    Mở giáo trình <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
