// Lucian UX/UI Prompt #421 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#421
import React, { useEffect, useRef } from 'react';
import './lucian-421.css';

const STRIP_ITEMS = [
  {
    label: 'Nghe hiểu i+1',
    w: 'w1',
    icon: (
      <>
        <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M5.5 6.5 9 12l3.5-5.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  {
    label: 'Chép chính tả',
    w: 'w2',
    icon: (
      <>
        <path d="M9 2.5 15 14H3z" fill="currentColor" />
        <path d="M9 14v2.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  {
    label: 'Shadowing',
    w: 'w3',
    icon: (
      <>
        <path d="M9 2 15 8l-6 8-6-8z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3 8h12M9 2v14" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </>
    ),
  },
  {
    label: 'Ôn tập SM-2',
    w: 'w4',
    icon: (
      <>
        <circle cx="9" cy="9" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="13.6" cy="4.4" r="2" fill="currentColor" />
      </>
    ),
  },
  {
    label: 'Nền tảng từ số 0',
    w: 'w5',
    icon: (
      <>
        <path d="M3.5 14.5C3.5 7 8 3.5 14.5 3.5 14.5 10 11 14.5 3.5 14.5z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3.5 14.5 10 8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  {
    label: '52 Tập Hội Thoại',
    w: 'w6',
    icon: (
      <>
        <rect x="2.5" y="2.5" width="5.5" height="5.5" rx="1" fill="currentColor" />
        <rect x="10" y="2.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <rect x="2.5" y="10" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <rect x="10" y="10" width="5.5" height="5.5" rx="1" fill="currentColor" />
      </>
    ),
  },
  {
    label: 'Đủ 4 Kỹ Năng',
    w: 'w7',
    icon: <path d="M2 12c3-1 5-3.5 7-8 2 4.5 4 7 7 8-3 .2-5 1.3-7 3-2-1.7-4-2.8-7-3z" fill="currentColor" />,
  },
  {
    label: '48 MP3 Bản xứ',
    w: 'w8',
    icon: (
      <>
        <path d="M3 12.5a6 6 0 0 1 12 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M9 3v2M3.6 5.6 5 7M14.4 5.6 13 7M1.5 15.5h15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
];

export const MarqueeStrip: React.FC = () => {
  const mqRef = useRef<HTMLDivElement>(null);
  const trRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = mqRef.current;
    const tr = trRef.current;
    if (!mq || !tr) return;

    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) return;

    let x = 0;
    let v = 32;
    let target = 32;
    let last = 0;
    let half = 0;
    let rafId = 0;

    const onEnter = () => { target = 0; };
    const onLeave = () => { target = 32; };
    mq.addEventListener('pointerenter', onEnter);
    mq.addEventListener('pointerleave', onLeave);

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const firstUl = tr.firstElementChild as HTMLElement | null;
      if (!half && firstUl) half = firstUl.offsetWidth;
      v += (target - v) * Math.min(1, dt * 3.2);
      x -= v * dt;
      if (half && x <= -half) x += half;
      tr.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      mq.removeEventListener('pointerenter', onEnter);
      mq.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  const renderList = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} aria-label={hidden ? undefined : 'Phương pháp và nguồn tài liệu'}>
      {STRIP_ITEMS.map((item) => (
        <li key={item.label} className={`u421-lg ${item.w}`}>
          <svg viewBox="0 0 18 18" aria-hidden="true">{item.icon}</svg>
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <section className="ux u421">
      <p className="u421-cp">Phương pháp cốt lõi &amp; hệ thống giáo trình</p>
      <div className="u421-mq" ref={mqRef}>
        <div className="u421-tr" ref={trRef}>
          {renderList(false)}
          {renderList(true)}
        </div>
      </div>
    </section>
  );
};
