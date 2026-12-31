import { ALL_LESSONS, TRACK_META } from '../data/lessons';
import { A1_MAIN_READINGS, A1_STORY_EPISODES } from '../data/readWrite';

export interface CustomizableCardEntry {
  id: string;
  title: string;
  group: string;
  badge: string;
}

export const CUSTOMIZABLE_CARDS_CATALOG: CustomizableCardEntry[] = [
  ...ALL_LESSONS.map((l) => ({
    id: l.id,
    title: l.title,
    group: 'Bài nghe / Đọc mở rộng',
    badge: `${TRACK_META[l.track].shortName} #${String(l.order).padStart(2, '0')}`,
  })),
  ...A1_STORY_EPISODES.map((p) => ({
    id: p.id,
    title: p.title,
    group: 'Truyện Room 7',
    badge: `Unit ${p.unit}`,
  })),
  ...A1_MAIN_READINGS.map((p) => ({
    id: p.id,
    title: p.title,
    group: 'Đọc hiểu A1',
    badge: `Unit ${p.unit}`,
  })),
];

export function findCardCatalogEntry(id: string): CustomizableCardEntry | undefined {
  return CUSTOMIZABLE_CARDS_CATALOG.find((c) => c.id === id);
}
