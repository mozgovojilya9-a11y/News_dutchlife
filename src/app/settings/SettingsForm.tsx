'use client';

import { useActionState } from 'react';
import type { ProviderName } from '@/lib/ai';
import type { Style } from '@/lib/scripts/prompt';
import { logout } from '@/app/login/actions';
import { saveSettings } from './actions';

export function SettingsForm({ style, provider }: { style: Style; provider: ProviderName }) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  return (
    <>
      <form action={action} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm text-zinc-300">
          О нас и нашей подаче
          <span className="text-xs text-zinc-500">Кто вы, как шутите, какие слова любите, чего избегать. ИИ учитывает это в каждом сценарии.</span>
          <textarea name="about" rows={6} defaultValue={style.about} className="input" placeholder="Мы — два друга из Украины, живём в Нидерландах. Шутим легко, без мата, любим самоиронию…" />
        </label>
        <label className="flex flex-col gap-1 text-sm text-zinc-300">
          Примеры удачных сценариев (1–3)
          <span className="text-xs text-zinc-500">Вставь текст или расшифровку ваших роликов, которые зашли. ИИ повторит подачу.</span>
          <textarea name="examples" rows={8} defaultValue={style.examples} className="input" />
        </label>
        <fieldset className="flex flex-col gap-2 text-sm text-zinc-300">
          <legend className="mb-1">ИИ</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="provider" value="groq" defaultChecked={provider === 'groq'} className="accent-fuchsia-500" /> Groq — быстрый, отвечает за пару секунд (рекомендуется)
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="provider" value="gemini" defaultChecked={provider === 'gemini'} className="accent-fuchsia-500" /> Gemini — на бесплатном тарифе бывает медленным и быстро упирается в лимит
          </label>
          <span className="text-xs text-zinc-500">Если выбранный ИИ не отвечает, приложение само переключится на второй.</span>
        </fieldset>
        <button className="btn-primary" disabled={pending}>
          {pending ? 'Сохраняю…' : 'Сохранить'}
        </button>
        {state?.ok && <p className="text-sm text-emerald-400">Сохранено ✅</p>}
      </form>
      <form action={logout}>
        <button className="btn-ghost w-full">Выйти</button>
      </form>
    </>
  );
}
