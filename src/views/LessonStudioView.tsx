import React, { Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  BookOpenText,
  Keyboard,
  Mic,
  PenLine,
  Layers,
  Volume2,
  Headphones,
  Clock,
} from 'lucide-react';
import { cn, formatTime } from '../lib/utils';
import { TRACK_META } from '../data/lessons';
import { A1_RW_BY_LESSON_ID } from '../data/readWrite';
import { WaveformPlayer, type WaveformPlayerHandle } from '../components/WaveformPlayer';
import { LessonSkeletonCard } from '../components/lucian/LessonSkeletonCard';
import { ComprehensibleInputTab } from '../components/studio/ComprehensibleInputTab';
import { ActiveRecallTab } from '../components/studio/ActiveRecallTab';
import { ShadowingTab } from '../components/studio/ShadowingTab';
import { LessonSrsTab } from '../components/studio/LessonSrsTab';
import { useLearningStore } from '../store/useLearningStore';
import type { Lesson, Sentence, StudioTab } from '../types/learning';

const WordPopover = React.lazy(() =>
  import('../components/WordPopover').then((m) => ({ default: m.WordPopover }))
);

interface LessonStudioViewProps {
  lesson: Lesson;
  initialTab?: StudioTab;
  onBack: () => void;
  onGoToSrsCenter: () => void;
  onGoToReading?: (passageId?: string) => void;
  onGoToWriting?: (promptId?: string) => void;
}

const STUDIO_TABS: {
  id: StudioTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}[] = [
  {
    id: 'input',
    label: '1. Nghe hiểu i+1',
    shortLabel: 'Nghe hiểu',
    icon: BookOpen,
    activeClass: 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/25',
  },
  {
    id: 'recall',
    label: '2. Nghe chép (Recall)',
    shortLabel: 'Chép chính tả',
    icon: Keyboard,
    activeClass: 'bg-sky-500 text-white shadow-sm shadow-sky-500/25',
  },
  {
    id: 'shadowing',
    label: '3. Shadowing',
    shortLabel: 'Shadowing',
    icon: Mic,
    activeClass: 'bg-indigo-500 text-white shadow-sm shadow-indigo-500/25',
  },
  {
    id: 'srs',
    label: '4. Cụm từ → SRS',
    shortLabel: 'Từ → SRS',
    icon: Layers,
    activeClass: 'bg-amber-500 text-white shadow-sm shadow-amber-500/25',
  },
];

export const LessonStudioView: React.FC<LessonStudioViewProps> = ({
  lesson,
  initialTab = 'input',
  onBack,
  onGoToSrsCenter,
  onGoToReading,
  onGoToWriting,
}) => {
  const { state, markLessonOpened, addStudySeconds, updateDictationPrefs } = useLearningStore();
  const playerRef = useRef<WaveformPlayerHandle | null>(null);
  const [studioTab, setStudioTab] = useState<StudioTab>(initialTab);
  const [activeSentenceIndex, setActiveSentenceIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLessonLoading, setIsLessonLoading] = useState(true);

  const [popover, setPopover] = useState<{
    word: string;
    sentence: Sentence;
    position: { x: number; y: number };
  } | null>(null);

  const meta = TRACK_META[lesson.track];
  const a1Unit = A1_RW_BY_LESSON_ID[lesson.id];
  const writePromptId =
    lesson.track === 'a1'
      ? `write-a1-${String(lesson.order).padStart(2, '0')}`
      : `write-topic-${lesson.id}`;

  useEffect(() => {
    setStudioTab(initialTab);
  }, [initialTab, lesson.id]);

  useEffect(() => {
    setActiveSentenceIndex(0);
    setPopover(null);
    markLessonOpened(lesson.id);
    setIsLessonLoading(true);
    const t = window.setTimeout(() => setIsLessonLoading(false), 380);
    return () => window.clearTimeout(t);
  }, [lesson.id, markLessonOpened]);

  // Track study listening time every 10 seconds while in studio (faster when playing)
  useEffect(() => {
    const id = window.setInterval(() => {
      addStudySeconds(lesson.id, isPlaying ? 10 : 5);
    }, 10000);
    return () => window.clearInterval(id);
  }, [lesson.id, isPlaying, addStudySeconds]);

  const handlePlaySentence = (index: number, overrideRate?: number) => {
    setActiveSentenceIndex(index);
    playerRef.current?.playSentence(index, overrideRate);
  };

  const handlePlayRange = (startSec: number, endSec: number, overrideRate?: number) => {
    playerRef.current?.playRange(startSec, endSec, overrideRate);
  };

  const handleWordClick = (word: string, sentence: Sentence, e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPopover({
      word,
      sentence,
      position: { x: rect.left + rect.width / 2, y: rect.bottom },
    });
  };

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={cn('px-2 py-0.5 rounded-md text-[10px] font-bold uppercase', meta.accentBg, meta.accentText)}>
                {meta.shortName}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                {lesson.cefr}
              </span>
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                {lesson.audioType === 'mp3' ? <Volume2 className="w-3 h-3" /> : <Headphones className="w-3 h-3" />}
                {lesson.audioType === 'mp3' ? 'MP3 Bản xứ' : 'AI Voice'}
              </span>
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" /> {formatTime(lesson.durationSec)}
              </span>
            </div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl text-slate-900 dark:text-white truncate mt-0.5">
              {lesson.title}
            </h1>
          </div>
        </div>

        {(onGoToReading || onGoToWriting) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {a1Unit && onGoToReading && (
              <button
                type="button"
                onClick={() => onGoToReading(a1Unit.mainReading.id)}
                className="sona-surface px-3 py-1.5 rounded-xl border border-[#E4E0D8] dark:border-[#232836] hover:border-[#0F766E] text-xs font-bold text-[#0F4C45] dark:text-teal-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <BookOpenText className="w-3.5 h-3.5" /> Đọc Unit {a1Unit.unit}
              </button>
            )}
            {onGoToWriting && (
              <button
                type="button"
                onClick={() => onGoToWriting(writePromptId)}
                className="sona-surface px-3 py-1.5 rounded-xl border border-[#E4E0D8] dark:border-[#232836] hover:border-[#0F766E] text-xs font-bold text-[#4C5258] dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <PenLine className="w-3.5 h-3.5" /> Viết tóm tắt
              </button>
            )}
          </div>
        )}
      </div>

      {/* Persistent Waveform Player */}
      <WaveformPlayer
        ref={playerRef}
        lesson={lesson}
        activeSentenceIndex={activeSentenceIndex}
        onActiveSentenceChange={setActiveSentenceIndex}
        onPlayingChange={setIsPlaying}
        playbackRate={state.dictationPrefs.playbackRate}
        onPlaybackRateChange={(rate) => updateDictationPrefs({ playbackRate: rate })}
        seekStepSec={state.learningPrefs.seekStepSec}
        sentenceRepeatCount={state.learningPrefs.sentenceRepeatCount}
      />

      {/* 4 Scientific Principle Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
        {STUDIO_TABS.map((t) => {
          const Icon = t.icon;
          const active = studioTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setStudioTab(t.id)}
              data-testid={`studio-tab-${t.id}`}
              className={cn(
                'flex-1 min-w-[120px] px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer',
                active
                  ? t.activeClass
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{t.label}</span>
              <span className="sm:hidden">{t.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Active Studio Pillar Content (Lucian #439 skeleton while switching lessons) */}
      {isLessonLoading ? (
        <div className="max-w-md mx-auto py-6">
          <LessonSkeletonCard
            isLoading
            tag={meta.shortName}
            title={lesson.title}
            meta={`${lesson.cefr} • ${lesson.sentences.length} câu`}
          />
        </div>
      ) : (
        <div>
        {studioTab === 'input' && (
          <ComprehensibleInputTab
            lesson={lesson}
            activeSentenceIndex={activeSentenceIndex}
            onPlaySentence={handlePlaySentence}
            onWordClick={handleWordClick}
            onSwitchToRecall={() => setStudioTab('recall')}
          />
        )}
        {studioTab === 'recall' && (
          <ActiveRecallTab
            lesson={lesson}
            activeSentenceIndex={activeSentenceIndex}
            onPlaySentence={handlePlaySentence}
            onPlayRange={handlePlayRange}
            onActiveSentenceChange={setActiveSentenceIndex}
            onSwitchToShadowing={() => setStudioTab('shadowing')}
          />
        )}
        {studioTab === 'shadowing' && (
          <ShadowingTab
            lesson={lesson}
            activeSentenceIndex={activeSentenceIndex}
            onActiveSentenceChange={setActiveSentenceIndex}
            onPlaySentence={handlePlaySentence}
            onSwitchToSrs={() => setStudioTab('srs')}
          />
        )}
        {studioTab === 'srs' && (
          <LessonSrsTab
            lesson={lesson}
            onPlayRange={handlePlayRange}
            onGoToSrsCenter={onGoToSrsCenter}
          />
        )}
        </div>
      )}

      {/* Interactive Click-to-Lookup Dictionary Popover (lazy-loaded on first word click) */}
      {popover && (
        <Suspense fallback={null}>
          <WordPopover
            word={popover.word}
            contextSentence={popover.sentence.text}
            lessonId={lesson.id}
            audioUrl={lesson.audioUrl}
            startSec={popover.sentence.startSec}
            endSec={popover.sentence.endSec}
            position={popover.position}
            onClose={() => setPopover(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
