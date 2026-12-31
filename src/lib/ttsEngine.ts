import type { Sentence, TtsAccent } from '../types/learning';

let cachedVoices: SpeechSynthesisVoice[] = [];
let preferredAccent: TtsAccent = 'en-US';

export function setPreferredTtsAccent(accent: TtsAccent): void {
  preferredAccent = accent;
}

export function getPreferredTtsAccent(): TtsAccent {
  return preferredAccent;
}

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const v = window.speechSynthesis.getVoices();
  if (v.length > 0) cachedVoices = v;
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

const PREFERRED_VOICE_PATTERNS = [
  /Google US English/i,
  /Microsoft Aria/i,
  /Microsoft Jenny/i,
  /Microsoft Guy/i,
  /Samantha/i,
  /Daniel/i,
  /Google UK English Female/i,
  /Google UK English Male/i,
  /Alex/i,
  /Karen/i,
];

function getEnglishVoices(accent: TtsAccent = preferredAccent): SpeechSynthesisVoice[] {
  const all = loadVoices();
  const en = all.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (en.length === 0) return all;
  const targetLang = accent.toLowerCase();
  return [...en].sort((a, b) => {
    const aExact = a.lang.toLowerCase().startsWith(targetLang) ? 0 : 1;
    const bExact = b.lang.toLowerCase().startsWith(targetLang) ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    const ai = PREFERRED_VOICE_PATTERNS.findIndex((p) => p.test(a.name));
    const bi = PREFERRED_VOICE_PATTERNS.findIndex((p) => p.test(b.name));
    const as = ai === -1 ? 99 : ai;
    const bs = bi === -1 ? 99 : bi;
    return as - bs;
  });
}

function pickVoiceForSpeaker(
  speaker?: string,
  speakerIndex = 0,
  accent: TtsAccent = preferredAccent
): SpeechSynthesisVoice | null {
  const voices = getEnglishVoices(accent);
  if (voices.length === 0) return null;
  if (!speaker) return voices[0];

  const s = speaker.toLowerCase();
  const wantsFemale =
    /woman|anna|marsha|lucy|sarah|emma|kate|nina|chlo|sofia|ashley|girl|mother|mum|mom|daughter|waitress|nurse|amy|mrs|ms\.|miss|dr\./i.test(
      s
    );
  const wantsMale =
    /man|pete|jonathan|ken|marco|tom|omar|jack|raj|sam|daniel|boy|father|dad|brother|waiter|guy|dean|tod|josh|michael|scott|stuart|markus|ronald|mr\./i.test(
      s
    );

  if (wantsFemale) {
    const f = voices.find((v) => /female|aria|jenny|samantha|zira|hazel|karen|susan/i.test(v.name));
    if (f) return f;
  }
  if (wantsMale) {
    const m = voices.find((v) => /male|guy|david|daniel|alex|george|mark|andrew|ryan/i.test(v.name));
    if (m) return m;
  }
  return voices[speakerIndex % voices.length];
}

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  window.speechSynthesis.cancel();
}

export function speakText(
  text: string,
  options?: {
    rate?: number;
    accent?: TtsAccent;
    speaker?: string;
    speakerIndex?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): void {
  if (!isTtsSupported()) {
    options?.onError?.();
    return;
  }
  stopSpeaking();

  const clean = text.replace(/\[.*?\]/g, '').trim();
  if (!clean) {
    options?.onEnd?.();
    return;
  }

  const targetAccent = options?.accent ?? preferredAccent;
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = targetAccent;
  utter.rate = Math.max(0.5, Math.min(1.5, options?.rate ?? 0.95));
  utter.pitch = 1;
  const voice = pickVoiceForSpeaker(options?.speaker, options?.speakerIndex ?? 0, targetAccent);
  if (voice) {
    utter.voice = voice;
    utter.lang = voice.lang;
  }

  utter.onstart = () => options?.onStart?.();
  utter.onend = () => options?.onEnd?.();
  utter.onerror = () => options?.onEnd?.();

  window.speechSynthesis.speak(utter);
}

/**
 * Plays a sequence of sentences sequentially with distinct voices per speaker.
 * Returns a cancel function.
 */
export function playSentenceSequence(
  sentences: Sentence[],
  startIndex: number,
  options: {
    rate: number;
    loopSingle?: boolean;
    autoPauseAfterSentence?: boolean;
    onSentenceStart: (index: number) => void;
    onSequenceEnd: () => void;
    repeatCount?: number;
    accent?: TtsAccent;
  }
): () => void {
  let cancelled = false;
  const speakerOrder: string[] = [];
  const maxRepeats = Math.max(1, options.repeatCount ?? 1);

  const getSpIndex = (sp?: string) => {
    if (!sp) return 0;
    const idx = speakerOrder.indexOf(sp);
    if (idx >= 0) return idx;
    speakerOrder.push(sp);
    return speakerOrder.length - 1;
  };

  const playAt = (index: number, repDone = 0) => {
    if (cancelled || index < 0 || index >= sentences.length) {
      if (!cancelled) options.onSequenceEnd();
      return;
    }
    const s = sentences[index];
    if (repDone === 0) options.onSentenceStart(index);
    speakText(s.text, {
      rate: options.rate,
      accent: options.accent,
      speaker: s.speaker,
      speakerIndex: getSpIndex(s.speaker),
      onEnd: () => {
        if (cancelled) return;
        if (options.loopSingle) {
          setTimeout(() => {
            if (!cancelled) playAt(index, 0);
          }, 420);
        } else if (repDone + 1 < maxRepeats) {
          setTimeout(() => {
            if (!cancelled) playAt(index, repDone + 1);
          }, 360);
        } else if (options.autoPauseAfterSentence) {
          options.onSequenceEnd();
        } else if (index + 1 < sentences.length) {
          setTimeout(() => {
            if (!cancelled) playAt(index + 1, 0);
          }, 300);
        } else {
          options.onSequenceEnd();
        }
      },
    });
  };

  playAt(startIndex);

  return () => {
    cancelled = true;
    stopSpeaking();
  };
}
