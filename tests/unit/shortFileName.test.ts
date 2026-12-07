import { describe, expect, it } from 'vitest';
import { FILE_NAME_SHOWN, FILE_NAME_TAIL } from '../../src/features/chat/config.ts';
import { shortFileName } from '../../src/features/chat/shortFileName.ts';

describe('shortFileName', () => {
  it('leaves a name up to the limit as it is', () => {
    const name = `${'a'.repeat(FILE_NAME_SHOWN - 4)}.pdf`;

    expect(shortFileName('report.pdf')).toBe('report.pdf');
    expect(shortFileName(name)).toBe(name);
  });

  it('cuts a longer one in the middle, keeping its start and its end', () => {
    const name = `${'a'.repeat(150)}-final-version.pdf`;
    const shown = shortFileName(name);

    expect(Array.from(shown)).toHaveLength(FILE_NAME_SHOWN);
    expect(shown.startsWith('aaaa')).toBe(true);
    expect(shown.endsWith(name.slice(-FILE_NAME_TAIL))).toBe(true);
    expect(shown).toContain('…');
  });

  it('never cuts an emoji in two', () => {
    const family = '👨‍👩‍👧';
    const shown = shortFileName(`${family.repeat(120)}.png`);

    expect(shown.replace('…', '').replace('.png', '').replaceAll(family, '')).toBe('');
  });
});
