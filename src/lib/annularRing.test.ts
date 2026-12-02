import { describe, expect, it } from 'vitest';
import { annularRing } from './annularRing';

describe('circular pad registration', () => {
  it('subtracts the radial displacement once and solves for minimum copper diameter', () => {
    const r = annularRing(0.6, 0.3, 0.05, 0.08)!;
    expect(r.ring).toBeCloseTo(0.1);
    expect(r.target!.margin).toBeCloseTo(0.02);
    expect(r.target!.minimumPad).toBeCloseTo(0.56);
    expect(r.target!.meets).toBe(true);
    expect(annularRing(0.5, 0.4, 0.04, 0.01)?.target?.meets).toBe(true);
  });
  it('distinguishes insufficient copper, tangency, and breakout even without a project limit', () => {
    expect(annularRing(0.6, 0.3, 0, null)?.ring).toBe(0.15);
    expect(annularRing(0.6, 0.3, 0.15, 0)?.ring).toBe(0);
    expect(annularRing(0.6, 0.3, 0.15, 1e-10)?.target?.meets).toBe(false);
    expect(annularRing(0.6, 0.3, 0.1, 0.08)?.target?.meets).toBe(false);
    expect(annularRing(0.3, 0.32, 0, null)?.ring).toBeCloseTo(-0.01);
    expect(annularRing(0.6, 0.3, 0.2, 0)?.target?.meets).toBe(false);
  });
  it('rejects invalid dimensions and unrepresentable sizing results', () => {
    for (const args of [[0, 1, 0, null], [1, -1, 0, null], [1, 1, -1, null], [1, 1, 0, -1],
      [Infinity, 1, 0, null], [1, 1, NaN, 0], [1, 1, 0, Number.MAX_VALUE]] as const) {
      expect(annularRing(args[0], args[1], args[2], args[3])).toBeNull();
    }
  });
});
