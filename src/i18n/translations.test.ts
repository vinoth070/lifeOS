import test from 'node:test';
import assert from 'node:assert/strict';
import { en } from './en';
import { ta } from './ta';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

function getAtPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

test('English and Tamil dictionaries have 100% matching key parity and non-empty strings', () => {
  const enKeys = collectKeys(en as unknown as Record<string, unknown>);
  const taKeys = collectKeys(ta as unknown as Record<string, unknown>);
  assert.deepEqual(taKeys.sort(), enKeys.sort());

  for (const key of enKeys) {
    const enVal = getAtPath(en as unknown as Record<string, unknown>, key);
    const taVal = getAtPath(ta as unknown as Record<string, unknown>, key);
    if (Array.isArray(enVal)) {
      assert.ok(Array.isArray(taVal), `ta.${key} must be array`);
      assert.equal(
        (taVal as unknown[]).length,
        enVal.length,
        `ta.${key} array length must match en.${key}`,
      );
      for (let i = 0; i < enVal.length; i++) {
        assert.equal(typeof enVal[i], 'string', `en.${key}[${i}] must be string`);
        assert.equal(typeof (taVal as unknown[])[i], 'string', `ta.${key}[${i}] must be string`);
        assert.ok((enVal[i] as string).trim().length > 0, `en.${key}[${i}] cannot be empty`);
        assert.ok(((taVal as unknown[])[i] as string).trim().length > 0, `ta.${key}[${i}] cannot be empty`);
      }
    } else {
      assert.equal(typeof enVal, 'string', `en.${key} must be string`);
      assert.equal(typeof taVal, 'string', `ta.${key} must be string`);
      assert.ok((enVal as string).trim().length > 0, `en.${key} cannot be empty`);
      assert.ok((taVal as string).trim().length > 0, `ta.${key} cannot be empty`);
    }
  }
});
