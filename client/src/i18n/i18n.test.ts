import { describe, expect, it } from 'vitest';
import { en } from './en';
import { hi } from './hi';
import { mr } from './mr';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

describe('Multilingual i18n dictionary completeness (English / Hindi / Marathi)', () => {
  const enKeys = flattenKeys(en as unknown as Record<string, unknown>).sort();
  const hiKeys = flattenKeys(hi as unknown as Record<string, unknown>).sort();
  const mrKeys = flattenKeys(mr as unknown as Record<string, unknown>).sort();

  it('has identical translation keys across English and Hindi', () => {
    expect(hiKeys).toEqual(enKeys);
  });

  it('has identical translation keys across English and Marathi', () => {
    expect(mrKeys).toEqual(enKeys);
  });
});
