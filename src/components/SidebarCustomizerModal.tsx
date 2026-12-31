import React, { useRef, useState } from 'react';
import {
  X,
  Upload,
  Image as ImageIcon,
  RotateCcw,
  User,
  AlertCircle,
  Loader2,
  Layers,
} from 'lucide-react';
import { useLearningStore } from '../store/useLearningStore';
import { useToast } from './lucian/LucianToastProvider';
import { IconPalette } from './icons/SonaIcons';

interface SidebarCustomizerModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: 'profile' | 'sidebar';
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

const EDITORIAL_PRESETS: { name: string; url: string }[] = [
  { name: 'Mặc định', url: '' },
  {
    name: 'Sương Pine',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#0F2B28'/><stop offset='.55' stop-color='#14423C'/><stop offset='1' stop-color='#0C1717'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><path d='M0 440 Q240 360 480 430 T800 400 V600 H0 Z' fill='#1B574F' opacity='.35'/><path d='M0 500 Q300 440 580 505 T800 480 V600 H0 Z' fill='#0A1E1C' opacity='.5'/></svg>`
    )}`,
  },
  {
    name: 'Gốm Terracotta',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#3B211A'/><stop offset='.55' stop-color='#693326'/><stop offset='1' stop-color='#231410'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><circle cx='650' cy='120' r='220' fill='#D96B43' opacity='.18'/><circle cx='140' cy='500' r='260' fill='#9E472A' opacity='.22'/></svg>`
    )}`,
  },
  {
    name: 'Đá phiến',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#1B2028'/><stop offset='.6' stop-color='#2A313D'/><stop offset='1' stop-color='#12161C'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><line x1='0' y1='140' x2='800' y2='90' stroke='#ffffff' stroke-opacity='.06' stroke-width='2'/><line x1='0' y1='320' x2='800' y2='270' stroke='#ffffff' stroke-opacity='.05' stroke-width='2'/><line x1='0' y1='490' x2='800' y2='440' stroke='#ffffff' stroke-opacity='.04' stroke-width='2'/></svg>`
    )}`,
  },
];

function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Chỉ hỗ trợ ảnh định dạng JPG, PNG, WebP hoặc GIF.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Ảnh quá lớn (tối đa 8 MB). Hãy chọn ảnh nhẹ hơn.';
  }
  return null;
}

function compressImageToDataUrl(file: File, maxWidth = 1080, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function verifyImageUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(false), 6000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
}

export const SidebarCustomizerModal: React.FC<SidebarCustomizerModalProps> = ({
  open,
  onClose,
  initialTab = 'profile',
}) => {
  const {
    state,
    updateProfile,
    updateSidebarTheme,
    updatePageBackground,
    setDailyGoalMinutes,
    updateDictationPrefs,
  } = useLearningStore();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'profile' | 'sidebar'>(initialTab);
  const [nameInput, setNameInput] = useState(state.profile.name);
  const [titleInput, setTitleInput] = useState(state.profile.title);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [bgTarget, setBgTarget] = useState<'page' | 'sidebar'>('page');
  const [urlInput, setUrlInput] = useState('');
  const [imageErr, setImageErr] = useState<string | null>(null);
  const [checkingUrl, setCheckingUrl] = useState(false);

  const bgFileRef = useRef<HTMLInputElement>(null);
  const avatarFileRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
      setNameInput(state.profile.name);
      setTitleInput(state.profile.title);
      setProfileErr(null);
      setImageErr(null);
    }
  }, [open, initialTab, state.profile.name, state.profile.title]);

  if (!open) return null;

  const isPage = bgTarget === 'page';
  const curTheme = isPage ? state.pageBackground : state.sidebarTheme;
  const applyBg = (url: string | null) => {
    if (isPage) {
      updatePageBackground({ imageDataUrl: url });
    } else {
      updateSidebarTheme({ imageDataUrl: url });
    }
  };

  const handleUploadBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageErr(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setImageErr(err);
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file, isPage ? 1280 : 720, isPage ? 0.78 : 0.8);
      applyBg(dataUrl);
      showToast({
        message: isPage ? 'Đã cập nhật ảnh nền trang!' : 'Đã cập nhật ảnh nền Sidebar!',
        undoLabel: 'Gỡ ảnh',
        undoneMessage: 'Đã gỡ ảnh nền',
        onUndo: () => applyBg(null),
      });
    } catch {
      setImageErr('Không thể xử lý ảnh này (có thể bộ nhớ trình duyệt đầy). Thử ảnh nhẹ hơn nhé.');
    }
  };

  const handleApplyUrl = async () => {
    setImageErr(null);
    const raw = urlInput.trim();
    if (!raw) {
      setImageErr('Vui lòng dán đường dẫn URL ảnh (http:// hoặc https://).');
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      setImageErr('Đường dẫn URL không hợp lệ.');
      return;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      setImageErr('Chỉ chấp nhận đường dẫn http:// hoặc https://.');
      return;
    }
    setCheckingUrl(true);
    const ok = await verifyImageUrl(parsed.toString());
    setCheckingUrl(false);
    if (!ok) {
      setImageErr('Không tải được ảnh từ URL này. Kiểm tra lại link hoặc tải ảnh từ máy.');
      return;
    }
    applyBg(parsed.toString());
    setUrlInput('');
    showToast(isPage ? 'Đã áp dụng ảnh nền trang!' : 'Đã áp dụng ảnh nền Sidebar!');
  };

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

  const handleSaveProfile = () => {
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
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] shadow-2xl max-w-lg w-full p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-extrabold text-lg flex items-center gap-2.5 text-[#171B1E] dark:text-[#F1EFEA]">
            <IconPalette size={20} className="text-[#0F766E] dark:text-teal-400" />
            Hồ sơ &amp; Không gian học Sona
          </h3>
          <button
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="p-1.5 rounded-xl text-slate-400 hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex gap-1.5 bg-[#F0EDE6] dark:bg-[#1C212C] p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              tab === 'profile'
                ? 'bg-white dark:bg-[#14171F] text-[#0F766E] dark:text-teal-300 shadow-xs'
                : 'text-slate-500'
            }`}
          >
            <User className="w-3.5 h-3.5" /> Hồ sơ cá nhân
          </button>
          <button
            type="button"
            onClick={() => setTab('sidebar')}
            data-testid="settings-tab-appearance"
            className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              tab === 'sidebar'
                ? 'bg-white dark:bg-[#14171F] text-[#0F766E] dark:text-teal-300 shadow-xs'
                : 'text-slate-500'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> Hình nền &amp; Hiển thị
          </button>
        </div>

        {/* ================= TAB 1: PROFILE ================= */}
        {tab === 'profile' ? (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#0F4C45] text-[#E6F4F1] font-display font-extrabold text-2xl flex items-center justify-center overflow-hidden shrink-0 ring-2 ring-[#0F766E]/25">
                {state.profile.avatarDataUrl ? (
                  <img src={state.profile.avatarDataUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  (nameInput.trim()[0] || 'S').toUpperCase()
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => avatarFileRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-[#0F4C45] hover:bg-[#0D403A] text-white text-xs font-bold cursor-pointer"
                >
                  Đổi ảnh đại diện
                </button>
                {state.profile.avatarDataUrl && (
                  <button
                    type="button"
                    onClick={() => updateProfile({ avatarDataUrl: null })}
                    className="px-3 py-2 rounded-xl bg-[#F0EDE6] dark:bg-[#1C212C] text-xs font-bold cursor-pointer"
                  >
                    Xóa ảnh
                  </button>
                )}
                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleUploadAvatar}
                  className="hidden"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <label>Tên hiển thị *</label>
                  <span className="font-mono text-slate-400">{nameInput.trim().length}/40</span>
                </div>
                <input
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
                <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <label>Mục tiêu học tập</label>
                  <span className="font-mono text-slate-400">{titleInput.trim().length}/60</span>
                </div>
                <input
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

              <div className="pt-2 border-t border-[#E4E0D8] dark:border-[#232836] space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                  <span>Mục tiêu nghe mỗi ngày</span>
                  <span className="text-[#0F766E] dark:text-teal-400 font-mono">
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
              </div>
            </div>

            {profileErr && (
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {profileErr}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#F0EDE6] dark:bg-[#1C212C] text-xs font-bold cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                className="px-5 py-2 rounded-xl bg-[#0F4C45] hover:bg-[#0D403A] text-white text-xs font-bold cursor-pointer"
              >
                Lưu hồ sơ
              </button>
            </div>
          </div>
        ) : (
          /* ================= TAB 2: PAGE BACKGROUND + SIDEBAR + DISPLAY ================= */
          <div className="space-y-4">
            {/* Switch between Page Background and Sidebar Wallpaper */}
            <div className="flex gap-1.5 bg-[#F0EDE6] dark:bg-[#1C212C] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setBgTarget('page');
                  setImageErr(null);
                }}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  isPage
                    ? 'bg-white dark:bg-[#14171F] text-[#0F766E] dark:text-teal-300 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Nền toàn trang
              </button>
              <button
                type="button"
                onClick={() => {
                  setBgTarget('sidebar');
                  setImageErr(null);
                }}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  !isPage
                    ? 'bg-white dark:bg-[#14171F] text-[#0F766E] dark:text-teal-300 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Nền Sidebar
              </button>
            </div>

            {isPage && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Ảnh nền chỉ hiển thị phía sau khung làm việc — toàn bộ <strong>thẻ bài học, câu hỏi và khu vực đọc/viết</strong> luôn giữ nền đặc sắc nét, không bị chìm chữ.
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => bgFileRef.current?.click()}
                data-testid="sidebar-upload-btn"
                className="px-4 py-2.5 rounded-xl bg-[#0F4C45] hover:bg-[#0D403A] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                <Upload className="w-4 h-4" /> Tải ảnh từ máy
              </button>
              <input
                ref={bgFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleUploadBg}
                className="hidden"
              />
              <div className="flex flex-1 gap-1.5">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (imageErr) setImageErr(null);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleApplyUrl()}
                  placeholder="Hoặc dán URL https://..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#F6F4EF] dark:bg-[#0B0D11] border border-[#E4E0D8] dark:border-[#232836] text-xs outline-none focus:border-[#0F766E]"
                />
                <button
                  type="button"
                  disabled={checkingUrl}
                  onClick={handleApplyUrl}
                  className="px-3 py-2 rounded-xl bg-[#171B1E] dark:bg-white text-white dark:text-[#171B1E] text-xs font-bold cursor-pointer disabled:opacity-60 flex items-center gap-1"
                >
                  {checkingUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Dùng'}
                </button>
              </div>
            </div>

            {imageErr && (
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {imageErr}
              </div>
            )}

            {/* Editorial Presets */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {EDITORIAL_PRESETS.map((p) => {
                const active = (curTheme.imageDataUrl || '') === p.url;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setImageErr(null);
                      applyBg(p.url || null);
                      showToast(p.url ? `Đã chọn: ${p.name}` : 'Đã khôi phục nền mặc định');
                    }}
                    className={`group relative h-18 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                      active
                        ? 'border-[#0F766E] ring-2 ring-[#0F766E]/25'
                        : 'border-[#E4E0D8] dark:border-[#232836] hover:border-[#0F766E]/60'
                    }`}
                  >
                    {p.url ? (
                      <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-[#F6F4EF] dark:bg-[#0B0D11] flex items-center justify-center text-xs text-slate-400 font-bold">
                        <ImageIcon className="w-4 h-4 mr-1" /> Sạch
                      </div>
                    )}
                    <span className="absolute inset-x-0 bottom-0 px-1 py-0.5 bg-slate-950/65 text-white text-[10px] font-bold truncate">
                      {p.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Overlay & Blur Sliders */}
            <div className="space-y-3 pt-1">
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{isPage ? 'Độ phủ nền (bảo vệ độ tương phản)' : 'Độ tối lớp phủ Sidebar'}</span>
                  <span className="font-mono text-[#0F766E] dark:text-teal-400">
                    {Math.round(curTheme.overlayOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={isPage ? 0.55 : 0.25}
                  max={isPage ? 0.92 : 0.85}
                  step={0.05}
                  value={curTheme.overlayOpacity}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (isPage) updatePageBackground({ overlayOpacity: v });
                    else updateSidebarTheme({ overlayOpacity: v });
                  }}
                  className="w-full accent-[#0F766E] cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Độ mờ ảnh nền (Blur)</span>
                  <span className="font-mono text-[#0F766E] dark:text-teal-400">
                    {curTheme.blurPx}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={isPage ? 14 : 12}
                  step={1}
                  value={curTheme.blurPx}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (isPage) updatePageBackground({ blurPx: v });
                    else updateSidebarTheme({ blurPx: v });
                  }}
                  className="w-full accent-[#0F766E] cursor-pointer"
                />
              </div>
            </div>

            {/* Learning Display Preferences */}
            <div className="pt-3 border-t border-[#E4E0D8] dark:border-[#232836] space-y-2.5">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Hiển thị khi luyện nghe chép
              </div>
              <label className="flex items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <span>Hiện khung độ dài từ (_ _ _ _)</span>
                <input
                  type="checkbox"
                  checked={state.dictationPrefs.showWordMask}
                  onChange={(e) => updateDictationPrefs({ showWordMask: e.target.checked })}
                  className="accent-[#0F766E] w-4 h-4 rounded cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <span>Tự động phát câu tiếp theo</span>
                <input
                  type="checkbox"
                  checked={state.dictationPrefs.autoPlayNext}
                  onChange={(e) => updateDictationPrefs({ autoPlayNext: e.target.checked })}
                  className="accent-[#0F766E] w-4 h-4 rounded cursor-pointer"
                />
              </label>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  if (isPage) {
                    updatePageBackground({ imageDataUrl: null, overlayOpacity: 0.8, blurPx: 4 });
                    showToast('Đã khôi phục nền trang mặc định!');
                  } else {
                    updateSidebarTheme({ imageDataUrl: null, overlayOpacity: 0.62, blurPx: 3 });
                    showToast('Đã khôi phục nền Sidebar mặc định!');
                  }
                }}
                className="px-3.5 py-2 rounded-xl bg-[#F0EDE6] dark:bg-[#1C212C] text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Mặc định
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl bg-[#0F4C45] hover:bg-[#0D403A] text-white text-xs font-bold cursor-pointer"
              >
                Xong
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
