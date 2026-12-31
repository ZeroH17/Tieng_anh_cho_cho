import type { SrsCard } from '../types/learning';

export type ReviewQuality = 0 | 2 | 4 | 5;

const DAY_MS = 24 * 60 * 60 * 1000;

export function createSrsCard(params: {
  id?: string;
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
  source: SrsCard['source'];
}): SrsCard {
  const now = Date.now();
  return {
    id: params.id ?? `srs-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    frontText: params.frontText.trim(),
    meaningVi: params.meaningVi?.trim() || undefined,
    definitionEn: params.definitionEn?.trim() || undefined,
    ipa: params.ipa?.trim() || undefined,
    pos: params.pos?.trim() || undefined,
    exampleSentence: params.exampleSentence?.trim() || undefined,
    lessonId: params.lessonId,
    audioUrl: params.audioUrl,
    startSec: params.startSec,
    endSec: params.endSec,
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReviewAt: now, // due immediately so learner can review right away
    lapses: 0,
    source: params.source,
    createdAt: now,
  };
}

/**
 * Compute updated SuperMemo-2 (SM-2) schedule.
 * Quality mapping:
 *   0 = Quên (Again)
 *   2 = Khó (Hard)
 *   4 = Nhớ tốt (Good)
 *   5 = Quá dễ (Easy)
 */
export function computeNextSm2(card: SrsCard, quality: ReviewQuality): {
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
  nextReviewAt: number;
} {
  let { intervalDays, easeFactor, repetitions, lapses } = card;
  const now = Date.now();

  if (quality === 0) {
    // Again: reset streak
    repetitions = 0;
    intervalDays = 1;
    lapses += 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    // Short 10-minute re-queue feel by setting nextReviewAt to now + 10 min
    return {
      intervalDays: 0,
      easeFactor,
      repetitions,
      lapses,
      nextReviewAt: now + 10 * 60 * 1000,
    };
  }

  if (quality === 2) {
    // Hard
    if (repetitions === 0) {
      intervalDays = 1;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * 1.2));
    }
    easeFactor = Math.max(1.3, Number((easeFactor - 0.15).toFixed(2)));
  } else if (quality === 4) {
    // Good
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(2, Math.round(intervalDays * easeFactor));
    }
    repetitions += 1;
  } else if (quality === 5) {
    // Easy
    if (repetitions === 0) {
      intervalDays = 4;
    } else if (repetitions === 1) {
      intervalDays = 8;
    } else {
      intervalDays = Math.max(4, Math.round(intervalDays * easeFactor * 1.3));
    }
    repetitions += 1;
    easeFactor = Math.min(3.0, Number((easeFactor + 0.15).toFixed(2)));
  }

  return {
    intervalDays,
    easeFactor,
    repetitions,
    lapses,
    nextReviewAt: now + intervalDays * DAY_MS,
  };
}

export function reviewCard(card: SrsCard, quality: ReviewQuality): SrsCard {
  const next = computeNextSm2(card, quality);
  return {
    ...card,
    ...next,
    lastReviewedAt: Date.now(),
  };
}

export function previewNextInterval(card: SrsCard, quality: ReviewQuality): string {
  if (quality === 0) return '10 phút';
  const next = computeNextSm2(card, quality);
  return formatNextInterval(next.intervalDays);
}

export function isDue(card: SrsCard, now = Date.now()): boolean {
  return card.nextReviewAt <= now;
}

export function getDueCards(cards: SrsCard[]): SrsCard[] {
  const now = Date.now();
  return cards
    .filter((c) => isDue(c, now))
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}

export function formatNextInterval(days: number): string {
  if (days <= 0) return 'Hôm nay';
  if (days === 1) return '1 ngày';
  if (days < 7) return `${days} ngày`;
  if (days < 30) {
    const weeks = Math.round(days / 7);
    return `${weeks} tuần`;
  }
  const months = Math.round(days / 30);
  return `${months} tháng`;
}

export function getCardStage(card: SrsCard): 'new' | 'learning' | 'mastered' {
  if (card.repetitions === 0 && !card.lastReviewedAt) return 'new';
  if (card.intervalDays >= 14) return 'mastered';
  return 'learning';
}
