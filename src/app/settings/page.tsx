import { Suspense } from 'react';
import { io } from 'next/cache';
import { getDb } from '@/db/client';
import { getProviderName, getStyle } from '@/lib/settings/queries';
import { SettingsForm } from './SettingsForm';

export default function SettingsPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pt-4 pb-24">
      <h1 className="text-2xl font-bold">⚙️ Настройки</h1>
      <Suspense fallback={<p className="text-zinc-500">Загружаю…</p>}>
        <Loaded />
      </Suspense>
    </main>
  );
}

async function Loaded() {
  await io();
  const db = getDb();
  return <SettingsForm style={await getStyle(db)} provider={await getProviderName(db)} />;
}
