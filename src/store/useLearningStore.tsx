import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import type {
  CardAppearancePrefs,
  CardBackgroundConfig,
  DailyHabits,
  ImportMode,
  ImportResult,
  LearningPrefs,
  LessonProgress,
  PageBackgroundTheme,
  SidebarTheme,
  SonaBackupEnvelope,
  SrsCard,
  SrsSource,
  TypographyPrefs,
  UserProfile,
  UserState,
  WritingEntry,
} from '../types/learning';
import { createSrsCard, getDueCards, reviewCard, type ReviewQuality } from '../lib/sm2';
import { setPreferredTtsAccent } from '../lib/ttsEngine';
import { getTodayKey, getYesterdayKey } from '../lib/utils';
import { DEFAULT_FIRST_LESSON, SEED_BASIC01_PHRASES } from '../data/trackMeta';

const STORAGE_KEY = 'parroflow_state_v1';

function makeEmptyHabits(date: string): DailyHabits {
  return {
    date,
    inputDone: false,
    recallDone: false,
    shadowingDone: false,
    srsDone: false,
  };
}

function makeSeedSrsCards(): SrsCard[] {
  return SEED_BASIC01_PHRASES.map((kp) =>
    createSrsCard({
      id: `seed-${kp.id}`,
      frontText: kp.phrase,
      exampleSentence: kp.exampleSentence,
      lessonId: kp.lessonId,
      audioUrl: kp.audioUrl,
      startSec: kp.startSec,
      endSec: kp.endSec,
      source: 'lesson',
    })
  );
}

function makeDefaultState(): UserState {
  const today = getTodayKey();
  return {
    version: 1,
    theme: 'light',
    profile: {
      name: 'Học viên Sona',
      title: 'Luyện nghe & phản xạ',
      avatarDataUrl: null,
    },
    sidebarTheme: {
      imageDataUrl: null,
      overlayOpacity: 0.62,
      blurPx: 3,
    },
    pageBackground: {
      imageDataUrl: null,
      overlayOpacity: 0.8,
      blurPx: 4,
    },
    cardPrefs: {
      layout: 'grid',
      surface: 'solid',
      radius: 'md',
      headerStyle: 'band',
      showPillars: true,
      showProgressBar: true,
      showSubtitle: true,
      showCefrBadge: true,
      itemsPerPage: 12,
      globalBackground: null,
      perCardBackgrounds: {},
    },
    typographyPrefs: {
      accent: 'pine',
      fontSize: 'md',
      fontFamily: 'sans',
      lineHeight: 'relaxed',
      warmPaperReader: false,
      reduceMotion: false,
    },
    learningPrefs: {
      ttsAccent: 'en-US',
      seekStepSec: 3,
      sentenceRepeatCount: 1,
      echoPauseSec: 1,
      srsFrontMode: 'audio-only',
      srsSessionLimit: 0,
      srsSoundFx: true,
    },
    checkedInDates: [],
    dailyGoalMinutes: 15,
    streakDays: 0,
    lastStudyDate: null,
    dailyMinutesByDate: {},
    dailyHabits: makeEmptyHabits(today),
    xp: 0,
    lastLessonId: DEFAULT_FIRST_LESSON.id,
    srsCards: makeSeedSrsCards(),
    lessonProgress: {},
    weakWordsMap: {},
    completedReadingIds: [],
    readingScores: {},
    completedPracticeUnits: {},
    writingEntries: {},
    dictationPrefs: {
      showWordMask: true,
      autoPlayNext: true,
      playbackRate: 0.9,
    },
  };
}

const AUDIO_LESSON_ID_RE = /\/audio\/(?:basic|intermediate)\/((?:basic|intermediate)-\d+)\.mp3/i;

function cardNeedsReconcile(card: SrsCard): boolean {
  const hasLessonOrMp3 = Boolean(
    card.lessonId || (card.audioUrl && AUDIO_LESSON_ID_RE.test(card.audioUrl))
  );
  if (!hasLessonOrMp3) return false;
  return (
    card.startSec === undefined ||
    card.endSec === undefined ||
    card.endSec <= card.startSec ||
    card.startSec < 1.0
  );
}

async function reconcileSrsCardsAsync(cards: SrsCard[]): Promise<{ changed: boolean; cards: SrsCard[] }> {
  if (!cards.some(cardNeedsReconcile)) {
    return { changed: false, cards };
  }
  const { LESSONS_BY_ID } = await import('../data/lessons');
  let changed = false;
  const nextCards = cards.map((card) => {
    const inferredLessonId =
      card.lessonId || (card.audioUrl ? card.audioUrl.match(AUDIO_LESSON_ID_RE)?.[1] : undefined);
    const lesson = inferredLessonId ? LESSONS_BY_ID[inferredLessonId] : undefined;
    if (!lesson) return card;

    const frontNorm = card.frontText.toLowerCase().trim();
    const exampleNorm = (card.exampleSentence || '').toLowerCase().trim();

    const matchedKp = lesson.keyPhrases.find(
      (kp) => kp.phrase.toLowerCase().trim() === frontNorm
    );
    if (
      matchedKp &&
      matchedKp.startSec !== undefined &&
      matchedKp.endSec !== undefined &&
      matchedKp.endSec > matchedKp.startSec
    ) {
      if (card.startSec !== matchedKp.startSec || card.endSec !== matchedKp.endSec) {
        changed = true;
      }
      return {
        ...card,
        lessonId: lesson.id,
        audioUrl: lesson.audioUrl ?? card.audioUrl,
        startSec: matchedKp.startSec,
        endSec: matchedKp.endSec,
        exampleSentence: card.exampleSentence || matchedKp.exampleSentence,
      };
    }

    const matchedSentence =
      (exampleNorm
        ? lesson.sentences.find((s) => s.text.toLowerCase().trim() === exampleNorm)
        : undefined) ||
      (frontNorm.length >= 2
        ? lesson.sentences.find((s) => s.text.toLowerCase().includes(frontNorm))
        : undefined);

    if (
      matchedSentence &&
      matchedSentence.startSec !== undefined &&
      matchedSentence.endSec !== undefined &&
      matchedSentence.endSec > matchedSentence.startSec
    ) {
      if (card.startSec !== matchedSentence.startSec || card.endSec !== matchedSentence.endSec) {
        changed = true;
      }
      return {
        ...card,
        lessonId: lesson.id,
        audioUrl: lesson.audioUrl ?? card.audioUrl,
        startSec: matchedSentence.startSec,
        endSec: matchedSentence.endSec,
        exampleSentence: card.exampleSentence || matchedSentence.text,
      };
    }

    return card;
  });

  return { changed, cards: nextCards };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function sanitizeUserState(raw: Partial<UserState>): UserState {
  const def = makeDefaultState();
  const today = getTodayKey();
  const habits =
    raw.dailyHabits && raw.dailyHabits.date === today
      ? { ...makeEmptyHabits(today), ...raw.dailyHabits }
      : makeEmptyHabits(today);

  const safeGoal =
    typeof raw.dailyGoalMinutes === 'number' && Number.isFinite(raw.dailyGoalMinutes)
      ? Math.max(5, Math.min(120, Math.round(raw.dailyGoalMinutes)))
      : def.dailyGoalMinutes;

  const safeSrs = Array.isArray(raw.srsCards)
    ? raw.srsCards.filter((c): c is SrsCard => Boolean(c && typeof c.frontText === 'string' && c.id))
    : def.srsCards;

  return {
    ...def,
    ...raw,
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    dailyGoalMinutes: safeGoal,
    xp: typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? Math.max(0, raw.xp) : 0,
    streakDays:
      typeof raw.streakDays === 'number' && Number.isFinite(raw.streakDays)
        ? Math.max(0, Math.floor(raw.streakDays))
        : 0,
    profile: { ...def.profile, ...(isPlainObject(raw.profile) ? raw.profile : {}) },
    sidebarTheme: {
      ...def.sidebarTheme,
      ...(isPlainObject(raw.sidebarTheme) ? raw.sidebarTheme : {}),
    },
    pageBackground: {
      ...def.pageBackground,
      ...(isPlainObject(raw.pageBackground) ? raw.pageBackground : {}),
    },
    cardPrefs: {
      ...def.cardPrefs,
      ...(isPlainObject(raw.cardPrefs) ? (raw.cardPrefs as Partial<CardAppearancePrefs>) : {}),
      perCardBackgrounds:
        isPlainObject(raw.cardPrefs) && isPlainObject(raw.cardPrefs.perCardBackgrounds)
          ? (raw.cardPrefs.perCardBackgrounds as Record<string, CardBackgroundConfig>)
          : {},
    },
    typographyPrefs: {
      ...def.typographyPrefs,
      ...(isPlainObject(raw.typographyPrefs)
        ? (raw.typographyPrefs as Partial<TypographyPrefs>)
        : {}),
    },
    learningPrefs: {
      ...def.learningPrefs,
      ...(isPlainObject(raw.learningPrefs)
        ? (raw.learningPrefs as Partial<LearningPrefs>)
        : {}),
    },
    checkedInDates: Array.isArray(raw.checkedInDates)
      ? raw.checkedInDates.filter((d): d is string => typeof d === 'string')
      : [],
    dailyMinutesByDate: isPlainObject(raw.dailyMinutesByDate)
      ? (raw.dailyMinutesByDate as Record<string, number>)
      : {},
    lessonProgress: isPlainObject(raw.lessonProgress)
      ? (raw.lessonProgress as Record<string, LessonProgress>)
      : {},
    weakWordsMap: isPlainObject(raw.weakWordsMap)
      ? (raw.weakWordsMap as UserState['weakWordsMap'])
      : {},
    completedReadingIds: Array.isArray(raw.completedReadingIds)
      ? raw.completedReadingIds.filter((id): id is string => typeof id === 'string')
      : [],
    readingScores: isPlainObject(raw.readingScores)
      ? (raw.readingScores as Record<string, number>)
      : {},
    completedPracticeUnits: isPlainObject(raw.completedPracticeUnits)
      ? (raw.completedPracticeUnits as UserState['completedPracticeUnits'])
      : {},
    writingEntries: isPlainObject(raw.writingEntries)
      ? (raw.writingEntries as Record<string, WritingEntry>)
      : {},
    srsCards: safeSrs,
    dailyHabits: habits,
    dictationPrefs: {
      ...def.dictationPrefs,
      ...(isPlainObject(raw.dictationPrefs) ? raw.dictationPrefs : {}),
    },
  };
}

function mergeUserStates(current: UserState, incoming: UserState): UserState {
  const today = getTodayKey();

  // Dates & daily minutes
  const checkedInDates = Array.from(
    new Set([...current.checkedInDates, ...incoming.checkedInDates])
  ).sort();

  const dailyMinutesByDate: Record<string, number> = { ...current.dailyMinutesByDate };
  for (const [k, v] of Object.entries(incoming.dailyMinutesByDate)) {
    dailyMinutesByDate[k] = Math.max(dailyMinutesByDate[k] ?? 0, Number(v) || 0);
  }

  // Last study date
  const lastStudyDate =
    current.lastStudyDate && incoming.lastStudyDate
      ? current.lastStudyDate >= incoming.lastStudyDate
        ? current.lastStudyDate
        : incoming.lastStudyDate
      : incoming.lastStudyDate || current.lastStudyDate;

  // Reading
  const completedReadingIds = Array.from(
    new Set([...current.completedReadingIds, ...incoming.completedReadingIds])
  );
  const readingScores: Record<string, number> = { ...current.readingScores };
  for (const [k, v] of Object.entries(incoming.readingScores)) {
    readingScores[k] = Math.max(readingScores[k] ?? 0, Number(v) || 0);
  }

  // Practice units
  const completedPracticeUnits: UserState['completedPracticeUnits'] = {
    ...current.completedPracticeUnits,
  };
  for (const [unitKey, incVal] of Object.entries(incoming.completedPracticeUnits)) {
    const unitNum = Number(unitKey);
    const curVal = completedPracticeUnits[unitNum] ?? {};
    const merged: { grammar?: number; wordOrder?: number; errorFix?: number } = { ...curVal };
    if (incVal?.grammar !== undefined) {
      merged.grammar = Math.max(curVal.grammar ?? 0, incVal.grammar);
    }
    if (incVal?.wordOrder !== undefined) {
      merged.wordOrder = Math.max(curVal.wordOrder ?? 0, incVal.wordOrder);
    }
    if (incVal?.errorFix !== undefined) {
      merged.errorFix = Math.max(curVal.errorFix ?? 0, incVal.errorFix);
    }
    completedPracticeUnits[unitNum] = merged;
  }

  // Lesson progress
  const lessonProgress: Record<string, LessonProgress> = { ...current.lessonProgress };
  for (const [lid, inc] of Object.entries(incoming.lessonProgress)) {
    const cur = lessonProgress[lid];
    if (!cur) {
      lessonProgress[lid] = inc;
    } else {
      const maxNullable = (a: number | null, b: number | null) =>
        a === null ? b : b === null ? a : Math.max(a, b);
      lessonProgress[lid] = {
        lessonId: lid,
        inputCompleted: Boolean(cur.inputCompleted || inc.inputCompleted),
        clozeScore: maxNullable(cur.clozeScore, inc.clozeScore),
        clozeAnswers: { ...(cur.clozeAnswers || {}), ...(inc.clozeAnswers || {}) },
        dictationScore: maxNullable(cur.dictationScore, inc.dictationScore),
        dictationCompletedSentenceIds: Array.from(
          new Set([
            ...(cur.dictationCompletedSentenceIds || []),
            ...(inc.dictationCompletedSentenceIds || []),
          ])
        ),
        shadowingScore: maxNullable(cur.shadowingScore, inc.shadowingScore),
        shadowingCompletedSentenceIds: Array.from(
          new Set([
            ...(cur.shadowingCompletedSentenceIds || []),
            ...(inc.shadowingCompletedSentenceIds || []),
          ])
        ),
        srsAddedCount: Math.max(cur.srsAddedCount ?? 0, inc.srsAddedCount ?? 0),
        lastOpenedAt: Math.max(cur.lastOpenedAt ?? 0, inc.lastOpenedAt ?? 0),
        timeSpentSec: Math.max(cur.timeSpentSec ?? 0, inc.timeSpentSec ?? 0),
      };
    }
  }

  // SRS cards deduplicated by normalized frontText
  const cardMap = new Map<string, SrsCard>();
  for (const c of current.srsCards) {
    cardMap.set(c.frontText.toLowerCase().trim(), c);
  }
  for (const inc of incoming.srsCards) {
    const key = inc.frontText.toLowerCase().trim();
    const cur = cardMap.get(key);
    if (!cur) {
      cardMap.set(key, inc);
    } else {
      const curStamp = cur.lastReviewedAt || cur.createdAt || 0;
      const incStamp = inc.lastReviewedAt || inc.createdAt || 0;
      const pickIncoming =
        inc.repetitions > cur.repetitions ||
        (inc.repetitions === cur.repetitions && incStamp > curStamp);
      cardMap.set(key, pickIncoming ? inc : cur);
    }
  }
  const srsCards = Array.from(cardMap.values());

  // Weak words
  const weakWordsMap: UserState['weakWordsMap'] = { ...current.weakWordsMap };
  for (const [word, inc] of Object.entries(incoming.weakWordsMap)) {
    const cur = weakWordsMap[word];
    if (!cur) {
      weakWordsMap[word] = inc;
    } else {
      weakWordsMap[word] = {
        word: cur.word,
        missCount: Math.max(cur.missCount, inc.missCount),
        lastMissedAt: Math.max(cur.lastMissedAt, inc.lastMissedAt),
        sampleSentence:
          inc.lastMissedAt >= cur.lastMissedAt
            ? inc.sampleSentence || cur.sampleSentence
            : cur.sampleSentence || inc.sampleSentence,
        lessonId:
          inc.lastMissedAt >= cur.lastMissedAt
            ? inc.lessonId || cur.lessonId
            : cur.lessonId || inc.lessonId,
      };
    }
  }

  // Writing entries (keep newest per prompt)
  const writingEntries: Record<string, WritingEntry> = { ...current.writingEntries };
  for (const [pid, inc] of Object.entries(incoming.writingEntries)) {
    const cur = writingEntries[pid];
    if (!cur || (inc.updatedAt ?? 0) >= (cur.updatedAt ?? 0)) {
      writingEntries[pid] = inc;
    }
  }

  // Profile & themes
  const useIncomingName =
    Boolean(incoming.profile.name?.trim()) && incoming.profile.name !== 'Học viên Sona';
  const profile: UserProfile = {
    name: useIncomingName ? incoming.profile.name : current.profile.name,
    title:
      useIncomingName || incoming.profile.title !== 'Luyện nghe & phản xạ'
        ? incoming.profile.title || current.profile.title
        : current.profile.title,
    avatarDataUrl: incoming.profile.avatarDataUrl || current.profile.avatarDataUrl,
  };

  const sidebarTheme = incoming.sidebarTheme.imageDataUrl
    ? incoming.sidebarTheme
    : current.sidebarTheme;
  const pageBackground = incoming.pageBackground.imageDataUrl
    ? incoming.pageBackground
    : current.pageBackground;

  const mergedPerCardBgs: Record<string, CardBackgroundConfig> = {
    ...current.cardPrefs.perCardBackgrounds,
    ...incoming.cardPrefs.perCardBackgrounds,
  };
  const cardPrefs: CardAppearancePrefs = {
    ...current.cardPrefs,
    ...incoming.cardPrefs,
    globalBackground: incoming.cardPrefs.globalBackground || current.cardPrefs.globalBackground,
    perCardBackgrounds: mergedPerCardBgs,
  };

  // Daily habits (OR booleans if both match today)
  const curToday = current.dailyHabits.date === today ? current.dailyHabits : makeEmptyHabits(today);
  const incToday = incoming.dailyHabits.date === today ? incoming.dailyHabits : makeEmptyHabits(today);
  const dailyHabits: DailyHabits = {
    date: today,
    inputDone: Boolean(curToday.inputDone || incToday.inputDone),
    recallDone: Boolean(curToday.recallDone || incToday.recallDone),
    shadowingDone: Boolean(curToday.shadowingDone || incToday.shadowingDone),
    srsDone: Boolean(curToday.srsDone || incToday.srsDone),
    readingDone: Boolean(curToday.readingDone || incToday.readingDone),
    writingDone: Boolean(curToday.writingDone || incToday.writingDone),
  };

  return {
    ...current,
    profile,
    sidebarTheme,
    pageBackground,
    cardPrefs,
    typographyPrefs: { ...current.typographyPrefs, ...incoming.typographyPrefs },
    learningPrefs: { ...current.learningPrefs, ...incoming.learningPrefs },
    dailyGoalMinutes: Math.max(current.dailyGoalMinutes, incoming.dailyGoalMinutes),
    xp: Math.max(current.xp, incoming.xp),
    streakDays: Math.max(current.streakDays, incoming.streakDays),
    lastStudyDate,
    checkedInDates,
    dailyMinutesByDate,
    dailyHabits,
    lastLessonId: incoming.lastLessonId || current.lastLessonId,
    srsCards,
    lessonProgress,
    weakWordsMap,
    completedReadingIds,
    readingScores,
    completedPracticeUnits,
    writingEntries,
  };
}

function loadState(): UserState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeDefaultState();
    const parsed = JSON.parse(raw) as Partial<UserState>;
    return sanitizeUserState(parsed);
  } catch {
    return makeDefaultState();
  }
}

function makeDefaultProgress(lessonId: string): LessonProgress {
  return {
    lessonId,
    inputCompleted: false,
    clozeScore: null,
    dictationScore: null,
    dictationCompletedSentenceIds: [],
    shadowingScore: null,
    shadowingCompletedSentenceIds: [],
    srsAddedCount: 0,
    lastOpenedAt: Date.now(),
    timeSpentSec: 0,
  };
}

function bumpStreak(state: UserState): Pick<UserState, 'streakDays' | 'lastStudyDate'> {
  const today = getTodayKey();
  if (state.lastStudyDate === today) {
    return { streakDays: Math.max(1, state.streakDays), lastStudyDate: today };
  }
  const yesterday = getYesterdayKey();
  if (state.lastStudyDate === yesterday) {
    return { streakDays: state.streakDays + 1, lastStudyDate: today };
  }
  return { streakDays: 1, lastStudyDate: today };
}

interface AddCardInput {
  frontText: string;
  meaningVi?: string;
  definitionEn?: string;
  ipa?: string;
  pos?: string;
  exampleSentence?: string;
  lessonId?: string;
  audioUrl?: string;
  startSec?: number;
  endSec?: number;
  source: SrsSource;
}

interface LearningContextValue {
  state: UserState;
  dueCards: SrsCard[];
  todayMinutes: number;
  toggleTheme: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSidebarTheme: (patch: Partial<SidebarTheme>) => void;
  updatePageBackground: (patch: Partial<PageBackgroundTheme>) => void;
  updateCardPrefs: (patch: Partial<CardAppearancePrefs>) => void;
  setCardGlobalBackground: (bg: CardBackgroundConfig | null) => void;
  setSingleCardBackground: (cardId: string, bg: CardBackgroundConfig | null) => void;
  clearAllCardBackgrounds: () => void;
  updateTypographyPrefs: (patch: Partial<TypographyPrefs>) => void;
  updateLearningPrefs: (patch: Partial<LearningPrefs>) => void;
  checkInToday: () => { alreadyDone: boolean; streakDays: number };
  awardQuickXp: (amount: number) => void;
  setDailyGoalMinutes: (mins: number) => void;
  markLessonOpened: (lessonId: string) => void;
  addStudySeconds: (lessonId: string, seconds: number) => void;
  markInputCompleted: (lessonId: string) => void;
  saveClozeProgress: (lessonId: string, score: number, answers: Record<number, string>) => void;
  markDictationSentence: (lessonId: string, sentenceId: string, score: number, totalSentences: number) => void;
  markShadowingSentence: (lessonId: string, sentenceId: string, score: number) => void;
  recordWeakWords: (words: string[], sentence?: string, lessonId?: string) => void;
  addSrsCard: (input: AddCardInput) => boolean;
  addSrsCardsBulk: (inputs: AddCardInput[]) => number;
  hasSrsCard: (phrase: string) => boolean;
  submitSrsReview: (cardId: string, quality: ReviewQuality) => void;
  deleteSrsCard: (cardId: string) => void;
  updateDictationPrefs: (patch: Partial<UserState['dictationPrefs']>) => void;
  exportStateJson: (options?: { includeMedia?: boolean }) => string;
  importStateJson: (jsonStr: string, mode?: ImportMode) => ImportResult;
  getLessonProgress: (lessonId: string) => LessonProgress | undefined;
  saveReadingResult: (passageId: string, score: number) => void;
  savePracticeResult: (unitNum: number, kind: 'grammar' | 'wordOrder' | 'errorFix', score: number) => void;
  saveWritingEntry: (entry: WritingEntry) => void;
  deleteWritingEntry: (promptId: string) => void;
}

const LearningContext = createContext<LearningContextValue | null>(null);

export const LearningProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<UserState>(loadState);

  // Sync dark mode, accent palette, reduce-motion & preferred TTS accent
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = state.theme;
    root.dataset.accent = state.typographyPrefs.accent;
    root.dataset.reduceMotion = state.typographyPrefs.reduceMotion ? 'true' : 'false';
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    setPreferredTtsAccent(state.learningPrefs.ttsAccent);
  }, [state.theme, state.typographyPrefs.accent, state.typographyPrefs.reduceMotion, state.learningPrefs.ttsAccent]);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }, [state]);

  // Lazily heal any stale pre-Whisper SRS card timestamps without loading lesson JSONs on clean visits
  useEffect(() => {
    if (!state.srsCards.some(cardNeedsReconcile)) return;
    let active = true;
    reconcileSrsCardsAsync(state.srsCards).then((res) => {
      if (active && res.changed) {
        setState((prev) => ({ ...prev, srsCards: res.cards }));
      }
    });
    return () => {
      active = false;
    };
  }, [state.srsCards]);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  }, []);

  const updateSidebarTheme = useCallback((patch: Partial<SidebarTheme>) => {
    setState((prev) => ({ ...prev, sidebarTheme: { ...prev.sidebarTheme, ...patch } }));
  }, []);

  const updatePageBackground = useCallback((patch: Partial<PageBackgroundTheme>) => {
    setState((prev) => ({ ...prev, pageBackground: { ...prev.pageBackground, ...patch } }));
  }, []);

  const updateCardPrefs = useCallback((patch: Partial<CardAppearancePrefs>) => {
    setState((prev) => ({ ...prev, cardPrefs: { ...prev.cardPrefs, ...patch } }));
  }, []);

  const setCardGlobalBackground = useCallback((bg: CardBackgroundConfig | null) => {
    setState((prev) => ({
      ...prev,
      cardPrefs: { ...prev.cardPrefs, globalBackground: bg },
    }));
  }, []);

  const setSingleCardBackground = useCallback(
    (cardId: string, bg: CardBackgroundConfig | null) => {
      setState((prev) => {
        const nextMap = { ...prev.cardPrefs.perCardBackgrounds };
        if (bg === null) {
          delete nextMap[cardId];
        } else {
          nextMap[cardId] = bg;
        }
        return {
          ...prev,
          cardPrefs: { ...prev.cardPrefs, perCardBackgrounds: nextMap },
        };
      });
    },
    []
  );

  const clearAllCardBackgrounds = useCallback(() => {
    setState((prev) => ({
      ...prev,
      cardPrefs: {
        ...prev.cardPrefs,
        globalBackground: null,
        perCardBackgrounds: {},
      },
    }));
  }, []);

  const updateTypographyPrefs = useCallback((patch: Partial<TypographyPrefs>) => {
    setState((prev) => ({
      ...prev,
      typographyPrefs: { ...prev.typographyPrefs, ...patch },
    }));
  }, []);

  const updateLearningPrefs = useCallback((patch: Partial<LearningPrefs>) => {
    setState((prev) => ({
      ...prev,
      learningPrefs: { ...prev.learningPrefs, ...patch },
    }));
  }, []);

  const checkInToday = useCallback(() => {
    const today = getTodayKey();
    let alreadyDone = false;
    let nextStreak = 1;
    setState((prev) => {
      if (prev.checkedInDates.includes(today)) {
        alreadyDone = true;
        nextStreak = prev.streakDays;
        return prev;
      }
      const sp = bumpStreak(prev);
      nextStreak = sp.streakDays;
      return {
        ...prev,
        ...sp,
        xp: prev.xp + 15,
        checkedInDates: [...prev.checkedInDates, today],
      };
    });
    return { alreadyDone, streakDays: nextStreak };
  }, []);

  const awardQuickXp = useCallback((amount: number) => {
    if (amount <= 0) return;
    setState((prev) => ({
      ...prev,
      ...bumpStreak(prev),
      xp: prev.xp + amount,
    }));
  }, []);

  const setDailyGoalMinutes = useCallback((mins: number) => {
    setState((prev) => ({ ...prev, dailyGoalMinutes: Math.max(5, Math.min(120, mins)) }));
  }, []);

  const markLessonOpened = useCallback((lessonId: string) => {
    setState((prev) => {
      const existing = prev.lessonProgress[lessonId] ?? makeDefaultProgress(lessonId);
      return {
        ...prev,
        lastLessonId: lessonId,
        lessonProgress: {
          ...prev.lessonProgress,
          [lessonId]: { ...existing, lastOpenedAt: Date.now() },
        },
      };
    });
  }, []);

  const addStudySeconds = useCallback((lessonId: string, seconds: number) => {
    if (seconds <= 0) return;
    setState((prev) => {
      const today = getTodayKey();
      const prevMins = prev.dailyMinutesByDate[today] ?? 0;
      const existing = prev.lessonProgress[lessonId] ?? makeDefaultProgress(lessonId);
      const streakPatch = prevMins + seconds / 60 >= 0.5 ? bumpStreak(prev) : {};
      return {
        ...prev,
        ...streakPatch,
        dailyMinutesByDate: {
          ...prev.dailyMinutesByDate,
          [today]: Number((prevMins + seconds / 60).toFixed(2)),
        },
        lessonProgress: {
          ...prev.lessonProgress,
          [lessonId]: {
            ...existing,
            timeSpentSec: existing.timeSpentSec + seconds,
          },
        },
      };
    });
  }, []);

  const markInputCompleted = useCallback((lessonId: string) => {
    setState((prev) => {
      const today = getTodayKey();
      const habits = prev.dailyHabits.date === today ? prev.dailyHabits : makeEmptyHabits(today);
      const existing = prev.lessonProgress[lessonId] ?? makeDefaultProgress(lessonId);
      const xpGain = existing.inputCompleted ? 0 : 15;
      return {
        ...prev,
        ...bumpStreak(prev),
        xp: prev.xp + xpGain,
        dailyHabits: { ...habits, inputDone: true },
        lessonProgress: {
          ...prev.lessonProgress,
          [lessonId]: { ...existing, inputCompleted: true, lastOpenedAt: Date.now() },
        },
      };
    });
  }, []);

  const saveClozeProgress = useCallback(
    (lessonId: string, score: number, answers: Record<number, string>) => {
      setState((prev) => {
        const today = getTodayKey();
        const habits = prev.dailyHabits.date === today ? prev.dailyHabits : makeEmptyHabits(today);
        const existing = prev.lessonProgress[lessonId] ?? makeDefaultProgress(lessonId);
        const bestScore = Math.max(existing.clozeScore ?? 0, score);
        const xpGain = existing.clozeScore === null ? 25 : score > existing.clozeScore ? 10 : 5;
        return {
          ...prev,
          ...bumpStreak(prev),
          xp: prev.xp + xpGain,
          dailyHabits: { ...habits, recallDone: true },
          lessonProgress: {
            ...prev.lessonProgress,
            [lessonId]: {
              ...existing,
              clozeScore: bestScore,
              clozeAnswers: answers,
              lastOpenedAt: Date.now(),
            },
          },
        };
      });
    },
    []
  );

  const markDictationSentence = useCallback(
    (lessonId: string, sentenceId: string, score: number, totalSentences: number) => {
      setState((prev) => {
        const today = getTodayKey();
        const habits = prev.dailyHabits.date === today ? prev.dailyHabits : makeEmptyHabits(today);
        const existing = prev.lessonProgress[lessonId] ?? makeDefaultProgress(lessonId);
        const already = existing.dictationCompletedSentenceIds.includes(sentenceId);
        const nextCompleted = already
          ? existing.dictationCompletedSentenceIds
          : [...existing.dictationCompletedSentenceIds, sentenceId];
        const ratio = Math.min(100, Math.round((nextCompleted.length / Math.max(1, totalSentences)) * 100));
        const blendedScore = Math.max(
          existing.dictationScore ?? 0,
          Math.round((ratio * 0.6) + (score * 0.4))
        );
        return {
          ...prev,
          ...bumpStreak(prev),
          xp: prev.xp + (already ? 2 : 10),
          dailyHabits: { ...habits, recallDone: true },
          lessonProgress: {
            ...prev.lessonProgress,
            [lessonId]: {
              ...existing,
              dictationCompletedSentenceIds: nextCompleted,
              dictationScore: blendedScore,
              lastOpenedAt: Date.now(),
            },
          },
        };
      });
    },
    []
  );

  const markShadowingSentence = useCallback(
    (lessonId: string, sentenceId: string, score: number) => {
      setState((prev) => {
        const today = getTodayKey();
        const habits = prev.dailyHabits.date === today ? prev.dailyHabits : makeEmptyHabits(today);
        const existing = prev.lessonProgress[lessonId] ?? makeDefaultProgress(lessonId);
        const already = existing.shadowingCompletedSentenceIds.includes(sentenceId);
        const nextCompleted = already
          ? existing.shadowingCompletedSentenceIds
          : [...existing.shadowingCompletedSentenceIds, sentenceId];
        const nextScore = Math.max(existing.shadowingScore ?? 0, score);
        return {
          ...prev,
          ...bumpStreak(prev),
          xp: prev.xp + (already ? 3 : 12),
          dailyHabits: { ...habits, shadowingDone: true },
          lessonProgress: {
            ...prev.lessonProgress,
            [lessonId]: {
              ...existing,
              shadowingCompletedSentenceIds: nextCompleted,
              shadowingScore: nextScore,
              lastOpenedAt: Date.now(),
            },
          },
        };
      });
    },
    []
  );

  const recordWeakWords = useCallback((words: string[], sentence?: string, lessonId?: string) => {
    if (words.length === 0) return;
    setState((prev) => {
      const next = { ...prev.weakWordsMap };
      const now = Date.now();
      for (const raw of words) {
        const w = raw.toLowerCase().trim();
        if (w.length < 2) continue;
        const cur = next[w];
        next[w] = {
          word: w,
          missCount: (cur?.missCount ?? 0) + 1,
          lastMissedAt: now,
          sampleSentence: sentence || cur?.sampleSentence,
          lessonId: lessonId || cur?.lessonId,
        };
      }
      return { ...prev, weakWordsMap: next };
    });
  }, []);

  const hasSrsCard = useCallback(
    (phrase: string) => {
      const norm = phrase.toLowerCase().trim();
      return state.srsCards.some((c) => c.frontText.toLowerCase().trim() === norm);
    },
    [state.srsCards]
  );

  const addSrsCard = useCallback((input: AddCardInput) => {
    const norm = input.frontText.toLowerCase().trim();
    if (!norm) return false;
    let added = false;
    setState((prev) => {
      if (prev.srsCards.some((c) => c.frontText.toLowerCase().trim() === norm)) {
        return prev;
      }
      added = true;
      const card = createSrsCard(input);
      const nextProgress = { ...prev.lessonProgress };
      if (input.lessonId) {
        const existing = nextProgress[input.lessonId] ?? makeDefaultProgress(input.lessonId);
        nextProgress[input.lessonId] = {
          ...existing,
          srsAddedCount: existing.srsAddedCount + 1,
        };
      }
      return {
        ...prev,
        xp: prev.xp + 5,
        srsCards: [card, ...prev.srsCards],
        lessonProgress: nextProgress,
      };
    });
    return added;
  }, []);

  const addSrsCardsBulk = useCallback((inputs: AddCardInput[]) => {
    let count = 0;
    setState((prev) => {
      const existingSet = new Set(prev.srsCards.map((c) => c.frontText.toLowerCase().trim()));
      const newCards: SrsCard[] = [];
      for (const inp of inputs) {
        const norm = inp.frontText.toLowerCase().trim();
        if (!norm || existingSet.has(norm)) continue;
        existingSet.add(norm);
        newCards.push(createSrsCard(inp));
      }
      if (newCards.length === 0) return prev;
      count = newCards.length;
      const nextProgress = { ...prev.lessonProgress };
      for (const nc of newCards) {
        if (nc.lessonId) {
          const ex = nextProgress[nc.lessonId] ?? makeDefaultProgress(nc.lessonId);
          nextProgress[nc.lessonId] = { ...ex, srsAddedCount: ex.srsAddedCount + 1 };
        }
      }
      return {
        ...prev,
        xp: prev.xp + newCards.length * 4,
        srsCards: [...newCards, ...prev.srsCards],
        lessonProgress: nextProgress,
      };
    });
    return count;
  }, []);

  const submitSrsReview = useCallback((cardId: string, quality: ReviewQuality) => {
    setState((prev) => {
      const today = getTodayKey();
      const habits = prev.dailyHabits.date === today ? prev.dailyHabits : makeEmptyHabits(today);
      return {
        ...prev,
        ...bumpStreak(prev),
        xp: prev.xp + (quality >= 4 ? 8 : 4),
        dailyHabits: { ...habits, srsDone: true },
        srsCards: prev.srsCards.map((c) => (c.id === cardId ? reviewCard(c, quality) : c)),
      };
    });
  }, []);

  const deleteSrsCard = useCallback((cardId: string) => {
    setState((prev) => ({
      ...prev,
      srsCards: prev.srsCards.filter((c) => c.id !== cardId),
    }));
  }, []);

  const updateDictationPrefs = useCallback((patch: Partial<UserState['dictationPrefs']>) => {
    setState((prev) => ({
      ...prev,
      dictationPrefs: { ...prev.dictationPrefs, ...patch },
    }));
  }, []);

  const exportStateJson = useCallback(
    (options?: { includeMedia?: boolean }) => {
      const includeMedia = options?.includeMedia !== false;
      const stripDataUrl = (bg: CardBackgroundConfig | null) =>
        bg && bg.imageDataUrl.startsWith('data:') ? null : bg;

      const filteredPerCard: Record<string, CardBackgroundConfig> = {};
      if (includeMedia) {
        Object.assign(filteredPerCard, state.cardPrefs.perCardBackgrounds);
      } else {
        for (const [k, v] of Object.entries(state.cardPrefs.perCardBackgrounds)) {
          if (!v.imageDataUrl.startsWith('data:')) {
            filteredPerCard[k] = v;
          }
        }
      }

      const dataToExport: UserState = includeMedia
        ? state
        : {
            ...state,
            profile: { ...state.profile, avatarDataUrl: null },
            sidebarTheme: { ...state.sidebarTheme, imageDataUrl: null },
            pageBackground: { ...state.pageBackground, imageDataUrl: null },
            cardPrefs: {
              ...state.cardPrefs,
              globalBackground: stripDataUrl(state.cardPrefs.globalBackground),
              perCardBackgrounds: filteredPerCard,
            },
          };

      const envelope: SonaBackupEnvelope = {
        schema: 'sona-account-backup-v1',
        app: 'Sona Studio',
        exportedAt: new Date().toISOString(),
        summary: {
          profileName: state.profile.name,
          xp: state.xp,
          streakDays: state.streakDays,
          lessonsTouched: Object.keys(state.lessonProgress).length,
          srsCardsCount: state.srsCards.length,
          readingsCompleted: state.completedReadingIds.length,
          writingsCount: Object.keys(state.writingEntries).length,
        },
        data: dataToExport,
      };
      return JSON.stringify(envelope, null, 2);
    },
    [state]
  );

  const importStateJson = useCallback(
    (jsonStr: string, mode: ImportMode = 'replace'): ImportResult => {
      try {
        const parsed = JSON.parse(jsonStr) as unknown;
        if (!isPlainObject(parsed)) {
          return { ok: false, error: 'Nội dung file JSON không hợp lệ.' };
        }
        const rawPayload =
          parsed.schema === 'sona-account-backup-v1' && isPlainObject(parsed.data)
            ? (parsed.data as Partial<UserState>)
            : (parsed as Partial<UserState>);

        if (
          !Array.isArray(rawPayload.srsCards) ||
          typeof rawPayload.xp !== 'number' ||
          !Number.isFinite(rawPayload.xp) ||
          rawPayload.xp < 0
        ) {
          return {
            ok: false,
            error: 'File JSON không đúng định dạng sao lưu Sona (thiếu srsCards hoặc xp hợp lệ).',
          };
        }

        const sanitized = sanitizeUserState(rawPayload);
        const nextState = mode === 'merge' ? mergeUserStates(state, sanitized) : sanitized;
        setState(nextState);
        return {
          ok: true,
          summary: {
            mode,
            srsCardsCount: nextState.srsCards.length,
            lessonsTouched: Object.keys(nextState.lessonProgress).length,
            writingsCount: Object.keys(nextState.writingEntries).length,
            xp: nextState.xp,
          },
        };
      } catch {
        return { ok: false, error: 'Không thể đọc file JSON (cú pháp bị lỗi).' };
      }
    },
    [state]
  );

  const getLessonProgress = useCallback(
    (lessonId: string) => state.lessonProgress[lessonId],
    [state.lessonProgress]
  );

  const saveReadingResult = useCallback((passageId: string, score: number) => {
    setState((prev) => {
      const today = getTodayKey();
      const habits = prev.dailyHabits.date === today ? prev.dailyHabits : makeEmptyHabits(today);
      const already = prev.completedReadingIds.includes(passageId);
      const prevScore = prev.readingScores[passageId] ?? 0;
      const xpGain = already ? (score > prevScore ? 10 : 4) : 20;
      return {
        ...prev,
        ...bumpStreak(prev),
        xp: prev.xp + xpGain,
        dailyHabits: { ...habits, readingDone: true },
        completedReadingIds: already ? prev.completedReadingIds : [...prev.completedReadingIds, passageId],
        readingScores: {
          ...prev.readingScores,
          [passageId]: Math.max(prevScore, score),
        },
      };
    });
  }, []);

  const savePracticeResult = useCallback(
    (unitNum: number, kind: 'grammar' | 'wordOrder' | 'errorFix', score: number) => {
      setState((prev) => {
        const today = getTodayKey();
        const habits = prev.dailyHabits.date === today ? prev.dailyHabits : makeEmptyHabits(today);
        const cur = prev.completedPracticeUnits[unitNum] ?? {};
        const prevScore = cur[kind] ?? 0;
        const xpGain = cur[kind] === undefined ? 15 : score > prevScore ? 8 : 3;
        return {
          ...prev,
          ...bumpStreak(prev),
          xp: prev.xp + xpGain,
          dailyHabits: { ...habits, writingDone: true },
          completedPracticeUnits: {
            ...prev.completedPracticeUnits,
            [unitNum]: {
              ...cur,
              [kind]: Math.max(prevScore, score),
            },
          },
        };
      });
    },
    []
  );

  const saveWritingEntry = useCallback((entry: WritingEntry) => {
    setState((prev) => {
      const today = getTodayKey();
      const habits = prev.dailyHabits.date === today ? prev.dailyHabits : makeEmptyHabits(today);
      const existed = Boolean(prev.writingEntries[entry.promptId]);
      const substantial = entry.wordCount >= 15;
      const xpGain = !substantial ? 0 : existed ? 5 : 25;
      return {
        ...prev,
        ...(substantial ? bumpStreak(prev) : {}),
        xp: prev.xp + xpGain,
        dailyHabits: substantial ? { ...habits, writingDone: true } : habits,
        writingEntries: {
          ...prev.writingEntries,
          [entry.promptId]: entry,
        },
      };
    });
  }, []);

  const deleteWritingEntry = useCallback((promptId: string) => {
    setState((prev) => {
      const next = { ...prev.writingEntries };
      delete next[promptId];
      return { ...prev, writingEntries: next };
    });
  }, []);

  const dueCards = useMemo(() => getDueCards(state.srsCards), [state.srsCards]);
  const todayMinutes = state.dailyMinutesByDate[getTodayKey()] ?? 0;

  const value = useMemo<LearningContextValue>(
    () => ({
      state,
      dueCards,
      todayMinutes,
      toggleTheme,
      updateProfile,
      updateSidebarTheme,
      updatePageBackground,
      updateCardPrefs,
      setCardGlobalBackground,
      setSingleCardBackground,
      clearAllCardBackgrounds,
      updateTypographyPrefs,
      updateLearningPrefs,
      checkInToday,
      awardQuickXp,
      setDailyGoalMinutes,
      markLessonOpened,
      addStudySeconds,
      markInputCompleted,
      saveClozeProgress,
      markDictationSentence,
      markShadowingSentence,
      recordWeakWords,
      addSrsCard,
      addSrsCardsBulk,
      hasSrsCard,
      submitSrsReview,
      deleteSrsCard,
      updateDictationPrefs,
      exportStateJson,
      importStateJson,
      getLessonProgress,
      saveReadingResult,
      savePracticeResult,
      saveWritingEntry,
      deleteWritingEntry,
    }),
    [
      state,
      dueCards,
      todayMinutes,
      toggleTheme,
      updateProfile,
      updateSidebarTheme,
      updatePageBackground,
      updateCardPrefs,
      setCardGlobalBackground,
      setSingleCardBackground,
      clearAllCardBackgrounds,
      updateTypographyPrefs,
      updateLearningPrefs,
      checkInToday,
      awardQuickXp,
      setDailyGoalMinutes,
      markLessonOpened,
      addStudySeconds,
      markInputCompleted,
      saveClozeProgress,
      markDictationSentence,
      markShadowingSentence,
      recordWeakWords,
      addSrsCard,
      addSrsCardsBulk,
      hasSrsCard,
      submitSrsReview,
      deleteSrsCard,
      updateDictationPrefs,
      exportStateJson,
      importStateJson,
      getLessonProgress,
      saveReadingResult,
      savePracticeResult,
      saveWritingEntry,
      deleteWritingEntry,
    ]
  );

  return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>;
};

export function useLearningStore(): LearningContextValue {
  const ctx = useContext(LearningContext);
  if (!ctx) throw new Error('useLearningStore must be used inside LearningProvider');
  return ctx;
}
