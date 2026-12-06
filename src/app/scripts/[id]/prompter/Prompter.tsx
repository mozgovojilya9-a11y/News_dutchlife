'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  buildLines,
  buildTimeline,
  DEFAULT_WPM,
  formatClock,
  MAX_WPM,
  MIN_WPM,
  offsetAt,
  unitsAt,
  wordAt,
  type Line,
} from '@/lib/prompter/timeline';

/** Where the line being read can sit, in % of the screen height: near the camera, a bit higher than centre, centre. */
const LINE_POSITIONS = [
  { value: 18, label: 'У камеры' },
  { value: 35, label: 'Выше центра' },
  { value: 50, label: 'Центр' },
];
const LINE_HEIGHT = 1.4;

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

const clampWpm = (n: number) => Math.min(MAX_WPM, Math.max(MIN_WPM, Math.round(n / 5) * 5));

function PlayIcon({ playing }: { playing: boolean }) {
  return playing ? (
    <svg viewBox="0 0 24 24" className="h-8 w-8" fill="currentColor" aria-hidden>
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="ml-1 h-8 w-8" fill="currentColor" aria-hidden>
      <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" />
    </svg>
  );
}

export function Prompter({ id, paragraphs }: { id: number; paragraphs: string[] }) {
  const { words, total } = useMemo(() => buildTimeline(paragraphs), [paragraphs]);

  const scroller = useRef<HTMLDivElement>(null);
  const spans = useRef<(HTMLSpanElement | null)[]>([]);
  const content = useRef<HTMLDivElement>(null);
  const units = useRef(0);
  const linesRef = useRef<Line[]>([]);
  const playingRef = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [cur, setCur] = useState(0);
  const [lineOf, setLineOf] = useState<number[]>([]);
  const [wpm, setWpm] = useStored('prompter:wpm', DEFAULT_WPM);
  const [font, setFont] = useStored('prompter:font', 44);
  const [mirror, setMirror] = useStored('prompter:mirror', 0);
  const [linePos, setLinePos] = useStored('prompter:line', 35);
  const [width, setWidth] = useStored('prompter:width', 100);
  const readingLine = linePos / 100;
  const [panel, setPanel] = useState(true);
  const [position, setPosition] = useState(0);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const showPanel = useCallback(() => {
    setPanel(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (playingRef.current) setPanel(false);
    }, 2500);
  }, []);

  /** Moves the text to time `u` and updates the highlight. */
  const seek = useCallback(
    (u: number) => {
      units.current = Math.min(total, Math.max(0, u));
      const el = scroller.current;
      if (el) el.scrollTop = offsetAt(linesRef.current, units.current);
      setCur(wordAt(words, units.current));
    },
    [total, words],
  );

  // Measure where each word landed, so lines can be highlighted and scrolled smoothly.
  useLayoutEffect(() => {
    const measure = () => {
      const tops = words.map((_, i) => spans.current[i]?.offsetTop ?? 0);
      const lines = buildLines(words, tops, font * LINE_HEIGHT);
      linesRef.current = lines;
      const map: number[] = [];
      lines.forEach((l, li) => {
        for (let i = l.first; i <= l.last; i++) map[i] = li;
      });
      setLineOf(map);
      const el = scroller.current;
      if (el) el.scrollTop = offsetAt(lines, units.current);
    };
    measure();
    // Re-measure when the width changes or the web font finishes loading and re-wraps the text.
    const ro = new ResizeObserver(measure);
    if (scroller.current) ro.observe(scroller.current);
    if (content.current) ro.observe(content.current);
    let alive = true;
    document.fonts?.ready.then(() => alive && measure());
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [words, font]);

  // Auto-scroll at the chosen pace.
  useEffect(() => {
    playingRef.current = playing;
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let shown = -1;
    const step = (t: number) => {
      units.current += ((t - last) / 1000) * (wpm / 60);
      last = t;
      const el = scroller.current;
      if (el) el.scrollTop = offsetAt(linesRef.current, units.current);
      const w = wordAt(words, units.current);
      if (w !== shown) {
        shown = w;
        setCur(w);
        setPosition(units.current);
      }
      if (units.current >= total) {
        setPlaying(false);
        setPanel(true);
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, wpm, total, words]);

  // 3-2-1 before starting from the top, so there is time to look into the camera.
  useEffect(() => {
    if (countdown === null) return;
    const t = setTimeout(() => {
      if (countdown <= 1) {
        setCountdown(null);
        setPlaying(true);
      } else setCountdown(countdown - 1);
    }, 800);
    return () => clearTimeout(t);
  }, [countdown]);

  const toggle = useCallback(() => {
    if (countdown !== null) {
      setCountdown(null);
      return;
    }
    if (playing) {
      setPlaying(false);
      setPanel(true);
      clearTimeout(hideTimer.current);
      return;
    }
    if (units.current >= total) seek(0);
    if (units.current < 0.5) setCountdown(3);
    else setPlaying(true);
    showPanel();
  }, [countdown, playing, total, seek, showPanel]);

  /** Jumps by `seconds` of speech (negative = back). */
  const skip = useCallback(
    (seconds: number) => {
      seek(units.current + (seconds * wpm) / 60);
      setPosition(units.current);
    },
    [seek, wpm],
  );

  const restart = useCallback(() => {
    setPlaying(false);
    setCountdown(null);
    seek(0);
    setPosition(0);
    setPanel(true);
  }, [seek]);

  // Keyboard and Bluetooth remotes (they send PageDown/PageUp, Enter or B):
  // start/pause — Space, Enter, PageDown, B; 5 s back — PageUp, ←; 5 s forward — →; speed — ↑/↓.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (['Space', 'Enter', 'NumpadEnter', 'PageDown', 'KeyB', 'MediaPlayPause'].includes(e.code)) {
        e.preventDefault();
        toggle();
      } else if (e.code === 'PageUp' || e.code === 'ArrowLeft') {
        e.preventDefault();
        skip(-5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        skip(5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setWpm(clampWpm(wpm + 5));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setWpm(clampWpm(wpm - 5));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, skip, wpm, setWpm]);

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

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  // Scrolling by hand while paused moves the start point.
  const onScroll = () => {
    if (playingRef.current) return;
    const el = scroller.current;
    if (!el) return;
    units.current = unitsAt(linesRef.current, el.scrollTop);
    setCur(wordAt(words, units.current));
    setPosition(units.current);
  };

  const curLine = lineOf[cur] ?? 0;
  const secondsLeft = ((total - position) / wpm) * 60;
  const secondsTotal = (total / wpm) * 60;
  let wordIndex = 0;

  return (
    <div className="fixed inset-0 bg-black text-white select-none" onPointerMove={showPanel}>
      <div ref={scroller} className="h-full overflow-y-auto px-6 [scrollbar-width:none]" onScroll={onScroll} onClick={toggle}>
        <div style={{ paddingTop: `${readingLine * 100}vh`, paddingBottom: `${(1 - readingLine) * 100}vh` }}>
          <div
            ref={content}
            className="relative mx-auto text-center font-semibold"
            style={{ fontSize: font, lineHeight: LINE_HEIGHT, maxWidth: `min(${width}%, 900px)`, transform: mirror ? 'scaleX(-1)' : undefined }}
          >
            {paragraphs.length === 0 ? (
              <p className="text-zinc-500">В сценарии нет текста</p>
            ) : (
              paragraphs.map((p, pi) => (
                <p key={pi} className="mb-[0.8em]">
                  {p
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((w) => {
                      const i = wordIndex++;
                      const line = lineOf[i] ?? 0;
                      const tone = line < curLine ? 'text-zinc-600' : line === curLine ? 'text-white' : 'text-zinc-400';
                      return (
                        <span
                          key={i}
                          ref={(el) => {
                            spans.current[i] = el;
                          }}
                          className={`transition-colors duration-300 ${tone}`}
                        >
                          {w}{' '}
                        </span>
                      );
                    })}
                </p>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Fades and reading-line markers */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black to-transparent" style={{ height: `${Math.min(22, linePos - 8)}vh` }} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[30vh] bg-gradient-to-t from-black to-transparent" />
      <div className="pointer-events-none absolute left-0 -translate-y-1/2 text-fuchsia-500" style={{ top: `${readingLine * 100}vh` }}>
        <svg viewBox="0 0 10 20" className="h-6 w-3" fill="currentColor"><path d="M0 0l10 10L0 20z" /></svg>
      </div>
      <div className="pointer-events-none absolute right-0 -translate-y-1/2 text-fuchsia-500" style={{ top: `${readingLine * 100}vh` }}>
        <svg viewBox="0 0 10 20" className="h-6 w-3" fill="currentColor"><path d="M10 0L0 10l10 10z" /></svg>
      </div>

      {(playing || !panel) && (
        <div className="pointer-events-none absolute top-[calc(0.75rem+env(safe-area-inset-top))] right-4 rounded-full bg-zinc-900/70 px-2.5 py-1 text-xs text-zinc-400 tabular-nums">
          {playing && <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />}
          {formatClock(secondsTotal - secondsLeft)} / {formatClock(secondsTotal)}
        </div>
      )}

      {countdown !== null && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span key={countdown} className="animate-ping text-[9rem] font-bold text-fuchsia-500 [animation-iteration-count:1] [animation-duration:0.8s]">
            {countdown}
          </span>
        </div>
      )}

      <div
        className={`absolute inset-x-0 bottom-0 bg-zinc-950/90 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-sm backdrop-blur transition-opacity duration-300 ${panel ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto flex max-w-xl flex-col gap-3">
          <div className="flex items-center justify-between text-zinc-400">
            <span>
              Осталось <b className="text-white tabular-nums">{formatClock(secondsLeft)}</b> из {formatClock(secondsTotal)}
            </span>
            <Link href={`/scripts/${id}`} className="rounded-lg px-2 py-1 hover:bg-zinc-800" aria-label="Выйти из суфлёра">
              ✕
            </Link>
          </div>

          <div className="flex items-center justify-center gap-4">
            <button onClick={restart} className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-800 hover:bg-zinc-700" aria-label="С начала">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
                <path d="M6 5h2v14H6zM20 5.5v13a1 1 0 0 1-1.53.85L9.5 12.85a1 1 0 0 1 0-1.7l8.97-5.5A1 1 0 0 1 20 5.5z" />
              </svg>
            </button>
            <button onClick={() => skip(-5)} className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold hover:bg-zinc-700" aria-label="Назад на 5 секунд">
              −5с
            </button>
            <button
              onClick={toggle}
              className="flex h-20 w-20 items-center justify-center rounded-full bg-fuchsia-600 shadow-lg shadow-fuchsia-900/50 hover:bg-fuchsia-500 active:scale-95"
              aria-label={playing ? 'Пауза' : 'Старт'}
            >
              <PlayIcon playing={playing || countdown !== null} />
            </button>
            <button onClick={() => skip(5)} className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold hover:bg-zinc-700" aria-label="Вперёд на 5 секунд">
              +5с
            </button>
            <button
              onClick={() => setMirror(mirror ? 0 : 1)}
              className={`flex h-12 w-12 items-center justify-center rounded-full ${mirror ? 'bg-fuchsia-900 text-fuchsia-200' : 'bg-zinc-800'} hover:bg-zinc-700`}
              aria-label="Зеркально"
              title="Зеркально"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M12 3v18M8 7L3 12l5 5V7zM16 7l5 5-5 5V7z" />
              </svg>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-16 text-zinc-400">Скорость</span>
            <button className="h-9 w-9 rounded-full bg-zinc-800 text-lg hover:bg-zinc-700" onClick={() => setWpm(clampWpm(wpm - 5))} aria-label="Медленнее">
              −
            </button>
            <input
              type="range"
              min={MIN_WPM}
              max={MAX_WPM}
              step={5}
              value={wpm}
              onChange={(e) => setWpm(Number(e.target.value))}
              className="flex-1 accent-fuchsia-500"
              aria-label="Слов в минуту"
            />
            <button className="h-9 w-9 rounded-full bg-zinc-800 text-lg hover:bg-zinc-700" onClick={() => setWpm(clampWpm(wpm + 5))} aria-label="Быстрее">
              +
            </button>
            <span className="w-20 text-right tabular-nums">
              {wpm} <span className="text-zinc-500">сл/мин</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-16 text-zinc-400">Шрифт</span>
            <input type="range" min={24} max={80} step={2} value={font} onChange={(e) => setFont(Number(e.target.value))} className="flex-1 accent-fuchsia-500" aria-label="Размер шрифта" />
            <span className="w-20 text-right tabular-nums">{font}</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-16 text-zinc-400">Ширина</span>
            <input type="range" min={50} max={100} step={5} value={width} onChange={(e) => setWidth(Number(e.target.value))} className="flex-1 accent-fuchsia-500" aria-label="Ширина текста" />
            <span className="w-20 text-right tabular-nums">{width}%</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-16 text-zinc-400">Строка</span>
            <div className="flex flex-1 gap-1 rounded-full bg-zinc-900 p-1">
              {LINE_POSITIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setLinePos(o.value)}
                  className={`flex-1 rounded-full px-2 py-1.5 text-xs ${linePos === o.value ? 'bg-fuchsia-600 text-white' : 'text-zinc-400 hover:text-white'}`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-zinc-500">
            Тап по тексту — старт/пауза. {wpm === DEFAULT_WPM ? 'Скорость по умолчанию — обычный темп разговорного ролика.' : `Обычный темп — ${DEFAULT_WPM} сл/мин.`}
            <span className="hidden md:inline"> Клавиатура и Bluetooth-пульт: пробел/PageDown — старт/пауза, ←/PageUp — назад 5 с, → — вперёд, ↑/↓ — скорость.</span>
            {linePos === 18 && <span className="block">«У камеры»: строка у верхнего края, взгляд почти в объектив фронтальной камеры.</span>}
          </p>
        </div>
      </div>
    </div>
  );
}
