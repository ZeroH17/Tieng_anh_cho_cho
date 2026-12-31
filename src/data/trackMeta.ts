import type { TrackId } from '../types/learning';

export interface TrackMeta {
  id: TrackId;
  name: string;
  shortName: string;
  description: string;
  cefrRange: string;
  count: number;
  audioBadge: string;
  gradient: string;
  accentBg: string;
  accentText: string;
  borderHover: string;
}

export const TOTAL_LESSONS_COUNT = 112;

export const DEFAULT_FIRST_LESSON = {
  id: 'basic-01',
  title: 'Actors',
} as const;

export const SEED_BASIC01_PHRASES = [
  {
    id: 'basic-01-kp-1',
    phrase: 'Being an actor',
    exampleSentence: 'Being an actor must be great.',
    lessonId: 'basic-01',
    audioUrl: '/audio/basic/basic-01.mp3',
    startSec: 4.6,
    endSec: 6.86,
  },
  {
    id: 'basic-01-kp-2',
    phrase: 'In front of',
    exampleSentence: "I'd love to have the confidence to act in front of people.",
    lessonId: 'basic-01',
    audioUrl: '/audio/basic/basic-01.mp3',
    startSec: 9.88,
    endSec: 13.48,
  },
  {
    id: 'basic-01-kp-3',
    phrase: 'At the theater',
    exampleSentence: 'Being a member of the audience at the theater is great, but acting on stages is better.',
    lessonId: 'basic-01',
    audioUrl: '/audio/basic/basic-01.mp3',
    startSec: 14.64,
    endSec: 20.34,
  },
  {
    id: 'basic-01-kp-4',
    phrase: 'Acting on stages',
    exampleSentence: 'Being a member of the audience at the theater is great, but acting on stages is better.',
    lessonId: 'basic-01',
    audioUrl: '/audio/basic/basic-01.mp3',
    startSec: 14.64,
    endSec: 20.34,
  },
] as const;

export const TRACK_META: Record<TrackId, TrackMeta> = {
  basic: {
    id: 'basic',
    name: 'Luyện Nghe Đoạn Ngắn — Cơ Bản',
    shortName: 'Nghe Cơ bản',
    description: '24 bài nghe ngắn (~1 phút) giọng bản xứ về chủ đề gần gũi (Diễn viên, Động vật, Ước mơ...) — luyện điền từ và chép từng câu.',
    cefrRange: 'A1–A2',
    count: 24,
    audioBadge: 'MP3 Bản xứ',
    gradient: 'from-[#0F4C45] to-[#115E59]',
    accentBg: 'bg-teal-50 dark:bg-teal-950/60',
    accentText: 'text-teal-800 dark:text-teal-300',
    borderHover: 'hover:border-teal-500/70',
  },
  intermediate: {
    id: 'intermediate',
    name: 'Hội Thoại Đời Sống — Trung Cấp',
    shortName: 'Hội thoại Trung cấp',
    description: '24 cuộc hội thoại 2 người giọng bản xứ tốc độ tự nhiên — rèn nghe nối âm, nuốt âm và phản xạ nghe hiểu B1.',
    cefrRange: 'A2–B1',
    count: 24,
    audioBadge: 'MP3 Bản xứ',
    gradient: 'from-[#1E293B] to-[#334155]',
    accentBg: 'bg-slate-100 dark:bg-slate-800',
    accentText: 'text-slate-700 dark:text-slate-200',
    borderHover: 'hover:border-slate-400',
  },
  a1: {
    id: 'a1',
    name: 'Tiếng Anh Nền Tảng — Từ Con Số 0',
    shortName: 'Nền tảng A1',
    description: '12 chủ điểm cơ bản nhất cho người mất gốc: hội thoại ngắn, đọc hiểu, truyện Room 7, ngữ pháp và bài viết có khung mẫu.',
    cefrRange: 'A1',
    count: 12,
    audioBadge: 'AI Voice',
    gradient: 'from-[#9A5B13] to-[#B4690E]',
    accentBg: 'bg-amber-50 dark:bg-amber-950/50',
    accentText: 'text-amber-800 dark:text-amber-300',
    borderHover: 'hover:border-amber-500/70',
  },
  voa: {
    id: 'voa',
    name: 'Hội Thoại Theo Truyện — Giao Tiếp Hằng Ngày',
    shortName: 'Hội thoại 52 tập',
    description: '52 tập hội thoại liền mạch theo tình huống thực tế (chào hỏi, đi làm, mua sắm...) — kèm hướng dẫn phát âm Chậm/Nhanh.',
    cefrRange: 'A1–A2',
    count: 52,
    audioBadge: 'AI Voice',
    gradient: 'from-[#8C3723] to-[#B34329]',
    accentBg: 'bg-orange-50 dark:bg-orange-950/50',
    accentText: 'text-orange-800 dark:text-orange-300',
    borderHover: 'hover:border-orange-500/70',
  },
};
