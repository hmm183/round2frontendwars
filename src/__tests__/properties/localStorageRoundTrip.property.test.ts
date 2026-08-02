// Feature: airport-operations-control-center
// Property 9: localStorage Round-Trip
// Validates: Requirements 8.1

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { readStorage, writeStorage } from '../../lib/localStorage';

describe('Property 9: localStorage Round-Trip', () => {
  it('writes and reads back the same value', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }),
        fc.jsonValue(),
        (key, value) => {
          writeStorage(key, value);
          const result = readStorage(key, null);
          return JSON.stringify(result) === JSON.stringify(value);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('returns fallback for invalid stored JSON', () => {
    const key = '__test_invalid__';
    localStorage.setItem(key, 'NOT_VALID_JSON{{{');
    const result = readStorage(key, 'fallback');
    expect(result).toBe('fallback');
  });
});
