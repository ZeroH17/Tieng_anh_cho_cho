import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Repeat,
  PauseCircle,
  Volume2,
  Bookmark,
} from 'lucide-react';
import { cn, formatTime } from '../lib/utils';
import { playSentenceSequence, stopSpeaking } from '../lib/ttsEngine';
import type { Lesson } from '../types/learning';

export interface WaveformPlayerHandle {
  playSentence: (index: number, overrideRate?: number) => void;
  playRange: (startSec: number, endSec: number, overrideRate?: number) => void;
  togglePlay: () => void;
  pause: () => void;
  seekTo: (sec: number) => void;
}

interface WaveformPlayerProps {
  lesson: Lesson;
  activeSentenceIndex: number;
  onActiveSentenceChange: (index: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  seekStepSec?: number;
  sentenceRepeatCount?: number;
  compact?: boolean;
}

const SPEEDS = [0.6, 0.75, 0.85, 1.0, 1.15, 1.25];

export const WaveformPlayer = forwardRef<WaveformPlayerHandle, WaveformPlayerProps>(
  (
    {
      lesson,
      activeSentenceIndex,
      onActiveSentenceChange,
      onPlayingChange,
      playbackRate,
      onPlaybackRateChange,
      seekStepSec = 3,
      sentenceRepeatCount = 1,
      compact,
    },
    ref
  ) => {
    const isMp3 = lesson.audioType === 'mp3' && Boolean(lesson.audioUrl);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const peaksRef = useRef<number[]>([]);
    const ttsCancelRef = useRef<(() => void) | null>(null);
    const rangeEndRef = useRef<number | null>(null);
    const rangeStartRef = useRef<number | null>(null);
    const remainingRepeatsRef = useRef<number>(0);

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(lesson.durationSec || 60);
    const [loopSentence, setLoopSentence] = useState(false);
    const [autoPause, setAutoPause] = useState(false);
    const [abLoop, setAbLoop] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });
    const [waveformReady, setWaveformReady] = useState(false);

    const notifyPlaying = useCallback(
      (p: boolean) => {
        setIsPlaying(p);
        onPlayingChange?.(p);
      },
      [onPlayingChange]
    );

    // Stop all playback on lesson change or unmount
    useEffect(() => {
      return () => {
        ttsCancelRef.current?.();
        stopSpeaking();
      };
    }, [lesson.id]);

    // Reset state when switching lessons
    useEffect(() => {
      ttsCancelRef.current?.();
      stopSpeaking();
      rangeEndRef.current = null;
      setCurrentTime(0);
      setDuration(lesson.durationSec || 60);
      setAbLoop({ a: null, b: null });
      notifyPlaying(false);
      peaksRef.current = [];
      setWaveformReady(false);
    }, [lesson.id, lesson.durationSec, notifyPlaying]);

    // Keep playback rate synced
    useEffect(() => {
      if (audioRef.current) {
        audioRef.current.playbackRate = playbackRate;
      }
    }, [playbackRate]);

    // Decode MP3 waveform peaks once per lesson
    useEffect(() => {
      if (!isMp3 || !lesson.audioUrl) return;
      let aborted = false;
      const loadPeaks = async () => {
        try {
          const res = await fetch(lesson.audioUrl!);
          if (!res.ok) return;
          const buf = await res.arrayBuffer();
          if (aborted) return;
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new AudioCtx();
          const decoded = await ctx.decodeAudioData(buf);
          if (aborted) {
            ctx.close().catch(() => {});
            return;
          }
          const raw = decoded.getChannelData(0);
          const samples = 140;
          const blockSize = Math.floor(raw.length / samples);
          const peaks: number[] = [];
          let maxVal = 0.01;
          for (let i = 0; i < samples; i++) {
            let sum = 0;
            const start = i * blockSize;
            for (let j = 0; j < blockSize; j++) {
              sum += Math.abs(raw[start + j] || 0);
            }
            const avg = sum / Math.max(1, blockSize);
            peaks.push(avg);
            if (avg > maxVal) maxVal = avg;
          }
          peaksRef.current = peaks.map((p) => Math.max(0.1, p / maxVal));
          setDuration(decoded.duration);
          setWaveformReady(true);
          ctx.close().catch(() => {});
        } catch {
          // Graceful fallback: draw pseudo-waveform
          peaksRef.current = Array.from({ length: 140 }, (_, i) => 0.25 + 0.6 * Math.abs(Math.sin(i * 0.27) * Math.cos(i * 0.11)));
          setWaveformReady(true);
        }
      };
      loadPeaks();
      return () => {
        aborted = true;
      };
    }, [isMp3, lesson.audioUrl]);

    // Draw waveform canvas
    useEffect(() => {
      if (!isMp3 || !canvasRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const isDark = document.documentElement.classList.contains('dark');
      const peaks = peaksRef.current.length
        ? peaksRef.current
        : Array.from({ length: 140 }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 0.25)));

      const activeSent = lesson.sentences[activeSentenceIndex];
      const safeDur = Math.max(1, duration);

      // Draw active sentence highlight band
      if (activeSent) {
        const x1 = (activeSent.startSec / safeDur) * w;
        const x2 = (activeSent.endSec / safeDur) * w;
        ctx.fillStyle = isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.14)';
        ctx.fillRect(x1, 0, Math.max(3, x2 - x1), h);
      }

      // Draw A-B loop band
      if (abLoop.a !== null && abLoop.b !== null && abLoop.b > abLoop.a) {
        const x1 = (abLoop.a / safeDur) * w;
        const x2 = (abLoop.b / safeDur) * w;
        ctx.fillStyle = isDark ? 'rgba(245, 158, 11, 0.22)' : 'rgba(245, 158, 11, 0.2)';
        ctx.fillRect(x1, 0, Math.max(3, x2 - x1), h);
      }

      // Draw bars
      const gap = w / peaks.length;
      const barW = Math.max(2, gap * 0.6);
      const progressRatio = currentTime / safeDur;

      peaks.forEach((p, idx) => {
        const x = idx * gap;
        const barH = Math.max(4, p * (h - 10));
        const y = (h - barH) / 2;
        const barRatio = idx / peaks.length;
        ctx.fillStyle =
          barRatio <= progressRatio
            ? '#10b981'
            : isDark
              ? 'rgba(148, 163, 184, 0.32)'
              : 'rgba(148, 163, 184, 0.45)';
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 2);
        ctx.fill();
      });

      // Playhead line
      const px = Math.min(w - 1, Math.max(0, progressRatio * w));
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.fillRect(px, 0, 2, h);
    }, [isMp3, currentTime, duration, activeSentenceIndex, lesson.sentences, abLoop, waveformReady]);

    const playRange = useCallback(
      (startSec: number, endSec: number, overrideRate?: number, repeats = 1) => {
        if (isMp3 && audioRef.current) {
          const el = audioRef.current;
          el.playbackRate = overrideRate ?? playbackRate;
          el.currentTime = Math.max(0, startSec);
          rangeStartRef.current = Math.max(0, startSec);
          rangeEndRef.current = endSec;
          remainingRepeatsRef.current = Math.max(0, repeats - 1);
          el.play().then(() => notifyPlaying(true)).catch(() => {});
        }
      },
      [isMp3, playbackRate, notifyPlaying]
    );

    const playSentence = useCallback(
      (index: number, overrideRate?: number) => {
        const sent = lesson.sentences[index];
        if (!sent) return;
        onActiveSentenceChange(index);
        if (isMp3 && audioRef.current) {
          playRange(sent.startSec, sent.endSec, overrideRate, sentenceRepeatCount);
        } else {
          ttsCancelRef.current?.();
          notifyPlaying(true);
          ttsCancelRef.current = playSentenceSequence(lesson.sentences, index, {
            rate: overrideRate ?? playbackRate,
            loopSingle: loopSentence,
            repeatCount: sentenceRepeatCount,
            autoPauseAfterSentence: true,
            onSentenceStart: (i) => onActiveSentenceChange(i),
            onSequenceEnd: () => notifyPlaying(false),
          });
        }
      },
      [isMp3, lesson.sentences, loopSentence, sentenceRepeatCount, playbackRate, onActiveSentenceChange, playRange, notifyPlaying]
    );

    const pause = useCallback(() => {
      rangeEndRef.current = null;
      if (isMp3 && audioRef.current) {
        audioRef.current.pause();
      }
      ttsCancelRef.current?.();
      stopSpeaking();
      notifyPlaying(false);
    }, [isMp3, notifyPlaying]);

    const togglePlay = useCallback(() => {
      if (isPlaying) {
        pause();
        return;
      }
      if (isMp3 && audioRef.current) {
        rangeEndRef.current = null;
        audioRef.current.playbackRate = playbackRate;
        audioRef.current.play().then(() => notifyPlaying(true)).catch(() => {});
      } else {
        ttsCancelRef.current?.();
        notifyPlaying(true);
        ttsCancelRef.current = playSentenceSequence(lesson.sentences, activeSentenceIndex, {
          rate: playbackRate,
          loopSingle: loopSentence,
          autoPauseAfterSentence: autoPause,
          onSentenceStart: (i) => onActiveSentenceChange(i),
          onSequenceEnd: () => notifyPlaying(false),
        });
      }
    }, [
      isPlaying,
      isMp3,
      playbackRate,
      lesson.sentences,
      activeSentenceIndex,
      loopSentence,
      autoPause,
      pause,
      notifyPlaying,
      onActiveSentenceChange,
    ]);

    const seekTo = useCallback(
      (sec: number) => {
        const clamped = Math.max(0, Math.min(duration, sec));
        setCurrentTime(clamped);
        if (isMp3 && audioRef.current) {
          audioRef.current.currentTime = clamped;
        }
        // Sync active sentence
        const idx = lesson.sentences.findIndex((s) => clamped >= s.startSec && clamped <= s.endSec + 0.05);
        if (idx >= 0) onActiveSentenceChange(idx);
      },
      [isMp3, duration, lesson.sentences, onActiveSentenceChange]
    );

    useImperativeHandle(ref, () => ({
      playSentence,
      playRange,
      togglePlay,
      pause,
      seekTo,
    }));

    // High-precision 60fps sync check (shared by rAF loop and timeupdate fallback)
    const syncPlaybackTime = useCallback(
      (t: number, el: HTMLAudioElement) => {
        setCurrentTime(t);

        // Handle explicit playSentence/playRange stop boundary
        if (rangeEndRef.current !== null && t >= rangeEndRef.current) {
          if (loopSentence) {
            const active = lesson.sentences[activeSentenceIndex];
            el.currentTime = active ? active.startSec : Math.max(0, t - seekStepSec);
          } else if (remainingRepeatsRef.current > 0) {
            remainingRepeatsRef.current -= 1;
            el.currentTime = rangeStartRef.current ?? Math.max(0, t - seekStepSec);
          } else {
            el.pause();
            rangeStartRef.current = null;
            rangeEndRef.current = null;
            notifyPlaying(false);
          }
          return;
        }

        // Handle A-B loop
        if (abLoop.a !== null && abLoop.b !== null && abLoop.b > abLoop.a && t >= abLoop.b) {
          el.currentTime = abLoop.a;
          return;
        }

        const firstSentStart = lesson.sentences[0]?.startSec ?? 0;
        const activeSent = lesson.sentences[activeSentenceIndex];

        // Avoid auto-pausing or jumping during the spoken intro before sentence 1
        if (t < firstSentStart - 0.05) {
          return;
        }

        // Auto-pause cleanly right at the end of the active sentence
        if (autoPause && isPlaying && activeSent && t >= activeSent.endSec) {
          el.pause();
          notifyPlaying(false);
          return;
        }

        // Loop active sentence tightly
        if (loopSentence && isPlaying && activeSent && t >= activeSent.endSec) {
          el.currentTime = activeSent.startSec;
          return;
        }

        // Track active sentence (prefer exact range, fallback to last started sentence)
        const idx = lesson.sentences.findIndex((s) => t >= s.startSec && t < s.endSec);
        if (idx >= 0 && idx !== activeSentenceIndex) {
          onActiveSentenceChange(idx);
        }
      },
      [
        activeSentenceIndex,
        abLoop,
        autoPause,
        isPlaying,
        lesson.sentences,
        loopSentence,
        notifyPlaying,
        onActiveSentenceChange,
      ]
    );

    const handleTimeUpdate = () => {
      const el = audioRef.current;
      if (!el) return;
      syncPlaybackTime(el.currentTime, el);
    };

    // 60fps requestAnimationFrame loop while playing MP3 for tight sentence boundaries
    useEffect(() => {
      if (!isMp3 || !isPlaying) return;
      let rafId = 0;
      const tick = () => {
        const el = audioRef.current;
        if (el && !el.paused) {
          syncPlaybackTime(el.currentTime, el);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }, [isMp3, isPlaying, syncPlaybackTime]);

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      rangeEndRef.current = null;
      seekTo(ratio * duration);
    };

    const toggleAbPoint = () => {
      if (abLoop.a === null) {
        setAbLoop({ a: currentTime, b: null });
      } else if (abLoop.b === null) {
        const a = abLoop.a;
        const b = Math.max(a + 1, currentTime);
        setAbLoop({ a, b });
      } else {
        setAbLoop({ a: null, b: null });
      }
    };

    // Global keyboard shortcut: Space (when not focused in input/textarea) & Arrows
    useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement)?.tagName;
        const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable;
        if (isTyping) return;
        if (e.code === 'Space') {
          e.preventDefault();
          togglePlay();
        } else if (e.code === 'ArrowLeft' && isMp3) {
          e.preventDefault();
          seekTo(currentTime - seekStepSec);
        } else if (e.code === 'ArrowRight' && isMp3) {
          e.preventDefault();
          seekTo(currentTime + seekStepSec);
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [togglePlay, seekTo, currentTime, isMp3, seekStepSec]);

    return (
      <div className={cn(
        'rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm',
        compact ? 'p-3.5' : 'p-4 lg:p-5'
      )}>
        {isMp3 && (
          <audio
            ref={audioRef}
            src={lesson.audioUrl}
            preload="metadata"
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || lesson.durationSec)}
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => notifyPlaying(false)}
          />
        )}

        {/* Waveform / TTS Scrubber */}
        {isMp3 ? (
          <div className="mb-3.5">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className="w-full h-14 cursor-pointer rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/70"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span>{formatTime(currentTime)}</span>
              {abLoop.a !== null ? (
                <span className="text-amber-600 dark:text-amber-400 font-semibold font-sans">
                  A–B Loop: {formatTime(abLoop.a)} → {abLoop.b !== null ? formatTime(abLoop.b) : '...'}
                </span>
              ) : (
                lesson.sentences[0] &&
                lesson.sentences[0].startSec > 0.8 &&
                currentTime < lesson.sentences[0].startSec - 0.1 && (
                  <span className="text-sky-600 dark:text-sky-400 font-semibold font-sans">
                    Intro • Câu 1 bắt đầu lúc {formatTime(lesson.sentences[0].startSec)}
                  </span>
                )
              )}
              <span>{formatTime(duration)}</span>
            </div>
          </div>
        ) : (
          <div className="mb-3.5 px-4 py-3 rounded-xl bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-violet-950/40 dark:to-indigo-950/30 border border-violet-200/60 dark:border-violet-800/50 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-end gap-1 h-7 w-7 justify-center shrink-0">
                {[0, 1, 2, 3, 4].map((b) => (
                  <span
                    key={b}
                    className={cn(
                      'w-1 rounded-full bg-violet-500 dark:bg-violet-400 transition-all',
                      isPlaying ? 'h-6 eq-bar' : 'h-2 opacity-50'
                    )}
                  />
                ))}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" />
                  Chế độ AI Voice (Web Speech) — Phân vai tự động
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                  Câu {activeSentenceIndex + 1} / {lesson.sentences.length}
                  {lesson.sentences[activeSentenceIndex]?.speaker
                    ? ` • ${lesson.sentences[activeSentenceIndex].speaker}`
                    : ''}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <input
                type="range"
                min={0}
                max={Math.max(0, lesson.sentences.length - 1)}
                value={activeSentenceIndex}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  onActiveSentenceChange(idx);
                  if (isPlaying) playSentence(idx);
                }}
                className="w-24 sm:w-36 accent-violet-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Primary Transport */}
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                isMp3 ? seekTo(currentTime - seekStepSec) : playSentence(Math.max(0, activeSentenceIndex - 1))
              }
              title={isMp3 ? `Tua lùi ${seekStepSec} giây` : 'Câu trước'}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4.5 h-4.5" />
            </button>

            <button
              onClick={togglePlay}
              data-testid="player-play-btn"
              className="w-11 h-11 rounded-full sona-accent-bg sona-accent-bg-hover active:scale-95 text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
            </button>

            <button
              onClick={() =>
                isMp3
                  ? seekTo(currentTime + seekStepSec)
                  : playSentence(Math.min(lesson.sentences.length - 1, activeSentenceIndex + 1))
              }
              title={isMp3 ? `Tua tới ${seekStepSec} giây` : 'Câu tiếp'}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCw className="w-4.5 h-4.5" />
            </button>
          </div>

          {/* Learning Aid Toggles */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setLoopSentence((v) => !v)}
              title="Lặp lại câu hiện tại"
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer',
                loopSentence
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              )}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lặp câu</span>
            </button>

            <button
              onClick={() => setAutoPause((v) => !v)}
              title="Tự dừng sau mỗi câu để bạn ngẫm và nhại lại"
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer',
                autoPause
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              )}
            >
              <PauseCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tự dừng</span>
            </button>

            {isMp3 && (
              <button
                onClick={toggleAbPoint}
                title="Đặt điểm lặp A-B để nghe đi nghe lại 1 đoạn khó"
                className={cn(
                  'px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer',
                  abLoop.a !== null
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                )}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {abLoop.a === null ? 'Đặt A-B' : abLoop.b === null ? 'Đặt B' : 'Xóa A-B'}
                </span>
              </button>
            )}
          </div>

          {/* Speed Pills */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {SPEEDS.map((sp) => (
              <button
                key={sp}
                onClick={() => onPlaybackRateChange(sp)}
                className={cn(
                  'px-2 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer',
                  Math.abs(playbackRate - sp) < 0.01
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                )}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }
);

WaveformPlayer.displayName = 'WaveformPlayer';
