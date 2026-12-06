'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

// Chrome and Edge fire `beforeinstallprompt` once, early; keep it so the button can open the install dialog later.
let deferred: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    notify();
  });
}
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

type Os = 'mac' | 'windows' | 'android' | 'ios' | 'other';
type Browser = 'chrome' | 'edge' | 'safari' | 'firefox' | 'other';

function detect(): { os: Os; browser: Browser } {
  const ua = navigator.userAgent;
  const os: Os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
    ? 'ios'
    : /Android/.test(ua)
      ? 'android'
      : /Mac OS X|Macintosh/.test(ua)
        ? 'mac'
        : /Windows/.test(ua)
          ? 'windows'
          : 'other';
  const browser: Browser = /Edg\//.test(ua) ? 'edge' : /Firefox|FxiOS/.test(ua) ? 'firefox' : /Chrome|CriOS/.test(ua) ? 'chrome' : /Safari/.test(ua) ? 'safari' : 'other';
  return { os, browser };
}

const RELEASES = 'https://github.com/mozgovojilya9-a11y/News_dutchlife/releases/latest/download';
export const DOWNLOADS = {
  mac: { href: `${RELEASES}/Novostnaya-Kuhnya-Mac.dmg`, label: 'Скачать для Mac', note: '.dmg · Apple M1–M4 и Intel' },
  windows: { href: `${RELEASES}/Novostnaya-Kuhnya-Windows.exe`, label: 'Скачать для Windows', note: '.exe · Windows 10 и 11' },
} as const;

function DesktopDownloads({ primary }: { primary: 'mac' | 'windows' | null }) {
  const order: ('mac' | 'windows')[] = primary === 'windows' ? ['windows', 'mac'] : ['mac', 'windows'];
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row">
      {order.map((k) => {
        const d = DOWNLOADS[k];
        const main = primary === null || k === primary;
        return (
          <a
            key={k}
            href={d.href}
            className={
              main
                ? 'flex items-center gap-3 rounded-2xl bg-fuchsia-600 px-7 py-4 text-left text-white shadow-lg shadow-fuchsia-900/50 hover:bg-fuchsia-500 active:scale-95'
                : 'flex items-center gap-3 rounded-2xl border border-zinc-700 px-5 py-3 text-left text-zinc-200 hover:border-fuchsia-500'
            }
          >
            <DownloadIcon />
            <span>
              <span className={`block font-semibold ${main ? 'text-lg' : ''}`}>{d.label}</span>
              <span className={`block text-xs ${main ? 'text-fuchsia-100/80' : 'text-zinc-500'}`}>{d.note}</span>
            </span>
          </a>
        );
      })}
    </div>
  );
}

const OS_NAME: Record<Os, string> = { mac: 'Mac', windows: 'Windows', android: 'Android', ios: 'iPhone', other: 'компьютер' };

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}

/** What this browser should do to install; null when the install button can do it. */
function manualSteps(os: Os, browser: Browser): string | null {
  if (os === 'ios') return browser === 'safari' ? 'Нажми «Поделиться» внизу экрана → «На экран „Домой“».' : 'Открой эту страницу в Safari, нажми «Поделиться» → «На экран „Домой“».';
  if (os === 'mac' && browser === 'safari') return 'В меню Safari: Файл → «Добавить в Dock…» (macOS 14 Sonoma и новее). Или открой страницу в Chrome.';
  if (browser === 'firefox') return 'Firefox не умеет устанавливать приложения. Открой эту страницу в Chrome или Edge.';
  if (browser === 'edge') return 'Нажми значок установки справа в адресной строке или меню ⋯ → «Приложения» → «Установить этот сайт как приложение».';
  if (browser === 'chrome') return 'Нажми значок установки справа в адресной строке (монитор со стрелкой) или меню ⋮ → «Установить приложение».';
  return 'Открой эту страницу в Chrome или Edge и нажми «Установить».';
}

export function InstallButton() {
  const snap = useSyncExternalStore(
    subscribe,
    () => {
      const { os, browser } = detect();
      const standalone = window.matchMedia('(display-mode: standalone)').matches;
      return `${os}|${browser}|${deferred ? 1 : 0}|${installed || standalone ? 1 : 0}`;
    },
    () => null,
  );

  if (snap === null) return <div className="h-16" />;
  const [os, browser, canPrompt, isInstalled] = snap.split('|') as [Os, Browser, string, string];

  // Computers get the real installer files.
  if (os === 'mac' || os === 'windows' || os === 'other') return <DesktopDownloads primary={os === 'other' ? null : os} />;

  if (isInstalled === '1') {
    return (
      <div className="flex flex-col items-center gap-3">
        <p className="text-lg text-emerald-400">✓ Приложение установлено</p>
        <Link href="/" className="btn-primary px-6">
          Открыть
        </Link>
      </div>
    );
  }

  if (canPrompt === '1') {
    return (
      <button
        onClick={async () => {
          const e = deferred;
          if (!e) return;
          await e.prompt();
          const { outcome } = await e.userChoice;
          if (outcome === 'accepted') installed = true;
          deferred = null;
          notify();
        }}
        className="flex items-center gap-3 rounded-2xl bg-fuchsia-600 px-8 py-4 text-lg font-semibold text-white shadow-lg shadow-fuchsia-900/50 hover:bg-fuchsia-500 active:scale-95"
      >
        <DownloadIcon />
        Скачать для {OS_NAME[os]}
      </button>
    );
  }

  return (
    <div className="max-w-md rounded-2xl border border-fuchsia-800/60 bg-fuchsia-950/30 p-4 text-center">
      <p className="mb-1 font-semibold">Как установить на {OS_NAME[os]}</p>
      <p className="text-sm text-zinc-300">{manualSteps(os, browser)}</p>
    </div>
  );
}
