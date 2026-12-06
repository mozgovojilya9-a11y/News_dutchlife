import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { InstallButton } from './InstallButton';

export const metadata: Metadata = {
  title: 'Скачать «Новостную кухню»',
  description: 'Приложение для новостных TikTok-роликов: Mac, Windows и Android, бесплатно.',
};

const PLATFORMS = [
  {
    name: 'Mac',
    icon: '💻',
    steps: [
      'Открой эту страницу в Chrome или Edge и нажми «Скачать для Mac».',
      'В Safari: меню Файл → «Добавить в Dock…» (macOS 14 и новее).',
      'Значок появится в Dock и в Launchpad, приложение откроется в своём окне.',
    ],
  },
  {
    name: 'Windows',
    icon: '🪟',
    steps: [
      'Открой эту страницу в Edge или Chrome и нажми «Скачать для Windows».',
      'Если кнопки нет: значок установки справа в адресной строке или меню ⋯ → «Приложения» → «Установить».',
      'Приложение появится в меню «Пуск», его можно закрепить на панели задач.',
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
        <h2 className="mb-3 text-lg font-semibold">Установка на другие устройства</h2>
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
            </details>
          ))}
        </div>
        <p className="mt-4 text-sm text-zinc-500">
          Приложение обновляется само: скачивать новые версии не нужно. Для входа нужен общий пароль.
        </p>
      </section>

      <Link href="/login" className="text-sm text-fuchsia-400 hover:underline">
        Уже установлено? Войти →
      </Link>
    </main>
  );
}
