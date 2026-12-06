'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/', label: 'Лента', icon: '🔥' },
  { href: '/scripts', label: 'Сценарии', icon: '🎬' },
  { href: '/settings', label: 'Настройки', icon: '⚙️' },
];

export function Nav() {
  const path = usePathname();
  if (path === '/login' || path === '/install' || path.endsWith('/prompter')) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-800 bg-zinc-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-2xl">
        {ITEMS.map((i) => {
          const active = i.href === '/' ? path === '/' || path.startsWith('/topics') : path.startsWith(i.href);
          return (
            <Link key={i.href} href={i.href} className={`flex flex-1 flex-col items-center py-2 text-xs ${active ? 'text-fuchsia-400' : 'text-zinc-400'}`}>
              <span className="text-lg">{i.icon}</span>
              {i.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
