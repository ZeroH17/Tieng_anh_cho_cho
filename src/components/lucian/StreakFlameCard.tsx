// Lucian UX/UI Prompt #379 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#379
import React, { useEffect, useMemo, useRef } from 'react';
import { getTodayKey } from '../../lib/utils';
import './lucian-379.css';

interface StreakFlameCardProps {
  streakDays: number;
  dailyMinutesByDate: Record<string, number>;
  checkedInDates: string[];
  onCheckIn: () => void;
}

const WEEK_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function getCurrentWeekKeys(): { key: string; label: string; isToday: boolean }[] {
  const now = new Date();
  const todayKey = getTodayKey(now);
  const dow = now.getDay(); // 0=Sun..6=Sat
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const mon = new Date(now);
  mon.setDate(now.getDate() + diffToMon);
  return WEEK_LABELS.map((label, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    const key = getTodayKey(d);
    return { key, label, isToday: key === todayKey };
  });
}

export const StreakFlameCard: React.FC<StreakFlameCardProps> = ({
  streakDays,
  dailyMinutesByDate,
  checkedInDates,
  onCheckIn,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const flareRef = useRef(0);
  const doneRef = useRef(0);
  const uidRef = useRef(`u379${Math.random().toString(36).slice(2, 7)}`);

  const week = useMemo(() => getCurrentWeekKeys(), []);
  const checkedSet = useMemo(() => new Set(checkedInDates), [checkedInDates]);
  const todayKey = getTodayKey();
  const todayCheckedIn = checkedSet.has(todayKey);

  const dayStatuses = week.map((d) => ({
    ...d,
    on: checkedSet.has(d.key) || (dailyMinutesByDate[d.key] ?? 0) >= 0.5,
  }));
  const doneCount = dayStatuses.filter((d) => d.on).length;
  doneRef.current = doneCount;

  // Build 0..maxStreak reel
  const cappedStreak = Math.min(99, Math.max(0, streakDays));
  const numbers = useMemo(() => Array.from({ length: 100 }, (_, i) => i), []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const svg = root.querySelector('.u379-fl svg') as SVGSVGElement;
    const uid = uidRef.current;

    const defs = svg.querySelector('defs')!;
    defs.innerHTML =
      `<linearGradient id="${uid}o" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FF7A1A"/><stop offset=".55" stop-color="#F5462A"/><stop offset="1" stop-color="#D9262B"/></linearGradient>` +
      `<linearGradient id="${uid}m" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFC24A"/><stop offset="1" stop-color="#FF8A1F"/></linearGradient>` +
      `<linearGradient id="${uid}c" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFFBEA"/><stop offset="1" stop-color="#FFE27A"/></linearGradient>`;

    const layers = [
      { el: svg.querySelector('.u379-fo')!, g: 'o', w: 40, h: 126, ph: 0, sw: 1 },
      { el: svg.querySelector('.u379-fm')!, g: 'm', w: 28, h: 88, ph: 1.7, sw: 0.8 },
      { el: svg.querySelector('.u379-fc')!, g: 'c', w: 15, h: 48, ph: 3.1, sw: 0.55 },
    ];
    layers.forEach((L) => L.el.setAttribute('fill', `url(#${uid}${L.g})`));

    const PRO = [
      [0.05, 0.6],
      [0.19, 0.96],
      [0.37, 1],
      [0.55, 0.8],
      [0.71, 0.52],
      [0.85, 0.26],
    ];
    const CX = 60;
    const BASE = 138;

    const outline = (L: (typeof layers)[number], t: number) => {
      const flare = flareRef.current;
      const w = L.w * (1 + flare * 0.08);
      const h = L.h * (1 + flare * 0.2);
      const sw = (f: number) =>
        (Math.sin(t * 1.7 + L.ph) * 0.6 + Math.sin(t * 2.9 + L.ph * 2) * 0.4) *
        h *
        0.13 *
        L.sw *
        Math.pow(f, 1.5);
      const R: number[][] = [];
      const Lf: number[][] = [];
      PRO.forEach((q) => {
        const f = q[0];
        const y = BASE - f * h;
        const x = q[1] * w;
        const s0 = sw(f);
        R.push([CX + x + s0 + Math.sin(t * 6.1 + f * 7 + L.ph) * w * 0.07 * f, y]);
        Lf.unshift([CX - x + s0 - Math.sin(t * 5.3 + f * 6 + L.ph + 2) * w * 0.07 * f, y]);
      });
      const tip = [
        CX + sw(1) + Math.sin(t * 4.3 + L.ph) * w * 0.12,
        BASE - h * (1 + Math.sin(t * 5.2 + L.ph) * 0.035),
      ];
      const P = [[CX, BASE], ...R, tip, tip, ...Lf];
      const n = P.length;
      let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
      for (let i = 0; i < n; i++) {
        const a = P[(i - 1 + n) % n];
        const b = P[i];
        const c = P[(i + 1) % n];
        const e = P[(i + 2) % n];
        d += ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
      }
      L.el.setAttribute('d', `${d}Z`);
    };

    const spg = svg.querySelector('.u379-sp')!;
    spg.innerHTML = '';
    const sparksArr: { el: SVGCircleElement; t0: number; life: number; x: number; dx: number; r: number }[] = [];
    for (let k = 0; k < 7; k++) {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      spg.appendChild(c);
      sparksArr.push({ el: c, t0: -1, life: 1000, x: CX, dx: 0, r: 1 });
    }

    const updateSparks = (now: number) => {
      const flare = flareRef.current;
      const done = doneRef.current;
      sparksArr.forEach((p, k) => {
        const on = k < 2 + Math.round(done * 0.7 + flare * 3);
        if (p.t0 < 0 || now - p.t0 > p.life) {
          if (!on) {
            p.el.setAttribute('r', '0');
            p.t0 = -1;
            return;
          }
          p.t0 = now + Math.random() * 600;
          p.life = 900 + Math.random() * 700;
          p.x = CX + (Math.random() - 0.5) * 30;
          p.dx = (Math.random() - 0.5) * 30;
          p.r = 1 + Math.random() * 1.6;
        }
        const q = (now - p.t0) / p.life;
        if (q < 0) {
          p.el.setAttribute('r', '0');
          return;
        }
        p.el.setAttribute('cx', (p.x + p.dx * q + Math.sin(q * 9 + k) * 3).toFixed(1));
        p.el.setAttribute('cy', (BASE - 70 - q * 80).toFixed(1));
        p.el.setAttribute('r', (p.r * (1 - q)).toFixed(2));
        p.el.setAttribute('opacity', (1 - q).toFixed(2));
      });
    };

    if (rm) {
      layers.forEach((L) => outline(L, 0));
      return;
    }

    let vis = true;
    let rafId = 0;
    const io =
      'IntersectionObserver' in window
        ? new IntersectionObserver((es) => {
            vis = es[0]?.isIntersecting ?? true;
          })
        : null;
    io?.observe(root);

    const frame = (now: number) => {
      if (vis) {
        const t = now / 1000;
        flareRef.current = Math.max(0, flareRef.current - 0.02);
        layers.forEach((L) => outline(L, t));
        updateSparks(now);
      }
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      io?.disconnect();
    };
  }, []);

  const handleClick = () => {
    flareRef.current = 1;
    onCheckIn();
  };

  const scale = 0.8 + doneCount * 0.05;

  return (
    <div ref={rootRef} className={`ux u379 ${doneCount >= 7 ? 'is-week' : ''}`}>
      <div
        className="u379-glow"
        aria-hidden="true"
        style={{
          opacity: 0.4 + doneCount * 0.09,
          transform: `scale(${(0.8 + doneCount * 0.06).toFixed(2)})`,
        }}
      />
      <div
        className="u379-fl"
        aria-hidden="true"
        style={{ transform: `scale(${scale.toFixed(2)})` }}
      >
        <svg viewBox="0 0 120 144">
          <defs />
          <g className="u379-sp" />
          <path className="u379-fo" />
          <path className="u379-fm" />
          <path className="u379-fc" />
        </svg>
      </div>
      <div className="u379-ct" aria-live="polite">
        <span className="u379-nw">
          <span
            className="u379-ns"
            style={{ transform: `translateY(${-cappedStreak * 44}px)` }}
          >
            {numbers.map((n) => (
              <i key={n}>{n}</i>
            ))}
          </span>
        </span>
        <b>ngày liên tiếp</b>
      </div>
      <div className="u379-wk">
        {dayStatuses.map((d) => (
          <div key={d.key}>
            <div className="u379-dy">{d.label}</div>
            <div className={`u379-dt ${d.on ? 'is-on' : ''} ${d.isToday ? 'is-today' : ''}`} />
          </div>
        ))}
      </div>
      <div className="u379-bd">Đủ 7 ngày!</div>
      <button
        type="button"
        className="u379-go"
        disabled={todayCheckedIn}
        onClick={handleClick}
        data-testid="streak-checkin-btn"
      >
        {todayCheckedIn ? 'Đã điểm danh hôm nay ✓' : 'Điểm danh hôm nay (+15 XP)'}
      </button>
    </div>
  );
};
