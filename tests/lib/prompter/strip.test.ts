import { describe, it, expect } from 'vitest';
import { toPrompterText } from '@/lib/prompter/strip';
import type { ScriptDoc } from '@/lib/scripts/types';

const doc = (texts: [string, string][]): ScriptDoc => ({
  blocks: texts.map(([kind, text]) => ({ kind: kind as 'hook', timing: '', text })),
  caption: 'подпись', hashtags: ['#x'], sources: [{ title: 's', url: 'u' }], unverified: false,
});

describe('toPrompterText', () => {
  it('removes an insert marker', () => {
    expect(toPrompterText(doc([['hook', 'Привет [ВСТАВКА: мем «this is fine»] друзья']]))).toEqual(['Привет друзья']);
  });
  it('removes two markers on one line', () => {
    expect(toPrompterText(doc([['body', '[ВСТАВКА: a] Раз [ВСТАВКА: b c] два']]))).toEqual(['Раз два']);
  });
  it('drops a block that is only a marker', () => {
    expect(toPrompterText(doc([['hook', 'х'], ['body', '[ВСТАВКА: картинка]']]))).toEqual(['х']);
  });
  it('keeps block order and excludes caption, hashtags, sources', () => {
    expect(toPrompterText(doc([['hook', '1'], ['body', '2'], ['punch', '3'], ['cta', '4']]))).toEqual(['1', '2', '3', '4']);
  });
  it('splits paragraphs inside a block', () => {
    expect(toPrompterText(doc([['body', 'а\n\nб']]))).toEqual(['а', 'б']);
  });
});
