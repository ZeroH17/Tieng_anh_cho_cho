export interface WritingIssue {
  message: string;
  snippet?: string;
}

export interface WritingAnalysis {
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  usedPhrases: string[];
  missingPhrases: string[];
  issues: WritingIssue[];
  score: number; // 0..100
}

const OBVIOUS_GRAMMAR_SLIPS: { pattern: RegExp; message: string }[] = [
  { pattern: /\bI\s+is\b/g, message: 'Chủ ngữ "I" đi với "am" (hoặc "was"), không đi với "is".' },
  { pattern: /\bI\s+are\b/g, message: 'Chủ ngữ "I" đi với "am", không đi với "are".' },
  { pattern: /\b(?:he|she|it)\s+are\b/gi, message: 'Chủ ngữ số ít (he/she/it) đi với "is", không đi với "are".' },
  { pattern: /\b(?:we|you|they)\s+is\b/gi, message: 'Chủ ngữ số nhiều (we/you/they) đi với "are", không đi với "is".' },
  { pattern: /\b(?:don't|doesn't|didn't)\s+has\b/gi, message: 'Sau trợ động từ (don\'t/doesn\'t/didn\'t), dùng động từ nguyên mẫu "have".' },
  { pattern: /\b(?:doesn't|didn't)\s+(?:likes|works|goes|plays|watches|wants|lives)\b/gi, message: 'Sau doesn\'t/didn\'t, động từ phải về dạng nguyên mẫu (bỏ -s/-es).' },
  { pattern: /\ba\s+(?:apple|egg|orange|umbrella|actor|animal|aunt|uncle|hour|elephant|ice|idea|airport|evening)\b/gi, message: 'Trước âm nguyên âm (a, e, i, o, u), nên dùng "an" thay vì "a".' },
  { pattern: /\b(\w+)\s+\1\b/gi, message: 'Có vẻ bạn lặp 2 từ giống nhau liền kề.' },
];

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function analyzeWriting(
  text: string,
  targetPhrases: string[] = [],
  minWords = 25
): WritingAnalysis {
  const trimmed = text.trim();
  const wordCount = countWords(trimmed);
  const lower = trimmed.toLowerCase().replace(/[’‘]/g, "'");

  // Sentence segmentation
  const rawSentences = trimmed
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const sentenceCount = rawSentences.length;
  const avgWordsPerSentence = sentenceCount > 0 ? Math.round((wordCount / sentenceCount) * 10) / 10 : 0;

  // Check target key phrases usage
  const usedPhrases: string[] = [];
  const missingPhrases: string[] = [];
  for (const phrase of targetPhrases) {
    const pClean = phrase.toLowerCase().replace(/[’‘]/g, "'").trim();
    if (!pClean) continue;
    if (lower.includes(pClean)) {
      usedPhrases.push(phrase);
    } else {
      missingPhrases.push(phrase);
    }
  }

  const issues: WritingIssue[] = [];

  if (trimmed.length > 0) {
    // 1. Lowercase standalone "i"
    if (/(^|\s)i(\s|[.,!?']|$)/.test(trimmed)) {
      issues.push({
        message: 'Đại từ "I" (tôi) luôn phải viết hoa trong tiếng Anh.',
        snippet: 'i → I',
      });
    }

    // 2. Sentences missing leading capital letter
    const uncap = rawSentences.find((s) => /^[a-z]/.test(s));
    if (uncap) {
      issues.push({
        message: 'Mỗi câu nên bắt đầu bằng chữ cái viết hoa.',
        snippet: uncap.slice(0, 36) + (uncap.length > 36 ? '...' : ''),
      });
    }

    // 3. Ending punctuation
    if (!/[.!?]$/.test(trimmed)) {
      issues.push({
        message: 'Đừng quên dấu chấm (.), chấm than (!) hoặc dấu hỏi (?) ở cuối bài viết.',
      });
    }

    // 4. Common beginner grammar slips
    for (const rule of OBVIOUS_GRAMMAR_SLIPS) {
      rule.pattern.lastIndex = 0;
      const m = rule.pattern.exec(trimmed);
      if (m) {
        issues.push({
          message: rule.message,
          snippet: m[0],
        });
      }
    }
  }

  // Friendly progress score
  const lengthPts = Math.min(45, Math.round((wordCount / Math.max(1, minWords)) * 45));
  const phrasePts =
    targetPhrases.length > 0
      ? Math.round((usedPhrases.length / Math.min(targetPhrases.length, 4)) * 30)
      : 30;
  const qualityPts = trimmed.length === 0 ? 0 : Math.max(0, 25 - issues.length * 6);
  const score = Math.min(100, lengthPts + Math.min(30, phrasePts) + qualityPts);

  return {
    wordCount,
    sentenceCount,
    avgWordsPerSentence,
    usedPhrases,
    missingPhrases,
    issues,
    score,
  };
}
