import React, { useEffect, useState } from 'react';
import { Search, ChevronDown, X, Menu } from 'lucide-react';
import { cn } from '../lib/utils';
import { useLearningStore } from '../store/useLearningStore';
import { DayNightToggle } from './lucian/DayNightToggle';
import { calcLevel } from './lucian/ProfileXpCard';
import { StreakFlameCard } from './lucian/StreakFlameCard';
import { useToast } from './lucian/LucianToastProvider';
import {
  SonaMark,
  IconHome,
  IconListen,
  IconRead,
  IconArticles,
  IconGrammar,
  IconWrite,
  IconSrs,
  IconProgress,
  IconProfile,
  IconPalette,
  IconBackup,
  IconStreak,
  IconLevel,
  IconShortcuts,
} from './icons/SonaIcons';
import type { NavTab } from '../types/learning';

interface LayoutProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  globalSearch: string;
  onGlobalSearchChange: (q: string) => void;
  inStudio?: boolean;
  children: React.ReactNode;
}

interface NavItem {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Học tập',
    items: [
      { id: 'dashboard', label: 'Trang chủ', shortLabel: 'Chính', icon: IconHome },
      { id: 'library', label: 'Luyện Nghe & Nói', shortLabel: 'Nghe', icon: IconListen },
      { id: 'reading', label: 'Đọc hiểu & Truyện', shortLabel: 'Đọc', icon: IconRead },
      { id: 'articles', label: 'Đọc mở rộng', shortLabel: 'Bài đọc', icon: IconArticles },
      { id: 'grammar', label: 'Ngữ pháp & Xây câu', shortLabel: 'Ngữ pháp', icon: IconGrammar },
      { id: 'writing', label: 'Luyện viết & Nhật ký', shortLabel: 'Viết', icon: IconWrite },
    ],
  },
  {
    title: 'Ôn tập',
    items: [
      { id: 'srs', label: 'Ôn tập SRS', shortLabel: 'SRS', icon: IconSrs },
      { id: 'progress', label: 'Tiến độ & Từ yếu', shortLabel: 'Tiến độ', icon: IconProgress },
    ],
  },
  {
    title: 'Cá nhân',
    items: [
      { id: 'profile', label: 'Hồ sơ cá nhân', shortLabel: 'Hồ sơ', icon: IconProfile },
      { id: 'customize', label: 'Tùy biến giao diện', shortLabel: 'Giao diện', icon: IconPalette },
      { id: 'backup', label: 'Sao lưu & Dữ liệu', shortLabel: 'Sao lưu', icon: IconBackup },
    ],
  },
];

const MOBILE_BOTTOM_TABS: NavItem[] = [
  { id: 'dashboard', label: 'Trang chủ', shortLabel: 'Chính', icon: IconHome },
  { id: 'library', label: 'Luyện Nghe & Nói', shortLabel: 'Nghe', icon: IconListen },
  { id: 'reading', label: 'Đọc hiểu & Truyện', shortLabel: 'Đọc', icon: IconRead },
  { id: 'srs', label: 'Ôn tập SRS', shortLabel: 'SRS', icon: IconSrs },
];

const DRAWER_ONLY_TABS: NavTab[] = ['articles', 'grammar', 'writing', 'progress', 'profile', 'customize', 'backup'];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onNavigate,
  globalSearch,
  onGlobalSearchChange,
  inStudio,
  children,
}) => {
  const { state, dueCards, todayMinutes, toggleTheme, checkInToday } = useLearningStore();
  const { showToast } = useToast();
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [openHeaderPopover, setOpenHeaderPopover] = useState<'streak' | null>(null);

  const hasSidebarBg = Boolean(state.sidebarTheme.imageDataUrl);
  const hasPageBg = Boolean(state.pageBackground.imageDataUrl);
  const goalPct = Math.min(100, Math.round((todayMinutes / Math.max(1, state.dailyGoalMinutes)) * 100));
  const { level } = calcLevel(state.xp);

  useEffect(() => {
    if (!openHeaderPopover && !mobileDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenHeaderPopover(null);
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openHeaderPopover, mobileDrawerOpen]);

  const handleNavigateAndClose = (tab: NavTab) => {
    setMobileDrawerOpen(false);
    setOpenHeaderPopover(null);
    onNavigate(tab);
  };

  const handleProfileClick = () => {
    setOpenHeaderPopover(null);
    setMobileDrawerOpen(false);
    onNavigate('profile');
  };

  const handleStreakClick = () => {
    if (window.matchMedia('(min-width: 768px)').matches) {
      setOpenHeaderPopover((p) => (p === 'streak' ? null : 'streak'));
    }
  };

  const renderSidebarContent = (testIdPrefix: string) => (
    <>
      {hasSidebarBg && (
        <>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center scale-105 pointer-events-none"
            style={{
              backgroundImage: `url("${state.sidebarTheme.imageDataUrl}")`,
              filter: `blur(${state.sidebarTheme.blurPx}px)`,
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundColor: `rgba(11, 13, 17, ${state.sidebarTheme.overlayOpacity})` }}
          />
        </>
      )}

      {/* Sona Brand Header */}
      <div
        className={cn(
          'relative z-10 h-16 px-5 flex items-center justify-between gap-3 border-b shrink-0',
          hasSidebarBg ? 'border-white/12' : 'border-[#EAE6DE] dark:border-[#1E232E]'
        )}
      >
        <div className="flex items-center gap-3">
          <SonaMark size={36} className="shrink-0" />
          <div>
            <div
              className={cn(
                'font-display font-extrabold text-[19px] leading-none tracking-tight',
                hasSidebarBg ? 'text-white' : 'text-[#171B1E] dark:text-[#F1EFEA]'
              )}
            >
              Sona<span className="text-[#D94E2A]">.</span>
            </div>
            <div
              className={cn(
                'text-[11px] font-medium mt-0.5',
                hasSidebarBg ? 'text-white/70' : 'text-[#6B7178] dark:text-slate-400'
              )}
            >
              Studio Tiếng Anh
            </div>
          </div>
        </div>

        {testIdPrefix === 'mobile-drawer-nav' && (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Đóng menu"
            className={cn(
              'p-1.5 rounded-xl cursor-pointer',
              hasSidebarBg
                ? 'text-white/80 hover:bg-white/15'
                : 'text-[#6B7178] hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C]'
            )}
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav className="relative z-10 flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {NAV_GROUPS.map((group, gi) => (
          <div key={group.title} className={cn(gi > 0 && 'pt-2')}>
            <div
              className={cn(
                'px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider',
                hasSidebarBg ? 'text-white/50' : 'text-[#8E8A82] dark:text-slate-500'
              )}
            >
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id && !inStudio;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigateAndClose(item.id)}
                    data-testid={`${testIdPrefix}-${item.id}`}
                    className={cn(
                      'w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-[13.5px] font-semibold transition-all cursor-pointer',
                      hasSidebarBg
                        ? active
                          ? 'sona-accent-bg shadow-sm'
                          : 'text-white/85 hover:bg-white/12 hover:text-white'
                        : active
                          ? 'sona-accent-soft sona-accent-text'
                          : 'text-[#4C5258] dark:text-slate-400 hover:bg-[#F6F4EF] dark:hover:bg-[#191E28] hover:text-[#171B1E] dark:hover:text-[#F1EFEA]'
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        size={18}
                        className={cn(
                          'shrink-0',
                          hasSidebarBg
                            ? active
                              ? 'text-white'
                              : 'text-white/75'
                            : active
                              ? 'sona-accent-text'
                              : ''
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'srs' && dueCards.length > 0 && (
                      <span
                        data-testid={testIdPrefix === 'sidebar-nav' ? 'sidebar-srs-badge' : undefined}
                        className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#D94E2A] text-white shrink-0"
                      >
                        {dueCards.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Daily Goal Progress Widget */}
      <div className="relative z-10 p-3 shrink-0">
        <div
          className={cn(
            'p-3.5 rounded-2xl border',
            hasSidebarBg
              ? 'bg-[#0B0D11]/55 border-white/15 backdrop-blur-md text-white'
              : 'bg-[#F6F4EF] dark:bg-[#161A23] border-[#E4E0D8] dark:border-[#232836]'
          )}
        >
          <div className="flex items-center justify-between mb-2">
            <span className={cn('text-xs font-semibold', hasSidebarBg ? 'text-white/85' : 'text-[#4C5258] dark:text-slate-300')}>
              Mục tiêu hôm nay
            </span>
            <span className={cn('text-xs font-bold font-mono', hasSidebarBg ? 'text-teal-300' : 'text-[#0F766E] dark:text-teal-400')}>
              {goalPct}%
            </span>
          </div>
          <div className={cn('h-2 w-full rounded-full overflow-hidden', hasSidebarBg ? 'bg-white/20' : 'bg-[#E4E0D8] dark:bg-[#232836]')}>
            <div
              className="h-full rounded-full sona-accent-bg transition-all duration-500"
              style={{ width: `${goalPct}%` }}
            />
          </div>
          <div className={cn('mt-2 flex items-center justify-between text-[11px]', hasSidebarBg ? 'text-white/75' : 'text-[#6B7178] dark:text-slate-400')}>
            <span className="font-mono">{todayMinutes.toFixed(1)}/{state.dailyGoalMinutes}p</span>
            <span className={cn('font-semibold flex items-center gap-1', hasSidebarBg ? 'text-amber-300' : 'text-[#9A5B13] dark:text-amber-400')}>
              <IconLevel size={13} /> {state.xp} XP
            </span>
          </div>
        </div>
      </div>
    </>
  );

  const mobileMenuActive = mobileDrawerOpen || (!inStudio && DRAWER_ONLY_TABS.includes(activeTab));

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex relative bg-[#F6F4EF] dark:bg-[#0B0D11] text-[#171B1E] dark:text-[#F1EFEA]">
      {/* Non-intrusive Page Background Layer (strictly behind opaque learning cards!) */}
      {hasPageBg && (
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
          <div
            className="absolute inset-0 bg-cover bg-center scale-105"
            style={{
              backgroundImage: `url("${state.pageBackground.imageDataUrl}")`,
              filter: `blur(${state.pageBackground.blurPx}px)`,
            }}
          />
          <div
            className="absolute inset-0 dark:hidden"
            style={{ backgroundColor: `rgba(246, 244, 239, ${state.pageBackground.overlayOpacity})` }}
          />
          <div
            className="absolute inset-0 hidden dark:block"
            style={{ backgroundColor: `rgba(11, 13, 17, ${state.pageBackground.overlayOpacity})` }}
          />
        </div>
      )}

      {/* Desktop Left Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r z-30 overflow-hidden transition-colors',
          hasSidebarBg
            ? 'border-white/15 bg-[#0B0D11] text-white'
            : 'border-[#E4E0D8] dark:border-[#1E232E] bg-white dark:bg-[#101319]'
        )}
      >
        {renderSidebarContent('sidebar-nav')}
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-w-0 w-full lg:pl-64 flex flex-col min-h-screen pb-20 lg:pb-8">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-[#101319]/95 backdrop-blur-md border-b border-[#E4E0D8] dark:border-[#1E232E] px-3 sm:px-4 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          {/* Mobile Hamburger + Brand */}
          <div className="flex items-center gap-1.5 lg:hidden shrink-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              data-testid="mobile-menu-btn"
              aria-label="Mở menu điều hướng"
              className="p-2 -ml-1 rounded-xl text-[#4C5258] dark:text-slate-300 hover:bg-[#F0EDE6] dark:hover:bg-[#191E28] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <SonaMark size={28} />
            <span className="font-display font-extrabold text-base tracking-tight">
              Sona<span className="text-[#D94E2A]">.</span>
            </span>
          </div>

          {/* Search Input */}
          <div className="hidden sm:flex flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-[#6B7178] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              maxLength={80}
              value={globalSearch}
              onChange={(e) => {
                onGlobalSearchChange(e.target.value);
                if (activeTab !== 'library' && e.target.value.trim().length > 0) {
                  onNavigate('library');
                }
              }}
              placeholder="Tìm bài học theo chủ đề hoặc từ khóa..."
              className="w-full pl-10 pr-8 py-2 rounded-xl bg-[#F6F4EF] dark:bg-[#191E28] text-sm text-[#171B1E] dark:text-[#F1EFEA] placeholder:text-[#8E8A82] border border-[#E4E0D8] dark:border-[#252B38] focus:border-[#0F766E] outline-none transition-all"
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => onGlobalSearchChange('')}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Right Status & Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Streak Pill — opens #379 StreakFlameCard popover on PC/Laptop */}
            <div className="relative">
              <button
                type="button"
                onClick={handleStreakClick}
                title="Chuỗi ngày tự học liên tiếp"
                data-testid="header-streak-btn"
                className={cn(
                  'flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-full bg-[#FDF3E7] dark:bg-amber-950/50 text-[#9A5B13] dark:text-amber-300 border border-[#F2D5AF] dark:border-amber-800/60 text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                  openHeaderPopover === 'streak' && 'ring-2 ring-[#D94E2A]/40'
                )}
              >
                <IconStreak size={14} className="text-[#D94E2A] shrink-0" />
                <span>{state.streakDays} ngày</span>
                <ChevronDown
                  className={cn(
                    'w-3 h-3 hidden md:block opacity-70 transition-transform',
                    openHeaderPopover === 'streak' && 'rotate-180'
                  )}
                />
              </button>

              {openHeaderPopover === 'streak' && (
                <div className="hidden md:block absolute right-0 top-full mt-2.5 z-50 w-[340px] drop-shadow-2xl">
                  <StreakFlameCard
                    streakDays={state.streakDays}
                    dailyMinutesByDate={state.dailyMinutesByDate}
                    checkedInDates={state.checkedInDates}
                    onCheckIn={() => {
                      const res = checkInToday();
                      showToast(
                        res.alreadyDone
                          ? 'Hôm nay bạn đã điểm danh rồi!'
                          : `Điểm danh thành công! Chuỗi ${res.streakDays} ngày (+15 XP)`
                      );
                    }}
                  />
                </div>
              )}
            </div>

            {/* Unified Profile & XP Pill — navigates directly to Hồ sơ cá nhân on PC & Mobile */}
            <button
              type="button"
              onClick={handleProfileClick}
              title="Mở Hồ sơ cá nhân & Giao diện"
              data-testid="open-profile-settings"
              className={cn(
                'flex items-center gap-2 pl-1 pr-1 sm:pr-3 py-1 rounded-full border transition-all cursor-pointer shrink-0',
                activeTab === 'profile' && !inStudio
                  ? 'bg-[#E9F2F0] dark:bg-teal-950/60 border-[#0F766E]/60 ring-2 ring-[#0F766E]/35'
                  : 'bg-[#F6F4EF] dark:bg-[#191E28] hover:bg-[#ECE8E0] dark:hover:bg-[#232938] border-[#E4E0D8] dark:border-[#262D3B]'
              )}
            >
              <span className="w-7 h-7 rounded-full bg-[#0F4C45] text-[#E6F4F1] font-display font-extrabold text-xs flex items-center justify-center overflow-hidden shrink-0">
                {state.profile.avatarDataUrl ? (
                  <img src={state.profile.avatarDataUrl} alt={state.profile.name} className="w-full h-full object-cover" />
                ) : (
                  (state.profile.name.trim()[0] || 'S').toUpperCase()
                )}
              </span>
              <span className="hidden md:inline text-xs font-bold text-[#171B1E] dark:text-[#F1EFEA] max-w-28 truncate">
                {state.profile.name}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E9F2F0] dark:bg-teal-950/70 text-[#0F4C45] dark:text-teal-300 text-[11px] font-bold">
                <IconLevel size={12} />
                Lv.{level} • {state.xp} XP
              </span>
            </button>

            <button
              onClick={() => setShowShortcuts(true)}
              title="Phím tắt luyện nghe"
              className="hidden sm:inline-flex p-2 rounded-xl text-[#6B7178] dark:text-slate-400 hover:bg-[#F0EDE6] dark:hover:bg-[#191E28] transition-colors cursor-pointer"
            >
              <IconShortcuts size={19} />
            </button>

            {/* Lucian #447 Day–night dark mode toggle */}
            <DayNightToggle isDark={state.theme === 'dark'} onToggle={toggleTheme} compact />
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 min-w-0 px-4 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 spacious items: 4 primary + Menu drawer trigger) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#101319]/95 backdrop-blur-md border-t border-[#E4E0D8] dark:border-[#1E232E] flex items-center justify-between py-1.5 px-2">
        {MOBILE_BOTTOM_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id && !inStudio;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigateAndClose(item.id)}
              className={cn(
                'relative flex-1 min-w-0 flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-xl text-[10px] font-semibold transition-colors cursor-pointer',
                active
                  ? 'text-[#0F766E] dark:text-teal-300'
                  : 'text-[#6B7178] dark:text-slate-400'
              )}
            >
              <Icon size={19} />
              <span className="truncate max-w-full">{item.shortLabel}</span>
              {item.id === 'srs' && dueCards.length > 0 && (
                <span className="absolute top-0.5 right-3 min-w-4 h-4 px-1 rounded-full bg-[#D94E2A] text-white text-[10px] font-bold flex items-center justify-center">
                  {dueCards.length}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          data-testid="mobile-bottom-menu-btn"
          className={cn(
            'relative flex-1 min-w-0 flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-xl text-[10px] font-semibold transition-colors cursor-pointer',
            mobileMenuActive
              ? 'text-[#0F766E] dark:text-teal-300'
              : 'text-[#6B7178] dark:text-slate-400'
          )}
        >
          <Menu className="w-[19px] h-[19px]" />
          <span className="truncate max-w-full">Menu</span>
        </button>
      </nav>

      {/* Mobile Slide-over Drawer (all 10 grouped sidebar items) */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          data-testid="mobile-sidebar-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside
            className={cn(
              'relative z-10 w-72 max-w-[85vw] h-full flex flex-col overflow-hidden border-r shadow-2xl',
              hasSidebarBg
                ? 'border-white/15 bg-[#0B0D11] text-white'
                : 'border-[#E4E0D8] dark:border-[#1E232E] bg-white dark:bg-[#101319]'
            )}
          >
            {renderSidebarContent('mobile-drawer-nav')}
          </aside>
        </div>
      )}

      {/* Outside-click backdrop for streak popover */}
      {openHeaderPopover && (
        <div
          className="hidden md:block fixed inset-0 z-10"
          onClick={() => setOpenHeaderPopover(null)}
        />
      )}

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] shadow-2xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg flex items-center gap-2">
                <IconShortcuts size={20} className="text-[#0F766E] dark:text-teal-400" />
                Phím tắt luyện nghe
              </h3>
              <button
                onClick={() => setShowShortcuts(false)}
                className="p-1.5 rounded-lg hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm">
              {[
                ['Space', 'Phát / Tạm dừng (khi không gõ chữ)'],
                ['Tab', 'Nghe lại câu hiện tại'],
                ['Alt + S', 'Nghe chậm lại tốc độ 0.7x'],
                ['Alt + H', 'Gợi ý từ tiếp theo'],
                ['Enter', 'Kiểm tra / Sang câu tiếp'],
                ['← / →', 'Tua lùi / Tua tới 3 giây'],
              ].map(([key, desc]) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 py-1.5 border-b border-[#EAE6DE] dark:border-[#232836] last:border-0"
                >
                  <span className="text-[#4C5258] dark:text-slate-300">{desc}</span>
                  <kbd className="px-2 py-1 rounded-lg bg-[#F6F4EF] dark:bg-[#1C212C] border border-[#E4E0D8] dark:border-[#2A3140] font-mono text-xs font-semibold shrink-0">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
