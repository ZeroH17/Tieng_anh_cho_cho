import type { OfflineDictEntry } from '../types/learning';

let offlineDictPromise: Promise<Record<string, OfflineDictEntry>> | null = null;
let offlineViDictPromise: Promise<Record<string, string>> | null = null;

async function loadOfflineDict(): Promise<Record<string, OfflineDictEntry>> {
  if (!offlineDictPromise) {
    offlineDictPromise = import('../data/dictionary-offline.json').then(
      (mod) => mod.default as Record<string, OfflineDictEntry>
    );
  }
  return offlineDictPromise;
}

async function loadOfflineViDict(): Promise<Record<string, string>> {
  if (!offlineViDictPromise) {
    offlineViDictPromise = import('../data/dictionary-vi-offline.json').then(
      (mod) => mod.default as Record<string, string>
    );
  }
  return offlineViDictPromise;
}

export const POS_VI_MAP: Record<string, string> = {
  noun: 'Danh từ',
  verb: 'Động từ',
  adjective: 'Tính từ',
  adverb: 'Trạng từ',
  pronoun: 'Đại từ',
  preposition: 'Giới từ',
  conjunction: 'Liên từ',
  interjection: 'Thán từ',
  exclamation: 'Thán từ',
  auxiliary: 'Trợ động từ',
  'auxiliary verb': 'Trợ động từ',
  determiner: 'Từ hạn định',
  article: 'Mạo từ',
  numeral: 'Số từ',
  abbreviation: 'Từ viết tắt',
  phrase: 'Cụm từ',
};

export function translatePosToVi(pos?: string): string {
  if (!pos) return 'Từ vựng';
  return POS_VI_MAP[pos.toLowerCase().trim()] || pos;
}

export interface ViByPosGroup {
  pos: string;
  posVi: string;
  terms: string[];
}

export interface DictionaryResult {
  word: string;
  meaningVi?: string;
  viByPos?: ViByPosGroup[];
  ipa?: string;
  audioUrl?: string;
  meanings: {
    partOfSpeech: string;
    partOfSpeechVi?: string;
    definition: string;
    example?: string;
  }[];
  source: 'offline' | 'online' | 'fallback';
}

const OLD_CACHE_KEY = 'parroflow_dict_cache_v1';
const CACHE_KEY = 'parroflow_dict_cache_v2';
let memoryCache: Record<string, DictionaryResult> | null = null;
const sentenceCache = new Map<string, string>();

function getCache(): Record<string, DictionaryResult> {
  if (memoryCache) return memoryCache;
  try {
    localStorage.removeItem(OLD_CACHE_KEY);
    const raw = localStorage.getItem(CACHE_KEY);
    memoryCache = raw ? (JSON.parse(raw) as Record<string, DictionaryResult>) : {};
  } catch {
    memoryCache = {};
  }
  return memoryCache;
}

function saveCache(word: string, result: DictionaryResult): void {
  const cache = getCache();
  cache[word] = result;
  try {
    const keys = Object.keys(cache);
    if (keys.length > 350) {
      delete cache[keys[0]];
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

export async function lookupOffline(word: string): Promise<DictionaryResult | null> {
  const key = word.toLowerCase().trim();
  if (!key) return null;
  const [offlineDict, offlineViDict] = await Promise.all([
    loadOfflineDict(),
    loadOfflineViDict(),
  ]);
  const entry = offlineDict[key];
  const vi = offlineViDict[key];
  if (!entry && !vi) return null;
  return {
    word: entry?.word || key,
    meaningVi: vi,
    meanings: entry
      ? [
          {
            partOfSpeech: entry.pos || 'word',
            partOfSpeechVi: translatePosToVi(entry.pos),
            definition: entry.definition,
            example: entry.example,
          },
        ]
      : [],
    source: 'offline',
  };
}

async function fetchOnlineViMeaning(
  word: string
): Promise<{ meaningVi?: string; viByPos: ViByPosGroup[] }> {
  // Primary: Google Translate GTX (supports CORS * and returns grouped bilingual POS meanings)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&dt=bd&q=${encodeURIComponent(
      word
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as [
        Array<[string, ...unknown[]]>,
        Array<[string, string[], ...unknown[]]> | null,
      ];
      const primary = data?.[0]
        ?.map((seg) => seg?.[0] || '')
        .join('')
        .trim();

      const viByPos: ViByPosGroup[] = [];
      if (Array.isArray(data?.[1])) {
        for (const group of data[1].slice(0, 3)) {
          const pos = String(group?.[0] || '').trim();
          const terms = Array.isArray(group?.[1])
            ? group[1].filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 4)
            : [];
          if (pos && terms.length > 0) {
            viByPos.push({ pos, posVi: translatePosToVi(pos), terms });
          }
        }
      }

      if (primary && primary.toLowerCase() !== word.toLowerCase()) {
        return { meaningVi: primary, viByPos };
      }
      if (viByPos.length > 0) {
        return { meaningVi: viByPos[0].terms.slice(0, 2).join(', '), viByPos };
      }
    }
  } catch {
    // fallback below
  }

  // Fallback: MyMemory EN→VI
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=en|vi`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        responseData?: { translatedText?: string };
      };
      const tr = json.responseData?.translatedText?.trim();
      if (tr && tr.toLowerCase() !== word.toLowerCase()) {
        return { meaningVi: tr, viByPos: [] };
      }
    }
  } catch {
    // graceful offline fallback
  }

  return { viByPos: [] };
}

async function fetchOnlineEnDetails(word: string): Promise<{
  word?: string;
  ipa?: string;
  audioUrl?: string;
  meanings: DictionaryResult['meanings'];
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as Array<{
        word: string;
        phonetic?: string;
        phonetics?: Array<{ text?: string; audio?: string }>;
        meanings?: Array<{
          partOfSpeech: string;
          definitions: Array<{ definition: string; example?: string }>;
        }>;
      }>;
      const first = json[0];
      if (first) {
        const ipa =
          first.phonetic || first.phonetics?.find((p) => p.text)?.text || undefined;
        const audioUrl =
          first.phonetics?.find((p) => p.audio && p.audio.length > 0)?.audio || undefined;
        const meanings = (first.meanings || [])
          .slice(0, 2)
          .map((m) => ({
            partOfSpeech: m.partOfSpeech,
            partOfSpeechVi: translatePosToVi(m.partOfSpeech),
            definition: m.definitions[0]?.definition || '',
            example: m.definitions[0]?.example,
          }))
          .filter((m) => m.definition);
        return { word: first.word || word, ipa, audioUrl, meanings };
      }
    }
  } catch {
    // graceful offline fallback
  }
  return { meanings: [] };
}

export async function translateSentenceVi(sentence: string): Promise<string | null> {
  const clean = sentence.trim();
  if (!clean) return null;
  const cached = sentenceCache.get(clean);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=${encodeURIComponent(
      clean
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as [Array<[string, ...unknown[]]>];
      const tr = data?.[0]
        ?.map((seg) => seg?.[0] || '')
        .join('')
        .trim();
      if (tr) {
        sentenceCache.set(clean, tr);
        return tr;
      }
    }
  } catch {
    // fallback below
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|vi`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as { responseData?: { translatedText?: string } };
      const tr = json.responseData?.translatedText?.trim();
      if (tr) {
        sentenceCache.set(clean, tr);
        return tr;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export async function lookupWord(rawWord: string): Promise<DictionaryResult> {
  const word = rawWord.toLowerCase().trim();
  if (!word) {
    return { word: '', meanings: [], source: 'fallback' };
  }

  const cache = getCache();
  if (cache[word]?.meaningVi) return cache[word];

  const [offline, onlineVi, onlineEn] = await Promise.all([
    lookupOffline(word),
    fetchOnlineViMeaning(word),
    fetchOnlineEnDetails(word),
  ]);

  // Prefer curated/offline Vietnamese meaning for common core words so polysemous words stay natural
  const meaningVi = offline?.meaningVi || onlineVi.meaningVi;
  const meanings =
    onlineEn.meanings.length > 0 ? onlineEn.meanings : offline?.meanings || [];

  const result: DictionaryResult = {
    word: onlineEn.word || offline?.word || word,
    meaningVi,
    viByPos: onlineVi.viByPos.length > 0 ? onlineVi.viByPos : undefined,
    ipa: onlineEn.ipa,
    audioUrl: onlineEn.audioUrl,
    meanings:
      meanings.length > 0 || meaningVi
        ? meanings
        : [
            {
              partOfSpeech: 'từ vựng',
              partOfSpeechVi: 'Từ vựng',
              definition:
                'Chưa tìm thấy định nghĩa — bạn vẫn có thể nghe phát âm và lưu từ này vào SRS để ôn tập!',
            },
          ],
    source: onlineEn.meanings.length > 0 || onlineVi.meaningVi ? 'online' : offline ? 'offline' : 'fallback',
  };

  if (result.meaningVi) {
    saveCache(word, result);
  }
  return result;
}
