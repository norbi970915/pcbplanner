import { describe, expect, it } from 'vitest';
import { checkRequirement } from './requirements';

describe('design requirements', () => {
  it('finds the limiting margin across the full uncertainty range', () => {
    expect(checkRequirement(48, 2, 45, 55)).toEqual({
      low: 46, high: 50, lowerMargin: 1, upperMargin: 5, margin: 1, meets: true,
    });
    expect(checkRequirement(48, 4, 45, 55)).toMatchObject({ margin: -1, meets: false });
  });

  it('checks one-sided requirements and treats equal limits as inclusive', () => {
    expect(checkRequirement(62, 8, null, 80)).toMatchObject({ lowerMargin: null, margin: 10, meets: true });
    expect(checkRequirement(-20, 1, -21, null)).toMatchObject({ upperMargin: null, margin: 0, meets: true });
    expect(checkRequirement(0.1, 0.2, null, 0.3)).toMatchObject({ margin: 0, meets: true });
  });

  it('rejects invalid limits, negative uncertainty and overflowing inputs', () => {
    expect(checkRequirement(5, 0, null, null)).toBeNull();
    expect(checkRequirement(5, 0, 7, 6)).toBeNull();
    expect(checkRequirement(5, -1, 0, 8)).toBeNull();
    expect(checkRequirement(5, 0, null, Infinity)).toBeNull();
    expect(checkRequirement(Number.MAX_VALUE, Number.MAX_VALUE, null, 0)).toBeNull();
  });
});
