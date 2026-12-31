// Lucian UX/UI Prompt #251 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#251
import React, { useEffect, useRef } from 'react';
import './lucian-251.css';

interface MobileScrollShowcaseProps {
  onSelectFeature: (target: 'input' | 'recall' | 'shadowing' | 'reading' | 'writing' | 'srs') => void;
}

const FEATURES: {
  id: 'input' | 'recall' | 'shadowing' | 'reading' | 'writing' | 'srs';
  title: string;
  desc: string;
  color: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'input',
    title: 'Nghe hiểu i+1',
    desc: 'Làm mờ chữ, nghe chậm 0.6x',
    color: '#10B981',
    icon: <circle cx="8" cy="8" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'recall',
    title: 'Chép chính tả',
    desc: 'Điền chỗ trống & gõ từng câu',
    color: '#0EA5E9',
    icon: (
      <path
        d="M3 13l1-3.5L11 2.5l2.5 2.5L6.5 12z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'shadowing',
    title: 'Shadowing AI',
    desc: 'Echo Mode & so sánh giọng',
    color: '#6366F1',
    icon: (
      <path
        d="M3 9a5 5 0 1 0 1.5-3.6M3 2.5v3h3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'reading',
    title: 'Đọc Room 7',
    desc: '12 tập truyện + Đúng/Sai',
    color: '#8B5CF6',
    icon: (
      <>
        <rect x="3" y="4" width="10" height="8.5" rx="1.8" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M6 7h4M6 9.5h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'writing',
    title: 'Xưởng Viết',
    desc: 'Xếp câu, sửa lỗi & 60 đề',
    color: '#EC4899',
    icon: <path d="M3 12l3-1 6-6-2-2-6 6-1 3z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />,
  },
  {
    id: 'srs',
    title: 'Ôn tập SRS',
    desc: 'Flashcard nghe trước lật sau',
    color: '#F59E0B',
    icon: (
      <>
        <circle cx="4" cy="8" r="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="12" cy="4" r="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="12" cy="12" r="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M6 7l4-2M6 9l4 2" stroke="currentColor" strokeWidth="1.6" />
      </>
    ),
  },
];

export const MobileScrollShowcase: React.FC<MobileScrollShowcaseProps> = ({ onSelectFeature }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const scRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const sc = scRef.current;
    if (!root || !sc) return;

    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targets = Array.from(root.querySelectorAll('[data-rv]'));
    if (rm || !('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-in'));
      return;
    }

    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
          } else if (e.rootBounds && e.boundingClientRect.top > e.rootBounds.bottom - 1) {
            e.target.classList.remove('is-in');
          }
        });
      },
      { root: sc, threshold: 0.16 }
    );
    targets.forEach((el) => io.observe(el));

    return () => io.disconnect();
  }, []);

  return (
    <div ref={rootRef} className="ux u251">
      <div ref={scRef} className="u251-sc" tabIndex={0} aria-label="Cuộn xem lộ trình 6 kỹ năng trên điện thoại">
        <div className="u251-hd" data-rv="">
          <small>Lộ trình Sona</small>
          <br />
          <h3>6 bước rèn đôi tai</h3>
          <p>Chạm vào từng kỹ năng để chuyển nhanh tới bài học phù hợp.</p>
        </div>
        <div className="u251-gd">
          {FEATURES.map((f, i) => (
            <button
              key={f.id}
              type="button"
              className="u251-cd"
              data-rv=""
              style={{ '--d': `${(i % 2) * 0.09}s` } as React.CSSProperties}
              onClick={() => onSelectFeature(f.id)}
            >
              <div className="u251-ic" style={{ background: f.color }}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  {f.icon}
                </svg>
              </div>
              <b>{f.title}</b>
              <span>{f.desc}</span>
            </button>
          ))}
        </div>
        <div className="u251-ft">
          <button type="button" onClick={() => onSelectFeature('input')}>
            Bắt đầu nghe ngay →
          </button>
        </div>
      </div>
    </div>
  );
};
