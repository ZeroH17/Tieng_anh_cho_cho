import basicRaw from './lessons-basic.json';
import interRaw from './lessons-intermediate.json';
import a1Raw from './lessons-a1.json';
import voaRaw from './lessons-voa.json';
import type { Lesson } from '../types/learning';

export { TRACK_META, TOTAL_LESSONS_COUNT, type TrackMeta } from './trackMeta';

export const BASIC_LESSONS = basicRaw as Lesson[];
export const INTERMEDIATE_LESSONS = interRaw as Lesson[];
export const A1_LESSONS = a1Raw as Lesson[];
export const VOA_LESSONS = voaRaw as Lesson[];

export const ALL_LESSONS: Lesson[] = [
  ...BASIC_LESSONS,
  ...INTERMEDIATE_LESSONS,
  ...A1_LESSONS,
  ...VOA_LESSONS,
];

export const LESSONS_BY_ID: Record<string, Lesson> = Object.fromEntries(
  ALL_LESSONS.map((l) => [l.id, l])
);

export function getLessonById(id: string | null | undefined): Lesson | undefined {
  if (!id) return undefined;
  return LESSONS_BY_ID[id];
}
