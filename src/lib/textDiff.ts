// Smart English normalization & diffing for Dictation (Active Recall) and Shadowing

const US_UK_EQUIVALENTS: Record<string, string> = {
  favourite: 'favorite',
  colour: 'color',
  colours: 'colors',
  theatre: 'theater',
  theatres: 'theaters',
  centre: 'center',
  centres: 'centers',
  programme: 'program',
  neighbour: 'neighbor',
  neighbours: 'neighbors',
  honour: 'honor',
  humour: 'humor',
  organise: 'organize',
  realise: 'realize',
  travelling: 'traveling',
  travelled: 'traveled',
  grey: 'gray',
  mum: 'mom',
  mums: 'moms',
  analyse: 'analyze',
  apologise: 'apologize',
  recognise: 'recognize',
  flavour: 'flavor',
  labour: 'labor',
  licence: 'license',
  practise: 'practice',
  cancelled: 'canceled',
  behaviour: 'behavior',
  behaviours: 'behaviors',
  glamour: 'glamor',
};

const CONTRACTION_EQUIV: Record<string, string> = {
  "i'm": 'i am',
  "you're": 'you are',
  "he's": 'he is',
  "she's": 'she is',
  "it's": 'it is',
  "we're": 'we are',
  "they're": 'they are',
  "isn't": 'is not',
  "aren't": 'are not',
  "wasn't": 'was not',
  "weren't": 'were not',
  "don't": 'do not',
  "doesn't": 'does not',
  "didn't": 'did not',
  "can't": 'cannot',
  "cannot": 'can not',
  "won't": 'will not',
  "wouldn't": 'would not',
  "shouldn't": 'should not',
  "couldn't": 'could not',
  "haven't": 'have not',
  "hasn't": 'has not',
  "i've": 'i have',
  "you've": 'you have',
  "we've": 'we have',
  "they've": 'they have',
  "i'll": 'i will',
  "you'll": 'you will',
  "he'll": 'he will',
  "she'll": 'she will',
  "we'll": 'we will',
  "they'll": 'they will',
  "i'd": 'i would',
  "you'd": 'you would',
  "he'd": 'he would',
  "she'd": 'she would',
  "we'd": 'we would',
  "they'd": 'they would',
  "that's": 'that is',
  "there's": 'there is',
  "what's": 'what is',
  "who's": 'who is',
  "where's": 'where is',
  "let's": 'let us',
  'gotta': 'got to',
  'wanna': 'want to',
  'gonna': 'going to',
};

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”"]/g, '')
    .replace(/\[.*?\]/g, ' ') // ignore stage notes like [Yeah.]
    .replace(/[^a-z0-9'\s\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeWord(word: string): string {
  let w = word
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
  if (US_UK_EQUIVALENTS[w]) {
    w = US_UK_EQUIVALENTS[w];
  }
  return w;
}

export function expandContractions(text: string): string {
  const words = normalizeText(text).split(' ').filter(Boolean);
  return words
    .map((w) => {
      const clean = normalizeWord(w);
      return CONTRACTION_EQUIV[clean] ?? clean;
    })
    .join(' ');
}

export function tokenizeDisplay(text: string): string[] {
  return text
    .replace(/\[.*?\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export type WordMatchStatus = 'correct' | 'close' | 'wrong' | 'missing' | 'pending';

export interface DiffWordResult {
  target: string;
  typed?: string;
  status: WordMatchStatus;
}

export interface DictationComparison {
  words: DiffWordResult[];
  accuracy: number; // 0..100
  correctCount: number;
  totalCount: number;
  missedWords: string[];
  isExactMatch: boolean;
}

/**
 * Exact/tolerant check for short Cloze fill-in-the-blank answers
 */
export function checkClozeAnswer(userInput: string, targetAnswer: string): 'correct' | 'close' | 'wrong' {
  const u = expandContractions(userInput);
  const t = expandContractions(targetAnswer);
  if (!u) return 'wrong';
  if (u === t) return 'correct';
  const dist = levenshtein(u, t);
  const maxLen = Math.max(u.length, t.length);
  if (maxLen >= 4 && dist <= 1) return 'close';
  if (maxLen >= 8 && dist <= 2) return 'close';
  return 'wrong';
}

/**
 * Sequence-aligned word-by-word comparison for Parroto Dictation & Shadowing
 */
export function compareWords(
  userInput: string,
  targetText: string,
  markPendingTail = false
): DictationComparison {
  const targetTokens = tokenizeDisplay(targetText);
  const userTokens = tokenizeDisplay(userInput);

  const normTarget = targetTokens.map(normalizeWord);
  const normUser = userTokens.map(normalizeWord);

  if (markPendingTail && userTokens.length === 0) {
    return {
      words: targetTokens.map((t) => ({ target: t, status: 'pending' })),
      accuracy: 0,
      correctCount: 0,
      totalCount: targetTokens.length,
      missedWords: [],
      isExactMatch: false,
    };
  }

  // Live typing mode: evaluate prefix word-by-word with smart contraction forgiveness
  if (markPendingTail) {
    const words: DiffWordResult[] = [];
    let correctCount = 0;
    const missedWords: string[] = [];

    for (let i = 0; i < targetTokens.length; i++) {
      const tNorm = normTarget[i];
      if (i >= userTokens.length) {
        words.push({ target: targetTokens[i], status: 'pending' });
        continue;
      }
      const uNorm = normUser[i];
      // If user is currently typing the last word and it's a valid prefix, mark pending
      if (i === userTokens.length - 1 && !userInput.endsWith(' ') && tNorm.startsWith(uNorm) && uNorm.length < tNorm.length) {
        words.push({ target: targetTokens[i], typed: userTokens[i], status: 'pending' });
        continue;
      }
      if (uNorm === tNorm || (uNorm && CONTRACTION_EQUIV[uNorm] === tNorm) || (tNorm && CONTRACTION_EQUIV[tNorm] === uNorm)) {
        words.push({ target: targetTokens[i], typed: userTokens[i], status: 'correct' });
        correctCount++;
      } else if (tNorm.length >= 4 && levenshtein(uNorm, tNorm) <= 1) {
        words.push({ target: targetTokens[i], typed: userTokens[i], status: 'close' });
        correctCount += 0.7;
        missedWords.push(tNorm);
      } else {
        words.push({ target: targetTokens[i], typed: userTokens[i], status: 'wrong' });
        missedWords.push(tNorm);
      }
    }

    const total = Math.max(1, targetTokens.length);
    const accuracy = Math.round((correctCount / total) * 100);
    return {
      words,
      accuracy,
      correctCount: Math.floor(correctCount),
      totalCount: targetTokens.length,
      missedWords: Array.from(new Set(missedWords.filter((w) => w.length >= 2))),
      isExactMatch:
        userTokens.length >= targetTokens.length &&
        words.every((w) => w.status === 'correct'),
    };
  }

  // Full alignment via LCS DP (great for Shadowing speech recognition & Final Dictation submit)
  const m = normTarget.length;
  const n = normUser.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  const wordsMatch = (a: string, b: string) => {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length >= 5 && levenshtein(a, b) <= 1) return true;
    return false;
  };

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (wordsMatch(normTarget[i], normUser[j])) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  // Backtrack
  const matchedTarget = new Array<string | null>(m).fill(null);
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (wordsMatch(normTarget[i], normUser[j])) {
      matchedTarget[i] = userTokens[j];
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const words: DiffWordResult[] = [];
  const missedWords: string[] = [];
  let score = 0;

  for (let k = 0; k < m; k++) {
    const matched = matchedTarget[k];
    if (matched !== null) {
      if (normalizeWord(matched) === normTarget[k]) {
        words.push({ target: targetTokens[k], typed: matched, status: 'correct' });
        score += 1;
      } else {
        words.push({ target: targetTokens[k], typed: matched, status: 'close' });
        score += 0.75;
        missedWords.push(normTarget[k]);
      }
    } else {
      words.push({ target: targetTokens[k], status: 'missing' });
      missedWords.push(normTarget[k]);
    }
  }

  const exact =
    expandContractions(userInput) === expandContractions(targetText) && m > 0;
  const accuracy = exact ? 100 : Math.min(100, Math.round((score / Math.max(1, m)) * 100));

  return {
    words,
    accuracy,
    correctCount: Math.round(score),
    totalCount: m,
    missedWords: Array.from(new Set(missedWords.filter((w) => w.length >= 2))),
    isExactMatch: exact || accuracy === 100,
  };
}

/**
 * Generates a gentle word-length mask: "I am a student." -> "_ __ _ _______."
 */
export function buildWordMask(text: string): string {
  return text
    .replace(/\[.*?\]/g, '')
    .split(' ')
    .filter(Boolean)
    .map((tok) => {
      const letters = tok.replace(/[^a-zA-Z0-9']/g, '');
      const punct = tok.replace(/[a-zA-Z0-9']/g, '');
      return '_'.repeat(Math.max(1, letters.length)) + punct;
    })
    .join('   ');
}

/**
 * Returns the next missing/incorrect word from targetText as a smart hint
 */
export function getNextHintWord(userInput: string, targetText: string): string | null {
  const targetTokens = tokenizeDisplay(targetText);
  const userTokens = tokenizeDisplay(userInput);
  for (let i = 0; i < targetTokens.length; i++) {
    if (i >= userTokens.length) return targetTokens[i];
    if (normalizeWord(userTokens[i]) !== normalizeWord(targetTokens[i])) {
      return targetTokens[i];
    }
  }
  return null;
}
