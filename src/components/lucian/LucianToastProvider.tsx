// Lucian UX/UI Prompt #435 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#435
import React, { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import './lucian-435.css';

export interface ToastOptions {
  message: string;
  undoLabel?: string;
  undoneMessage?: string;
  onUndo?: () => void;
  durationMs?: number;
}

interface ToastContextValue {
  showToast: (opts: ToastOptions | string) => void;
}

const ToastContext = createContext<ToastContextValue>({ showToast: () => {} });

interface InternalToast {
  el: HTMLDivElement;
  tm: number;
  t0: number;
  left: number;
  gone?: boolean;
  undone?: boolean;
  dx?: number;
  v?: number;
}

export const LucianToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const rgRef = useRef<HTMLElement>(null);
  const apiRef = useRef<(opts: ToastOptions | string) => void>(() => {});

  useEffect(() => {
    const root = rootRef.current;
    const rg = rgRef.current;
    if (!root || !rg) return;

    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const H = 56;
    const GAP = 8;
    const MAX = 3;
    const toasts: InternalToast[] = [];
    let open = false;
    let paused = false;
    let leaveT = 0;

    const layout = () => {
      const live = toasts.filter((t) => !t.gone);
      const n = live.length;
      live.forEach((t, k) => {
        const i = n - 1 - k;
        const y = open ? -i * (H + GAP) : -i * 11;
        const s = open ? 1 : 1 - i * 0.055;
        t.el.style.setProperty('--y', `${y}px`);
        t.el.style.setProperty('--s', s.toFixed(3));
        t.el.style.setProperty('--o', i < MAX ? '1' : '0');
        t.el.style.zIndex = String(20 - i);
        t.el.classList.toggle('is-back', !open && i > 0);
      });
      rg.style.height = `${open && n > 1 ? n * H + (n - 1) * GAP : H + 20}px`;
    };

    const startTimer = (t: InternalToast) => {
      window.clearTimeout(t.tm);
      t.t0 = Date.now();
      if (!paused) {
        t.tm = window.setTimeout(() => {
          if (root.isConnected) dismiss(t);
        }, t.left);
      }
    };

    const setBar = (t: InternalToast, ms: number) => {
      const pb = t.el.querySelector('.u435-pb') as HTMLElement;
      pb.innerHTML = `<i style="animation-duration:${ms}ms"></i>`;
      t.left = ms;
      startTimer(t);
    };

    const dismiss = (t: InternalToast, dir = 0, quiet = false) => {
      if (t.gone) return;
      t.gone = true;
      window.clearTimeout(t.tm);
      const el = t.el;
      el.style.pointerEvents = 'none';
      const done = () => {
        el.remove();
        const idx = toasts.indexOf(t);
        if (idx >= 0) toasts.splice(idx, 1);
      };
      layout();
      if (rm || !el.animate) {
        done();
        return;
      }
      const y = el.style.getPropertyValue('--y') || '0px';
      const s = Number(el.style.getPropertyValue('--s') || '1');
      if (dir) {
        const vel = Math.max(1.2, Math.abs(t.v || 0));
        const dist = 380;
        const dur = Math.max(160, Math.min(320, dist / vel));
        el.classList.add('is-drag');
        el.animate(
          [
            { transform: `translate3d(${t.dx || 0}px,${y},0) scale(${s})`, opacity: 1 },
            { transform: `translate3d(${dir * dist}px,${y},0) scale(${s}) rotate(${dir * 6}deg)`, opacity: 0 },
          ],
          { duration: dur, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }
        ).onfinish = done;
      } else {
        el.animate(
          [
            { opacity: quiet ? 0 : 1 },
            { transform: `translate3d(0,calc(${y} + 14px),0) scale(${s * 0.94})`, opacity: 0 },
          ],
          { duration: 260, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }
        ).onfinish = done;
      }
    };

    const attachSwipe = (t: InternalToast) => {
      const el = t.el;
      let on = false;
      let x0 = 0;
      let last: Array<[number, number]> = [];
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || (e.target as HTMLElement).closest('button') || t.gone) return;
        on = true;
        x0 = e.clientX;
        t.dx = 0;
        t.v = 0;
        last = [[e.clientX, e.timeStamp]];
        el.classList.add('is-drag');
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      });
      el.addEventListener('pointermove', (e) => {
        if (!on) return;
        t.dx = e.clientX - x0;
        last.push([e.clientX, e.timeStamp]);
        if (last.length > 5) last.shift();
        el.style.setProperty('--x', `${t.dx.toFixed(1)}px`);
        el.style.opacity = String(Math.max(0.35, 1 - Math.abs(t.dx) / 320));
      });
      const end = () => {
        if (!on) return;
        on = false;
        const a = last[0];
        const b = last[last.length - 1];
        t.v = b && a && b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) : 0;
        el.style.opacity = '';
        if (Math.abs(t.dx || 0) > 80 || Math.abs(t.v) > 0.6) {
          dismiss(t, (Math.abs(t.v) > 0.6 ? t.v : t.dx || 0) > 0 ? 1 : -1);
          return;
        }
        el.classList.remove('is-drag');
        el.style.setProperty('--x', '0px');
        t.dx = 0;
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    };

    const setOpen = (v: boolean) => {
      if (open === v) return;
      open = v;
      paused = v;
      rg.classList.toggle('is-paused', v);
      toasts.forEach((t) => {
        if (t.gone) return;
        if (v) {
          window.clearTimeout(t.tm);
          t.left = Math.max(500, t.left - (Date.now() - t.t0));
        } else {
          startTimer(t);
        }
      });
      layout();
    };

    const onEnter = () => {
      window.clearTimeout(leaveT);
      setOpen(true);
    };
    const onLeave = () => {
      window.clearTimeout(leaveT);
      leaveT = window.setTimeout(() => {
        if (!rg.contains(document.activeElement)) setOpen(false);
      }, 120);
    };
    const onFocusIn = () => setOpen(true);
    const onFocusOut = (e: FocusEvent) => {
      if (!rg.contains(e.relatedTarget as Node | null)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const el = (e.target as HTMLElement).closest('.u435-t');
      const found = toasts.find((x) => x.el === el);
      if (found && !found.gone) {
        e.preventDefault();
        e.stopPropagation();
        dismiss(found);
      }
    };

    rg.addEventListener('pointerenter', onEnter);
    rg.addEventListener('pointerleave', onLeave);
    rg.addEventListener('focusin', onFocusIn);
    rg.addEventListener('focusout', onFocusOut);
    rg.addEventListener('keydown', onKeyDown);

    apiRef.current = (rawOpts) => {
      const opts: ToastOptions = typeof rawOpts === 'string' ? { message: rawOpts } : rawOpts;
      const el = document.createElement('div');
      el.className = 'u435-t';
      el.setAttribute('role', 'status');
      el.innerHTML =
        '<span class="u435-ic" aria-hidden="true">' +
        '<span class="ok"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg></span>' +
        '<span class="bk"><svg viewBox="0 0 24 24"><path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5h9a5.5 5.5 0 0 1 0 11H11"/></svg></span>' +
        '</span>' +
        '<span class="u435-tx"><b></b><b aria-hidden="true"></b></span>' +
        (opts.onUndo ? '<button type="button" class="u435-un"></button>' : '') +
        '<button type="button" class="u435-x" aria-label="Đóng thông báo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
        '<span class="u435-pb" aria-hidden="true"></span>';

      const bs = el.querySelectorAll('.u435-tx b');
      bs[0].textContent = opts.message;
      bs[1].textContent = opts.undoneMessage || 'Đã hoàn tác';
      const t: InternalToast = { el, tm: 0, t0: Date.now(), left: opts.durationMs ?? 4200 };

      el.querySelector('.u435-x')?.addEventListener('click', () => dismiss(t));
      const undoBtn = el.querySelector('.u435-un');
      if (undoBtn && opts.onUndo) {
        undoBtn.textContent = opts.undoLabel || 'Hoàn tác';
        undoBtn.addEventListener('click', () => {
          if (t.undone) return;
          t.undone = true;
          opts.onUndo?.();
          el.classList.add('is-undo');
          bs[0].setAttribute('aria-hidden', 'true');
          bs[1].removeAttribute('aria-hidden');
          setBar(t, 2000);
        });
      }

      attachSwipe(t);
      toasts.push(t);
      if (!rm) {
        el.classList.add('is-in');
        el.style.setProperty('--y', '84px');
        el.style.setProperty('--s', '.9');
        el.style.setProperty('--o', '0');
        el.style.transition = 'none';
        rg.appendChild(el);
        void el.offsetWidth;
        el.style.transition = '';
      } else {
        rg.appendChild(el);
      }
      setBar(t, opts.durationMs ?? 4200);
      const live = toasts.filter((x) => !x.gone);
      if (live.length > MAX) dismiss(live[0], 0, true);
      layout();
    };

    return () => {
      window.clearTimeout(leaveT);
      toasts.forEach((t) => {
        window.clearTimeout(t.tm);
        t.el.remove();
      });
      toasts.length = 0;
      rg.removeEventListener('pointerenter', onEnter);
      rg.removeEventListener('pointerleave', onLeave);
      rg.removeEventListener('focusin', onFocusIn);
      rg.removeEventListener('focusout', onFocusOut);
      rg.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const showToast = useCallback((opts: ToastOptions | string) => {
    apiRef.current(opts);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="ux u435" ref={rootRef}>
        <section className="u435-rg" ref={rgRef} aria-label="Thông báo" />
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
