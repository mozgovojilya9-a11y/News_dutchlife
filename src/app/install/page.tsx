import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { DOWNLOADS, InstallButton } from './InstallButton';

export const metadata: Metadata = {
  title: 'Скачать «Новостную кухню»',
  description: 'Приложение для новостных TikTok-роликов: Mac, Windows и Android, бесплатно.',
};

const PLATFORMS = [
  {
    name: 'Mac',
    icon: '💻',
    download: DOWNLOADS.mac,
    steps: [
      'Скачай файл Novostnaya-Kuhnya-Mac.dmg и открой его.',
      'Перетащи значок «Новостная кухня» в папку «Программы».',
      'Первый запуск: macOS скажет, что не может проверить разработчика. Нажми «Готово», открой Системные настройки → «Конфиденциальность и безопасность», прокрути вниз и нажми «Всё равно открыть». Это нужно сделать один раз.',
      'Дальше приложение открывается из Launchpad или Dock, как обычное.',
    ],
  },
  {
    name: 'Windows',
    icon: '🪟',
    download: DOWNLOADS.windows,
    steps: [
      'Скачай файл Novostnaya-Kuhnya-Windows.exe и запусти его.',
      'Если появится синее окно «Windows защитила ваш компьютер», нажми «Подробнее» → «Выполнить в любом случае». Это нужно сделать один раз.',
      'Приложение установится само, значок появится на рабочем столе и в меню «Пуск».',
    ],
  },
  {
    name: 'Android',
    icon: '🤖',
    steps: ['Открой страницу в Chrome и нажми «Скачать для Android».', 'Или меню ⋮ → «Установить приложение».'],
  },
  {
    name: 'iPhone',
    icon: '📱',
    steps: ['Открой страницу в Safari.', 'Нажми «Поделиться» → «На экран „Домой“».'],
  },
];

export default function InstallPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center gap-10 px-6 py-14 text-center">
      <div className="flex flex-col items-center gap-4">
        <Image src="/icons/icon-192.png" alt="" width={96} height={96} className="rounded-3xl shadow-xl shadow-fuchsia-900/40" priority />
        <h1 className="text-3xl font-bold">Новостная кухня</h1>
        <p className="max-w-md text-zinc-400">
          Свежие новости, мемы и тренды со всего мира, готовые сценарии для TikTok и суфлёр для записи. Для Mac, Windows и Android, бесплатно.
        </p>
      </div>

      <InstallButton />

      <ul className="grid w-full gap-3 text-left sm:grid-cols-3">
        {[
          ['🔥', 'Лента тем', 'ИИ каждые 3 часа отбирает темы, которые годятся для смешного ролика.'],
          ['✍️', 'Сценарии', 'Хук, суть, панч и призыв, с пометками, какой мем вставить в монтаже.'],
          ['🎥', 'Суфлёр', 'Текст едет сам с выбранной скоростью, читаемая строка подсвечена.'],
        ].map(([icon, title, text]) => (
          <li key={title} className="card">
            <div className="text-2xl">{icon}</div>
            <div className="mt-1 font-semibold">{title}</div>
            <p className="mt-1 text-sm text-zinc-400">{text}</p>
          </li>
        ))}
      </ul>

      <section className="w-full text-left">
        <h2 className="mb-3 text-lg font-semibold">Как установить</h2>
        <div className="flex flex-col gap-2">
          {PLATFORMS.map((p) => (
            <details key={p.name} className="card group">
              <summary className="cursor-pointer list-none font-medium">
                <span className="mr-2">{p.icon}</span>
                {p.name}
                <span className="float-right text-zinc-500 transition-transform group-open:rotate-90">›</span>
              </summary>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-zinc-300">
                {p.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              {'download' in p && p.download && (
                <a href={p.download.href} className="mt-3 inline-block text-sm text-fuchsia-400 hover:underline">
                  ⬇️ {p.download.label}
                </a>
              )}
            </details>
          ))}
        </div>
        <p className="mt-4 text-sm text-zinc-500">
          Приложение обновляется само: все новые функции появляются сразу, переустанавливать не нужно. Для входа нужен общий пароль. Мы не покупали платную подпись Apple и Microsoft, поэтому при первом запуске система предупреждает о неизвестном разработчике.
        </p>
      </section>

      <Link href="/login" className="text-sm text-fuchsia-400 hover:underline">
        Уже установлено? Войти →
      </Link>
    </main>
  );
}
