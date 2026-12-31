export type TrackId = 'basic' | 'intermediate' | 'a1' | 'voa';

export type CefrLevel = 'A1' | 'A2' | 'B1';

export type AudioType = 'mp3' | 'tts';

export type NavTab =
  | 'dashboard'
  | 'library'
  | 'reading'
  | 'articles'
  | 'grammar'
  | 'writing'
  | 'srs'
  | 'progress'
  | 'profile'
  | 'customize'
  | 'backup';

export type StudioTab = 'input' | 'recall' | 'shadowing' | 'srs';

export interface KeyPhrase {
  id: string;
  phrase: string;
  pos?: string;
  definitionEn?: string;
  meaningVi?: string;
  exampleSentence?: string;
  startSec?: number;
  endSec?: number;
}

export interface Sentence {
  id: string;
  speaker?: string;
  text: string;
  startSec: number;
  endSec: number;
  keyPhrases?: string[];
}

export interface ClozePart {
  type: 'text' | 'blank';
  value?: string;
  blankId?: number;
  answer?: string;
  hint?: string;
  startSec?: number;
  endSec?: number;
}

export interface ClozeLine {
  id: string;
  speaker?: string;
  parts: ClozePart[];
}

export interface PronunciationTip {
  title: string;
  slow?: string;
  fast?: string;
  note?: string;
}

export interface Lesson {
  id: string;
  track: TrackId;
  order: number;
  title: string;
  subtitle?: string;
  cefr: CefrLevel;
  audioType: AudioType;
  audioUrl?: string;
  durationSec: number;
  tags: string[];
  topics?: string[];
  goals?: string[];
  learningStrategy?: string;
  pronunciationTip?: PronunciationTip;
  hasCloze: boolean;
  clozeLines?: ClozeLine[];
  sentences: Sentence[];
  keyPhrases: KeyPhrase[];
}

export interface OfflineDictEntry {
  word: string;
  pos?: string;
  definition: string;
  example?: string;
}

export type SrsSource = 'lesson' | 'mistake' | 'lookup' | 'custom';

export interface SrsCard {
  id: string;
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
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: number; // epoch ms
  lastReviewedAt?: number;
  lapses: number;
  source: SrsSource;
  createdAt: number;
}

export interface LessonProgress {
  lessonId: string;
  inputCompleted: boolean;
  clozeScore: number | null; // 0..100
  clozeAnswers?: Record<number, string>;
  dictationScore: number | null; // 0..100
  dictationCompletedSentenceIds: string[];
  shadowingScore: number | null; // 0..100
  shadowingCompletedSentenceIds: string[];
  srsAddedCount: number;
  lastOpenedAt: number;
  timeSpentSec: number;
}

export interface WeakWordStat {
  word: string;
  missCount: number;
  lastMissedAt: number;
  sampleSentence?: string;
  lessonId?: string;
}

export interface DailyHabits {
  date: string; // YYYY-MM-DD
  inputDone: boolean;
  recallDone: boolean;
  shadowingDone: boolean;
  srsDone: boolean;
  readingDone?: boolean;
  writingDone?: boolean;
}

export interface ReadingQuestion {
  id: string;
  type: 'tf' | 'mcq';
  prompt: string;
  options: string[];
  answerIndex: number;
}

export interface ReadingPassage {
  id: string;
  kind: 'reading' | 'story';
  unit: number;
  lessonId: string;
  title: string;
  subtitle: string;
  cefr: CefrLevel;
  paragraphs: string[];
  questions: ReadingQuestion[];
}

export interface GrammarPracticeItem {
  id: string;
  sentence: string;
  options: string[];
  answer: string;
}

export interface WordOrderItem {
  id: string;
  tokens: string[];
  answer: string;
}

export interface ErrorFixItem {
  id: string;
  wrongSentence: string;
  answer: string;
}

export interface A1WritingPrompt {
  id: string;
  unit: number;
  lessonId: string;
  title: string;
  modelParagraph: string;
  sentenceFrames: string[];
  checklist: string[];
  minWords: number;
}

export interface A1UnitReadWrite {
  unit: number;
  lessonId: string;
  title: string;
  grammarSummary: {
    title: string;
    points: string[];
  };
  mainReading: ReadingPassage;
  story: ReadingPassage;
  practice: {
    fillGrammar: GrammarPracticeItem[];
    wordOrder: WordOrderItem[];
    errorCorrection: ErrorFixItem[];
  };
  writingPrompt: A1WritingPrompt;
}

export interface WritingEntry {
  id: string;
  promptId: string;
  title: string;
  content: string;
  wordCount: number;
  usedPhrases: string[];
  updatedAt: number;
  lessonId?: string;
}

export interface UserProfile {
  name: string;
  title: string;
  avatarDataUrl: string | null;
}

export interface SidebarTheme {
  imageDataUrl: string | null;
  overlayOpacity: number; // 0.25..0.85
  blurPx: number; // 0..12
}

export interface PageBackgroundTheme {
  imageDataUrl: string | null;
  overlayOpacity: number; // 0.55..0.92 (keeps reading cards crystal clear)
  blurPx: number; // 0..14
}

export type AccentPaletteId = 'pine' | 'indigo' | 'terracotta' | 'slate' | 'olive';
export type CardLayoutMode = 'grid' | 'list' | 'compact';
export type CardSurfaceStyle = 'solid' | 'warm' | 'outline' | 'glass';
export type CardRadiusSize = 'sm' | 'md' | 'lg';
export type CardHeaderStyle = 'band' | 'accent' | 'stripe' | 'minimal';
export type ReadingFontSize = 'sm' | 'md' | 'lg' | 'xl';
export type ReadingFontFamily = 'sans' | 'serif';
export type ReadingLineHeight = 'normal' | 'relaxed';
export type TtsAccent = 'en-US' | 'en-GB' | 'en-AU';
export type SrsFrontMode = 'audio-only' | 'cloze-sentence';

export interface CardBackgroundConfig {
  imageDataUrl: string;
  overlayOpacity: number; // 0.35..0.85
  blurPx: number; // 0..8
  customLabel?: string;
}

export interface CardAppearancePrefs {
  layout: CardLayoutMode;
  surface: CardSurfaceStyle;
  radius: CardRadiusSize;
  headerStyle: CardHeaderStyle;
  showPillars: boolean;
  showProgressBar: boolean;
  showSubtitle: boolean;
  showCefrBadge: boolean;
  itemsPerPage: 8 | 12 | 16 | 24;
  globalBackground: CardBackgroundConfig | null;
  perCardBackgrounds: Record<string, CardBackgroundConfig>;
}

export interface TypographyPrefs {
  accent: AccentPaletteId;
  fontSize: ReadingFontSize;
  fontFamily: ReadingFontFamily;
  lineHeight: ReadingLineHeight;
  warmPaperReader: boolean;
  reduceMotion: boolean;
}

export interface LearningPrefs {
  ttsAccent: TtsAccent;
  seekStepSec: 2 | 3 | 5;
  sentenceRepeatCount: 1 | 2 | 3;
  echoPauseSec: 1 | 2 | 3;
  srsFrontMode: SrsFrontMode;
  srsSessionLimit: 0 | 10 | 20 | 30;
  srsSoundFx: boolean;
}

export interface UserState {
  version: number;
  theme: 'light' | 'dark';
  profile: UserProfile;
  sidebarTheme: SidebarTheme;
  pageBackground: PageBackgroundTheme;
  cardPrefs: CardAppearancePrefs;
  typographyPrefs: TypographyPrefs;
  learningPrefs: LearningPrefs;
  checkedInDates: string[];
  dailyGoalMinutes: number;
  streakDays: number;
  lastStudyDate: string | null;
  dailyMinutesByDate: Record<string, number>;
  dailyHabits: DailyHabits;
  xp: number;
  lastLessonId: string | null;
  srsCards: SrsCard[];
  lessonProgress: Record<string, LessonProgress>;
  weakWordsMap: Record<string, WeakWordStat>;
  completedReadingIds: string[];
  readingScores: Record<string, number>;
  completedPracticeUnits: Record<number, { grammar?: number; wordOrder?: number; errorFix?: number }>;
  writingEntries: Record<string, WritingEntry>;
  dictationPrefs: {
    showWordMask: boolean;
    autoPlayNext: boolean;
    playbackRate: number;
  };
}

export type ImportMode = 'replace' | 'merge';

export interface SonaBackupEnvelope {
  schema: 'sona-account-backup-v1';
  app: 'Sona Studio';
  exportedAt: string;
  summary: {
    profileName: string;
    xp: number;
    streakDays: number;
    lessonsTouched: number;
    srsCardsCount: number;
    readingsCompleted: number;
    writingsCount: number;
  };
  data: UserState;
}

export interface ImportResult {
  ok: boolean;
  error?: string;
  summary?: {
    mode: ImportMode;
    srsCardsCount: number;
    lessonsTouched: number;
    writingsCount: number;
    xp: number;
  };
}
