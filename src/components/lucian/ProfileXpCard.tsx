// Lucian UX/UI Prompt #372 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#372
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import type { UserProfile } from '../../types/learning';
import './lucian-372.css';

interface ProfileXpCardProps {
  profile: UserProfile;
  totalXp: number;
  stats: { lessons: number; dueSrs: number; writings: number };
  onNavigateAction: (actionId: 'listen' | 'srs' | 'write') => void;
  onEditProfile: () => void;
}

export function calcLevel(totalXp: number): { level: number; curXp: number; needXp: number } {
  let lv = 1;
  let rem = Math.max(0, totalXp);
  let need = 100;
  while (rem >= need && lv < 50) {
    rem -= need;
    lv += 1;
    need += 20;
  }
  return { level: lv, curXp: rem, needXp: need };
}

export const ProfileXpCard: React.FC<ProfileXpCardProps> = ({
  profile,
  totalXp,
  stats,
  onNavigateAction,
  onEditProfile,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isUp, setIsUp] = useState(false);
  const [isFull, setIsFull] = useState(false);

  const { level, curXp, needXp } = useMemo(() => calcLevel(totalXp), [totalXp]);
  const prevLvRef = useRef(level);

  useEffect(() => {
    if (level > prevLvRef.current) {
      setIsFull(true);
      let t2 = 0;
      const t1 = window.setTimeout(() => {
        setIsFull(false);
        setIsUp(true);
        t2 = window.setTimeout(() => setIsUp(false), 1600);
      }, 450);
      prevLvRef.current = level;
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    prevLvRef.current = level;
  }, [level]);

  const initial = (profile.name.trim()[0] || 'S').toUpperCase();
  const pct = Math.min(100, (curXp / Math.max(1, needXp)) * 100);
  const levels = useMemo(() => Array.from({ length: 50 }, (_, i) => i + 1), []);

  return (
    <div
      ref={rootRef}
      className={`ux u372 ${isUp ? 'is-up' : ''} ${isFull ? 'is-full' : ''}`}
    >
      <button
        type="button"
        className="u372-edit"
        onClick={onEditProfile}
        aria-label="Chỉnh sửa hồ sơ & hình nền"
        title="Chỉnh sửa hồ sơ & hình nền"
        data-testid="profile-edit-btn"
      >
        <Pencil size={14} />
      </button>

      <div
        className="u372-pf"
        role="button"
        tabIndex={0}
        onClick={onEditProfile}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onEditProfile();
          }
        }}
        style={{ cursor: 'pointer' }}
        title="Mở hồ sơ cá nhân"
      >
        <div className="u372-av" aria-hidden="true">
          {profile.avatarDataUrl ? (
            <img src={profile.avatarDataUrl} alt={profile.name} />
          ) : (
            initial
          )}
          <span className="u372-ring" />
          <span className="u372-ring" />
        </div>
        <div className="u372-nm">
          <b>{profile.name}</b>
          <span>{profile.title}</span>
        </div>
      </div>

      <div className="u372-lv" aria-live="polite">
        <small>CẤP ĐỘ</small>
        <span className="u372-lw">
          <span
            className="u372-ls"
            style={{ transform: `translateY(${-(level - 1) * 30}px)` }}
          >
            {levels.map((lv) => (
              <i key={lv}>{lv}</i>
            ))}
          </span>
        </span>
      </div>

      <div
        className="u372-bar"
        role="progressbar"
        aria-label="Kinh nghiệm"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div className="u372-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="u372-nx">
        <span>
          {curXp} / {needXp} XP
        </span>
        <span>Còn {Math.max(0, needXp - curXp)} XP lên cấp</span>
      </div>
      <div className="u372-bn" aria-hidden="true">
        Lên cấp mới
      </div>
      <div className="u372-acts">
        <button
          type="button"
          className="u372-a"
          onClick={() => onNavigateAction('listen')}
        >
          <b>Bài nghe</b>
          <span>{stats.lessons} bài</span>
        </button>
        <button
          type="button"
          className="u372-a"
          onClick={() => onNavigateAction('srs')}
        >
          <b>Cần ôn SRS</b>
          <span>{stats.dueSrs} thẻ</span>
        </button>
        <button
          type="button"
          className="u372-a"
          onClick={() => onNavigateAction('write')}
        >
          <b>Bài viết</b>
          <span>{stats.writings} đã lưu</span>
        </button>
      </div>
    </div>
  );
};
