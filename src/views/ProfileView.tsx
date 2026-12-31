import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  AlertCircle,
  Database,
  ArrowRight,
  SlidersHorizontal,
  Volume2,
  Headphones,
  Layers,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { TOTAL_LESSONS_COUNT } from '../data/trackMeta';
import {
  compressImageToDataUrl,
  validateImageFile,
} from '../lib/imageUtils';
import { speakText } from '../lib/ttsEngine';
import { useLearningStore } from '../store/useLearningStore';
import { useToast } from '../components/lucian/LucianToastProvider';
import { ProfileXpCard } from '../components/lucian/ProfileXpCard';
import {
  IconProfile,
  IconPalette,
  IconStreak,
  IconSrs,
  IconRead,
  IconWrite,
} from '../components/icons/SonaIcons';
import type { NavTab, SrsFrontMode, TtsAccent } from '../types/learning';

type ProfileSubTab = 'info' | 'learning';

interface ProfileViewProps {
  onNavigate: (tab: NavTab) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({ onNavigate }) => {
  const {
    state,
    dueCards,
    todayMinutes,
    updateProfile,
    setDailyGoalMinutes,
    updateDictationPrefs,
    updateLearningPrefs,
  } = useLearningStore();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<ProfileSubTab>('info');

  // Profile info form
  const [nameInput, setNameInput] = useState(state.profile.name);
  const [titleInput, setTitleInput] = useState(state.profile.title);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const avatarFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameInput(state.profile.name);
    setTitleInput(state.profile.title);
  }, [state.profile.name, state.profile.title]);

  const writingsCount = Object.keys(state.writingEntries).length;
  const { learningPrefs } = state;

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setProfileErr(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setProfileErr(err);
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file, 256, 0.85);
      updateProfile({ avatarDataUrl: dataUrl });
      showToast('Đã cập nhật ảnh đại diện!');
    } catch {
      setProfileErr('Không thể tải ảnh đại diện.');
    }
  };

  const handleSaveProfile = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanTitle = titleInput.trim();
    if (cleanName.length < 2) {
      setProfileErr('Tên hiển thị phải có ít nhất 2 ký tự.');
      return;
    }
    if (cleanName.length > 40) {
      setProfileErr('Tên hiển thị tối đa 40 ký tự.');
      return;
    }
    if (cleanTitle.length > 60) {
      setProfileErr('Mục tiêu tối đa 60 ký tự.');
      return;
    }
    setProfileErr(null);
    updateProfile({
      name: cleanName,
      title: cleanTitle || 'Luyện nghe & phản xạ',
    });
    showToast('Đã lưu hồ sơ cá nhân!');
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto" data-testid="profile-view">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#171B1E] dark:text-[#F1EFEA] tracking-tight flex items-center gap-2.5">
            <IconProfile size={28} className="sona-accent-text shrink-0" />
            Hồ sơ cá nhân &amp; Cài đặt học
          </h1>
          <p className="text-sm text-[#6B7178] dark:text-slate-400 mt-1">
            Quản lý thông tin học viên, mục tiêu mỗi ngày và tùy chỉnh giọng đọc AI, tốc độ nghe &amp; SRS.
          </p>
        </div>
      </div>

      {/* Top Overview: #372 ProfileXpCard + Account Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 flex justify-center lg:justify-start">
          <ProfileXpCard
            profile={state.profile}
            totalXp={state.xp}
            stats={{
              lessons: TOTAL_LESSONS_COUNT,
              dueSrs: dueCards.length,
              writings: writingsCount,
            }}
            onEditProfile={() => {
              setSubTab('info');
              window.setTimeout(() => nameRef.current?.focus(), 60);
            }}
            onNavigateAction={(id) =>
              onNavigate(id === 'listen' ? 'library' : id === 'srs' ? 'srs' : 'writing')
            }
          />
        </div>

        <div className="lg:col-span-7 sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
                Tổng quan học tập trên thiết bị này
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full sona-accent-soft sona-accent-text text-[11px] font-bold shrink-0 whitespace-nowrap">
                <Database className="w-3 h-3 shrink-0" /> Lưu cục bộ
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-[#FAF9F6] dark:bg-[#191E28] border border-[#EAE6DE] dark:border-[#262D3B] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7178] dark:text-slate-400">
                  <IconStreak size={14} className="text-[#D94E2A]" /> Chuỗi học
                </div>
                <div className="font-display font-extrabold text-xl text-[#171B1E] dark:text-[#F1EFEA] mt-1">
                  {state.streakDays} ngày
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF9F6] dark:bg-[#191E28] border border-[#EAE6DE] dark:border-[#262D3B] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7178] dark:text-slate-400">
                  <IconSrs size={14} className="text-[#9A5B13] dark:text-amber-400" /> Thẻ SRS
                </div>
                <div className="font-display font-extrabold text-xl text-[#171B1E] dark:text-[#F1EFEA] mt-1">
                  {state.srsCards.length}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF9F6] dark:bg-[#191E28] border border-[#EAE6DE] dark:border-[#262D3B] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7178] dark:text-slate-400">
                  <IconRead size={14} className="sona-accent-text" /> Đọc hiểu
                </div>
                <div className="font-display font-extrabold text-xl text-[#171B1E] dark:text-[#F1EFEA] mt-1">
                  {state.completedReadingIds.length}/24
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF9F6] dark:bg-[#191E28] border border-[#EAE6DE] dark:border-[#262D3B] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7178] dark:text-slate-400">
                  <IconWrite size={14} className="text-[#8C3723] dark:text-orange-300" /> Bài viết
                </div>
                <div className="font-display font-extrabold text-xl text-[#171B1E] dark:text-[#F1EFEA] mt-1">
                  {writingsCount}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('customize')}
              className="flex-1 min-w-[170px] px-4 py-2.5 rounded-xl bg-[#FAF9F6] dark:bg-[#191E28] border border-[#E4E0D8] dark:border-[#262D3B] hover:border-[#0F766E] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <IconPalette size={16} className="sona-accent-text" /> Tùy biến thẻ &amp; Màu sắc
            </button>
            <button
              type="button"
              onClick={() => onNavigate('backup')}
              className="flex-1 min-w-[170px] px-4 py-2.5 rounded-xl sona-accent-bg sona-accent-bg-hover text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              Mở Sao lưu JSON <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Strictly 2 Sub-tabs */}
      <div className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-1.5 flex flex-wrap gap-1.5">
        <button
          type="button"
          data-testid="profile-tab-info"
          onClick={() => setSubTab('info')}
          className={cn(
            'flex-1 min-w-[180px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer',
            subTab === 'info'
              ? 'sona-accent-bg shadow-xs'
              : 'text-[#4C5258] dark:text-slate-400 hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C]'
          )}
        >
          <User className="w-4 h-4 shrink-0" />
          1. Hồ sơ &amp; Mục tiêu
        </button>
        <button
          type="button"
          data-testid="profile-tab-learning"
          onClick={() => setSubTab('learning')}
          className={cn(
            'flex-1 min-w-[180px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer',
            subTab === 'learning'
              ? 'sona-accent-bg shadow-xs'
              : 'text-[#4C5258] dark:text-slate-400 hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C]'
          )}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" />
          2. Cài đặt Nghe, TTS &amp; SRS
        </button>
      </div>

      {/* ================= SUB-TAB 1: PROFILE INFO ================= */}
      {subTab === 'info' && (
        <form
          noValidate
          onSubmit={handleSaveProfile}
          className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-20 h-20 rounded-full sona-accent-bg font-display font-extrabold text-3xl flex items-center justify-center overflow-hidden shrink-0 ring-3 ring-[#0F766E]/25">
              {state.profile.avatarDataUrl ? (
                <img src={state.profile.avatarDataUrl} alt="Avatar" loading="lazy" decoding="async" className="w-full h-full object-cover" />
              ) : (
                (nameInput.trim()[0] || 'S').toUpperCase()
              )}
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">
                Ảnh đại diện (JPG, PNG, WebP, GIF • tối đa 8 MB)
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => avatarFileRef.current?.click()}
                  className="px-4 py-2 rounded-xl sona-accent-bg sona-accent-bg-hover text-xs font-bold cursor-pointer"
                >
                  Đổi ảnh đại diện
                </button>
                {state.profile.avatarDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      updateProfile({ avatarDataUrl: null });
                      showToast('Đã gỡ ảnh đại diện');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#F0EDE6] dark:bg-[#1C212C] text-xs font-bold cursor-pointer"
                  >
                    Xóa ảnh
                  </button>
                )}
              </div>
              <input
                ref={avatarFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleUploadAvatar}
                className="hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-xs font-bold text-[#4C5258] dark:text-slate-300 mb-1.5">
                <label htmlFor="profile-name">Tên hiển thị *</label>
                <span className="font-mono text-slate-400">{nameInput.trim().length}/40</span>
              </div>
              <input
                id="profile-name"
                ref={nameRef}
                type="text"
                maxLength={40}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (profileErr) setProfileErr(null);
                }}
                placeholder="Nhập tên của bạn..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4EF] dark:bg-[#0B0D11] border border-[#E4E0D8] dark:border-[#232836] text-sm outline-none focus:border-[#0F766E]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold text-[#4C5258] dark:text-slate-300 mb-1.5">
                <label htmlFor="profile-goal">Mục tiêu học tập</label>
                <span className="font-mono text-slate-400">{titleInput.trim().length}/60</span>
              </div>
              <input
                id="profile-goal"
                type="text"
                maxLength={60}
                value={titleInput}
                onChange={(e) => {
                  setTitleInput(e.target.value);
                  if (profileErr) setProfileErr(null);
                }}
                placeholder="Chinh phục Listening B1"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4EF] dark:bg-[#0B0D11] border border-[#E4E0D8] dark:border-[#232836] text-sm outline-none focus:border-[#0F766E]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#EAE6DE] dark:border-[#232836] space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#4C5258] dark:text-slate-300">
              <span>Mục tiêu nghe mỗi ngày (Hôm nay: {todayMinutes.toFixed(1)} phút)</span>
              <span className="sona-accent-text font-mono text-sm">
                {state.dailyGoalMinutes} phút
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={state.dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="w-full accent-[#0F766E] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono">
              <span>5p</span>
              <span>15p</span>
              <span>30p</span>
              <span>60p</span>
            </div>
          </div>

          {profileErr && (
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {profileErr}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              data-testid="profile-save-btn"
              className="px-6 py-2.5 rounded-xl sona-accent-bg sona-accent-bg-hover text-sm font-bold cursor-pointer shadow-xs"
            >
              Lưu thay đổi
            </button>
          </div>
        </form>
      )}

      {/* ================= SUB-TAB 2: LISTENING, TTS & SRS PREFERENCES ================= */}
      {subTab === 'learning' && (
        <div className="space-y-4">
          {/* TTS & Speed */}
          <section className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA] flex items-center gap-2">
                <Volume2 className="w-4.5 h-4.5 sona-accent-text" />
                Giọng đọc AI (TTS) &amp; Tốc độ nghe mặc định
              </h3>
              <button
                type="button"
                onClick={() =>
                  speakText('Hello! Welcome back to Sona English studio.', {
                    accent: learningPrefs.ttsAccent,
                    rate: state.dictationPrefs.playbackRate,
                  })
                }
                className="px-3 py-1.5 rounded-xl sona-accent-soft sona-accent-text text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" /> Nghe thử giọng
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Giọng ưu tiên</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['en-US', 'Anh–Mỹ (US)'],
                      ['en-GB', 'Anh–Anh (UK)'],
                      ['en-AU', 'Anh–Úc (AU)'],
                    ] as [TtsAccent, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`tts-accent-${id}`}
                      onClick={() => updateLearningPrefs({ ttsAccent: id })}
                      className={cn(
                        'px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all',
                        learningPrefs.ttsAccent === id
                          ? 'sona-accent-bg border-transparent'
                          : 'bg-[#F6F4EF] dark:bg-[#191E28] border-[#E4E0D8] dark:border-[#262D3B] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold text-[#4C5258] dark:text-slate-300">
                  <span>Tốc độ nghe mặc định</span>
                  <span className="font-mono sona-accent-text">
                    {state.dictationPrefs.playbackRate.toFixed(2)}x
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[0.6, 0.75, 0.85, 0.9, 1.0, 1.15, 1.25].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => updateDictationPrefs({ playbackRate: sp })}
                      className={cn(
                        'px-2.5 py-1.5 rounded-lg text-xs font-bold font-mono cursor-pointer',
                        Math.abs(state.dictationPrefs.playbackRate - sp) < 0.01
                          ? 'sona-accent-bg'
                          : 'bg-[#F0EDE6] dark:bg-[#1C212C] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Dictation & Shadowing */}
          <section className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 space-y-4">
            <h3 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA] flex items-center gap-2">
              <Headphones className="w-4.5 h-4.5 sona-accent-text" />
              Nghe chép chính tả &amp; Shadowing
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Bước tua nhanh</div>
                <div className="flex gap-1.5">
                  {([2, 3, 5] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      data-testid={`seek-step-${s}`}
                      onClick={() => updateLearningPrefs({ seekStepSec: s })}
                      className={cn(
                        'flex-1 py-2 rounded-xl text-xs font-bold font-mono cursor-pointer',
                        learningPrefs.seekStepSec === s
                          ? 'sona-accent-bg'
                          : 'bg-[#F0EDE6] dark:bg-[#1C212C] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      ±{s}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Số lần lặp mỗi câu</div>
                <div className="flex gap-1.5">
                  {([1, 2, 3] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => updateLearningPrefs({ sentenceRepeatCount: n })}
                      className={cn(
                        'flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer',
                        learningPrefs.sentenceRepeatCount === n
                          ? 'sona-accent-bg'
                          : 'bg-[#F0EDE6] dark:bg-[#1C212C] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {n} lần
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Nghỉ trước khi thu Echo</div>
                <div className="flex gap-1.5">
                  {([1, 2, 3] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      data-testid={`echo-pause-${s}`}
                      onClick={() => updateLearningPrefs({ echoPauseSec: s })}
                      className={cn(
                        'flex-1 py-2 rounded-xl text-xs font-bold font-mono cursor-pointer',
                        learningPrefs.echoPauseSec === s
                          ? 'sona-accent-bg'
                          : 'bg-[#F0EDE6] dark:bg-[#1C212C] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {s}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#EAE6DE] dark:border-[#232836] flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#4C5258] dark:text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.dictationPrefs.showWordMask}
                  onChange={(e) => updateDictationPrefs({ showWordMask: e.target.checked })}
                  className="accent-[#0F766E] w-4 h-4 rounded cursor-pointer"
                />
                Hiện khung độ dài từ (_ _ _ _)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.dictationPrefs.autoPlayNext}
                  onChange={(e) => updateDictationPrefs({ autoPlayNext: e.target.checked })}
                  className="accent-[#0F766E] w-4 h-4 rounded cursor-pointer"
                />
                Tự động phát câu tiếp theo
              </label>
            </div>
          </section>

          {/* SRS Settings */}
          <section className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 space-y-4">
            <h3 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA] flex items-center gap-2">
              <Layers className="w-4.5 h-4.5 sona-accent-text" />
              Ôn tập ngắt quãng SRS (SM-2)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Kiểu mặt trước thẻ SRS</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['audio-only', 'Nghe ẩn chữ (Thuần tai)'],
                      ['cloze-sentence', 'Câu ví dụ che cụm từ'],
                    ] as [SrsFrontMode, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`srs-front-${id}`}
                      onClick={() => updateLearningPrefs({ srsFrontMode: id })}
                      className={cn(
                        'px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer',
                        learningPrefs.srsFrontMode === id
                          ? 'sona-accent-bg border-transparent'
                          : 'bg-[#F6F4EF] dark:bg-[#191E28] border-[#E4E0D8] dark:border-[#262D3B] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300">Giới hạn số thẻ mỗi phiên</div>
                <div className="flex flex-wrap gap-1.5">
                  {([10, 20, 30, 0] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      data-testid={`srs-limit-${n}`}
                      onClick={() => updateLearningPrefs({ srsSessionLimit: n })}
                      className={cn(
                        'px-3 py-2 rounded-xl text-xs font-bold cursor-pointer',
                        learningPrefs.srsSessionLimit === n
                          ? 'sona-accent-bg'
                          : 'bg-[#F0EDE6] dark:bg-[#1C212C] text-[#4C5258] dark:text-slate-300'
                      )}
                    >
                      {n === 0 ? 'Không giới hạn' : `${n} thẻ`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#4C5258] dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={learningPrefs.srsSoundFx}
                onChange={(e) => updateLearningPrefs({ srsSoundFx: e.target.checked })}
                className="accent-[#0F766E] w-4 h-4 rounded cursor-pointer"
              />
              Phát âm thanh phản hồi nhẹ khi đánh giá thẻ
            </label>
          </section>
        </div>
      )}
    </div>
  );
};
