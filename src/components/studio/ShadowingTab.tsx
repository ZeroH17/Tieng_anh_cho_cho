import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Mic,
  Square,
  Play,
  Turtle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Headphones,
  Repeat,
  AlertCircle,
} from 'lucide-react';
import { IconShadowing } from '../icons/SonaIcons';
import { cn } from '../../lib/utils';
import { compareWords, type DictationComparison } from '../../lib/textDiff';
import { useLearningStore } from '../../store/useLearningStore';
import type { Lesson } from '../../types/learning';

interface ShadowingTabProps {
  lesson: Lesson;
  activeSentenceIndex: number;
  onActiveSentenceChange: (index: number) => void;
  onPlaySentence: (index: number, overrideRate?: number) => void;
  onSwitchToSrs: () => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const ShadowingTab: React.FC<ShadowingTabProps> = ({
  lesson,
  activeSentenceIndex,
  onActiveSentenceChange,
  onPlaySentence,
  onSwitchToSrs,
}) => {
  const { state, getLessonProgress, markShadowingSentence, recordWeakWords } = useLearningStore();
  const curSentence = lesson.sentences[activeSentenceIndex] || lesson.sentences[0];
  const progress = getLessonProgress(lesson.id);
  const completedIds = progress?.shadowingCompletedSentenceIds || [];
  const echoPauseSec = state.learningPrefs.echoPauseSec;
  const ttsAccent = state.learningPrefs.ttsAccent;

  const [isRecording, setIsRecording] = useState(false);
  const [echoCountdown, setEchoCountdown] = useState<number | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [scoreResult, setScoreResult] = useState<DictationComparison | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [compareState, setCompareState] = useState<'idle' | 'model' | 'user'>('idle');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recogRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptRef = useRef('');

  const hasSpeechRec =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  // Clean up on sentence switch or unmount
  const stopAllRecording = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    try {
      recogRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setIsRecording(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAllRecording();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [stopAllRecording, recordedUrl]);

  useEffect(() => {
    stopAllRecording();
    setLiveTranscript('');
    transcriptRef.current = '';
    setScoreResult(null);
    setMicError(null);
    setRecordedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, [activeSentenceIndex, lesson.id, stopAllRecording]);

  const drawMicWaveform = useCallback(() => {
    const analyser = analyserRef.current;
    const canvas = canvasRef.current;
    if (!analyser || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const data = new Uint8Array(analyser.frequencyBinCount);
    const render = () => {
      if (!analyserRef.current) return;
      rafRef.current = requestAnimationFrame(render);
      analyser.getByteTimeDomainData(data);

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#6366f1';
      ctx.beginPath();
      const slice = w / data.length;
      let x = 0;
      for (let i = 0; i < data.length; i++) {
        const v = data[i] / 128.0;
        const y = (v * h) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += slice;
      }
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      ctx.restore();
    };
    render();
  }, []);

  const startRecording = async () => {
    setMicError(null);
    setScoreResult(null);
    setLiveTranscript('');
    transcriptRef.current = '';

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Setup waveform analyser
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      analyserRef.current = analyser;
      drawMicWaveform();

      // Setup MediaRecorder
      chunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        // Score transcript if speech recognition captured speech
        const finalText = transcriptRef.current.trim();
        if (finalText && curSentence) {
          const cmp = compareWords(finalText, curSentence.text, false);
          setScoreResult(cmp);
          markShadowingSentence(lesson.id, curSentence.id, cmp.accuracy);
          if (cmp.missedWords.length > 0) {
            recordWeakWords(cmp.missedWords, curSentence.text, lesson.id);
          }
        } else if (curSentence) {
          // Still mark attempted for user practicing without Web Speech API
          markShadowingSentence(lesson.id, curSentence.id, 80);
        }
      };
      mr.start();

      // Setup optional Web Speech Recognition for instant pronunciation scoring
      if (hasSpeechRec) {
        const SR =
          (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;
        if (SR) {
          const rec = new SR();
          rec.lang = ttsAccent;
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (e) => {
            let full = '';
            for (let i = 0; i < e.results.length; i++) {
              full += e.results[i][0].transcript + ' ';
            }
            transcriptRef.current = full.trim();
            setLiveTranscript(full.trim());
          };
          rec.onerror = () => {
            // graceful ignore — MediaRecorder still works!
          };
          rec.start();
          recogRef.current = rec;
        }
      }

      setIsRecording(true);
    } catch {
      setMicError(
        'Không thể truy cập Microphone. Hãy kiểm tra quyền Micro trên trình duyệt và thử lại nhé!'
      );
      stopAllRecording();
    }
  };

  const handleEchoMode = () => {
    if (!curSentence) return;
    onPlaySentence(activeSentenceIndex, 0.9);
    const estMs = Math.max(
      1800,
      (curSentence.endSec - curSentence.startSec) * 1000 + echoPauseSec * 1000
    );
    setEchoCountdown(Math.ceil(estMs / 1000));
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const rem = Math.ceil((estMs - (Date.now() - startedAt)) / 1000);
      if (rem <= 0) {
        window.clearInterval(timer);
        setEchoCountdown(null);
        startRecording();
      } else {
        setEchoCountdown(rem);
      }
    }, 300);
  };

  const playUserRecording = () => {
    if (!recordedUrl) return;
    setCompareState('user');
    const a = new Audio(recordedUrl);
    a.onended = () => setCompareState('idle');
    a.play().catch(() => setCompareState('idle'));
  };

  const playCompareSideBySide = () => {
    if (!recordedUrl || !curSentence) return;
    setCompareState('model');
    onPlaySentence(activeSentenceIndex, 0.95);
    const modelMs = Math.max(1600, (curSentence.endSec - curSentence.startSec) * 1000 + 350);
    window.setTimeout(() => {
      setCompareState('user');
      const a = new Audio(recordedUrl);
      a.onended = () => setCompareState('idle');
      a.play().catch(() => setCompareState('idle'));
    }, modelMs);
  };

  return (
    <div className="space-y-4">
      {/* Guide Card */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-50 to-violet-50/70 dark:from-indigo-950/40 dark:to-violet-950/30 border border-indigo-200/70 dark:border-indigo-800/50 p-4 flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
          <Mic className="w-4.5 h-4.5" />
        </div>
        <div>
          <h4 className="font-display font-bold text-sm text-indigo-900 dark:text-indigo-200">
            Kỹ thuật Shadowing (Nghe &amp; Nhại Lại)
          </h4>
          <p className="text-xs text-indigo-800/80 dark:text-indigo-300/80 mt-0.5 leading-relaxed">
            Muốn nghe giỏi, miệng bạn phải quen cách người bản xứ nối âm và nhấn trọng âm. Dùng{' '}
            <strong>Chế độ Echo</strong> để máy đọc mẫu xong tự động thu giọng bạn, sau đó bấm{' '}
            <strong>So sánh liên tiếp</strong> để tự chỉnh ngữ điệu!
          </p>
        </div>
      </div>

      {/* Main Shadowing Studio Card */}
      {curSentence && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          {/* Top Sentence Nav */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onActiveSentenceChange(Math.max(0, activeSentenceIndex - 1))}
                disabled={activeSentenceIndex === 0}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="font-display font-bold text-sm">
                Câu {activeSentenceIndex + 1} / {lesson.sentences.length}
              </span>
              <button
                onClick={() =>
                  onActiveSentenceChange(Math.min(lesson.sentences.length - 1, activeSentenceIndex + 1))
                }
                disabled={activeSentenceIndex >= lesson.sentences.length - 1}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              {completedIds.includes(curSentence.id) && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Đã luyện
                </span>
              )}
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Hoàn thành: {completedIds.length}/{lesson.sentences.length} câu
            </span>
          </div>

          {/* Large Readable Sentence Display */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 p-5 text-center space-y-2">
            {curSentence.speaker && (
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold uppercase tracking-wide">
                {curSentence.speaker}
              </span>
            )}
            <p className="font-display font-semibold text-lg sm:text-xl leading-relaxed text-slate-900 dark:text-white">
              {scoreResult
                ? scoreResult.words.map((w, i) => (
                    <span
                      key={i}
                      className={cn(
                        'mx-0.5 px-1 rounded',
                        w.status === 'correct'
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200'
                          : w.status === 'close'
                            ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200'
                            : 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-200'
                      )}
                    >
                      {w.target}
                    </span>
                  ))
                : curSentence.text}
            </p>
          </div>

          {/* Native Playback Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={() => onPlaySentence(activeSentenceIndex, 1.0)}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Nghe mẫu (1.0x)
            </button>
            <button
              onClick={() => onPlaySentence(activeSentenceIndex, 0.8)}
              className="px-4 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Turtle className="w-3.5 h-3.5" /> Nghe chậm (0.8x)
            </button>
            <button
              onClick={handleEchoMode}
              disabled={isRecording || echoCountdown !== null}
              className="px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 disabled:opacity-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Repeat className="w-3.5 h-3.5" />
              {echoCountdown !== null
                ? `Chuẩn bị thu sau ${echoCountdown}s...`
                : `Chế độ Echo (Nghỉ ${echoPauseSec}s → Tự thu)`}
            </button>
          </div>

          {/* Big Recording Button + Live Mic Waveform */}
          <div className="flex flex-col items-center gap-3 py-2">
            <button
              onClick={() => (isRecording ? stopAllRecording() : startRecording())}
              data-testid="shadowing-record-btn"
              className={cn(
                'w-18 h-18 rounded-full flex items-center justify-center transition-all shadow-lg cursor-pointer',
                isRecording
                  ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/40 animate-pulse'
                  : 'bg-indigo-500 hover:bg-indigo-600 text-white shadow-indigo-500/35 hover:scale-105'
              )}
            >
              {isRecording ? <Square className="w-7 h-7 fill-current" /> : <Mic className="w-7 h-7" />}
            </button>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isRecording ? 'Đang thu âm... Nhấn lại để dừng và chấm điểm' : 'Nhấn vào Micro để nhại lại câu này'}
            </span>

            {isRecording && (
              <canvas
                ref={canvasRef}
                className="w-full max-w-md h-12 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200/50 dark:border-indigo-800/50"
              />
            )}

            {liveTranscript && (
              <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl max-w-xl text-center">
                <span className="font-bold text-indigo-600 dark:text-indigo-400 mr-1">Bạn đọc:</span>
                "{liveTranscript}"
              </div>
            )}

            {micError && (
              <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {micError}
              </div>
            )}

            {!hasSpeechRec && (
              <div className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 rounded-lg">
                Trình duyệt chưa hỗ trợ nhận diện giọng nói AI — bạn vẫn có thể thu âm và nghe so sánh giọng mẫu trực tiếp!
              </div>
            )}
          </div>

          {/* Score + Side-by-Side Comparison */}
          {(scoreResult || recordedUrl) && (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 p-4 space-y-3">
              {scoreResult && (
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <IconShadowing size={16} className="text-[#0F766E] dark:text-teal-400" />
                    Điểm khớp phát âm
                  </span>
                  <span
                    className={cn(
                      'px-3 py-1 rounded-full text-sm font-extrabold',
                      scoreResult.accuracy >= 80
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                        : scoreResult.accuracy >= 50
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                    )}
                  >
                    {scoreResult.accuracy}%
                  </span>
                </div>
              )}

              {recordedUrl && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => onPlaySentence(activeSentenceIndex, 0.95)}
                    className={cn(
                      'px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-all',
                      compareState === 'model'
                        ? 'bg-emerald-500 text-white border-emerald-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    )}
                  >
                    <Headphones className="w-3.5 h-3.5" /> Giọng mẫu
                  </button>
                  <button
                    onClick={playUserRecording}
                    className={cn(
                      'px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-all',
                      compareState === 'user'
                        ? 'bg-indigo-500 text-white border-indigo-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    )}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Giọng của bạn
                  </button>
                  <button
                    onClick={playCompareSideBySide}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Repeat className="w-3.5 h-3.5" /> So sánh liên tiếp (Mẫu → Bạn)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Footer Navigation */}
          <div className="pt-2 flex justify-end">
            <button
              onClick={onSwitchToSrs}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-sm cursor-pointer"
            >
              Chuyển sang Bước 4: Đưa từ vào SRS →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
