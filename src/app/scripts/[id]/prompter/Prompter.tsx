'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

const PX_PER_SPEED = 12; // px per second per speed step

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** Number persisted in localStorage; server render uses the default. */
function useStored(key: string, initial: number): [number, (v: number) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => null,
  );
  const v = raw !== null && !Number.isNaN(Number(raw)) ? Number(raw) : initial;
  const set = useCallback(
    (n: number) => {
      localStorage.setItem(key, String(n));
      listeners.forEach((l) => l());
    },
    [key],
  );
  return [v, set];
}

export function Prompter({ id, paragraphs }: { id: number; paragraphs: string[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useStored('prompter:speed', 4);
  const [font, setFont] = useStored('prompter:font', 40);
  const [mirror, setMirror] = useStored('prompter:mirror', 0);
  const [panel, setPanel] = useState(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const showPanel = useCallback(() => {
    setPanel(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setPanel(false), 3000);
  }, []);

  // Smooth auto-scroll.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let carry = 0;
    const step = (t: number) => {
      const el = scroller.current;
      if (el) {
        carry += ((t - last) / 1000) * speed * PX_PER_SPEED;
        const whole = Math.floor(carry);
        if (whole) {
          el.scrollTop += whole;
          carry -= whole;
        }
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) setPlaying(false);
      }
      last = t;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed]);

  // Keep the screen on.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const request = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
      } catch {
        /* not supported or denied: ignore */
      }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      lock?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    hideTimer.current = setTimeout(() => setPanel(false), 3000);
    return () => clearTimeout(hideTimer.current);
  }, []);

  return (
    <div className="fixed inset-0 bg-black text-white select-none" onPointerMove={showPanel}>
      <div
        ref={scroller}
        className="h-full overflow-y-auto px-6"
        onClick={() => {
          setPlaying((p) => !p);
          showPanel();
        }}
      >
        <div style={{ fontSize: font, transform: mirror ? 'scaleX(-1)' : undefined }} className="mx-auto max-w-3xl py-[45vh] text-center leading-snug font-semibold">
          {paragraphs.length === 0 ? (
            <p className="text-zinc-500">В сценарии нет текста</p>
          ) : (
            paragraphs.map((p, i) => (
              <p key={i} className="mb-[1em] whitespace-pre-line">
                {p}
              </p>
            ))
          )}
        </div>
      </div>

      {!playing && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-zinc-500">Нажми на текст, чтобы начать</div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-[40%] h-px bg-fuchsia-500/30" />

      <div
        className={`absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-zinc-950/90 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-sm transition-opacity ${panel ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      >
        <label className="flex items-center gap-3">
          <span className="w-20 text-zinc-400">Скорость</span>
          <input type="range" min={1} max={10} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="flex-1 accent-fuchsia-500" />
          <span className="w-6 text-right">{speed}</span>
        </label>
        <label className="flex items-center gap-3">
          <span className="w-20 text-zinc-400">Шрифт</span>
          <input type="range" min={24} max={72} step={2} value={font} onChange={(e) => setFont(Number(e.target.value))} className="flex-1 accent-fuchsia-500" />
          <span className="w-6 text-right">{font}</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => setPlaying((p) => !p)}>
            {playing ? '⏸ Пауза' : '▶️ Старт'}
          </button>
          <button
            className="btn-ghost"
            onClick={() => {
              scroller.current?.scrollTo({ top: 0 });
              setPlaying(false);
            }}
          >
            ⏮ С начала
          </button>
          <button className={`btn-ghost ${mirror ? 'border-fuchsia-500' : ''}`} onClick={() => setMirror(mirror ? 0 : 1)}>
            🪞 Зеркально
          </button>
          <Link href={`/scripts/${id}`} className="btn-ghost ml-auto">
            ✕ Выход
          </Link>
        </div>
      </div>
    </div>
  );
}
