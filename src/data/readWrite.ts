import rawA1RW from './reading-writing-a1.json';
import type { A1UnitReadWrite, ReadingPassage } from '../types/learning';

export const A1_READ_WRITE = rawA1RW as A1UnitReadWrite[];

export const A1_RW_BY_LESSON_ID: Record<string, A1UnitReadWrite> = Object.fromEntries(
  A1_READ_WRITE.map((u) => [u.lessonId, u])
);

export const A1_MAIN_READINGS: ReadingPassage[] = A1_READ_WRITE.map((u) => u.mainReading).filter(Boolean);

export const A1_STORY_EPISODES: ReadingPassage[] = A1_READ_WRITE.map((u) => u.story).filter(Boolean);
