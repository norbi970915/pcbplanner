import { describe, expect, it } from 'vitest';
import {
  FRACTIONAL_DRILLS,
  METRIC_DRILLS,
  nearestDrill,
} from '../data/drills';

describe('drill size data', () => {
  it('has the expected counts', () => {
    expect(FRACTIONAL_DRILLS).toHaveLength(32);
    expect(METRIC_DRILLS).toHaveLength(64);
  });

  it('fractional drills are exact n/64 with reduced names', () => {
    FRACTIONAL_DRILLS.forEach((d, i) => expect(d.inch).toBe((i + 1) / 64));
    expect(FRACTIONAL_DRILLS[0].name).toBe('1/64"');
    expect(FRACTIONAL_DRILLS[7].name).toBe('1/8"');
    expect(FRACTIONAL_DRILLS[31].name).toBe('1/2"');
    expect(FRACTIONAL_DRILLS[31].mm).toBeCloseTo(12.7, 12);
  });

  it('metric drills are 0.2 … 6.5 mm in 0.1 mm steps', () => {
    expect(METRIC_DRILLS[0].mm).toBe(0.2);
    expect(METRIC_DRILLS[METRIC_DRILLS.length - 1].mm).toBe(6.5);
    for (let i = 1; i < METRIC_DRILLS.length; i++) {
      expect(METRIC_DRILLS[i].mm - METRIC_DRILLS[i - 1].mm).toBeCloseTo(0.1, 10);
    }
  });

  it('mm = inch × 25.4 everywhere', () => {
    for (const d of [...FRACTIONAL_DRILLS, ...METRIC_DRILLS]) {
      expect(d.mm).toBeCloseTo(d.inch * 25.4, 12);
    }
  });

  it('nearestDrill finds exact matches', () => {
    expect(nearestDrill(25.4 / 8, FRACTIONAL_DRILLS)?.name).toBe('1/8"');
    expect(nearestDrill(0.8, METRIC_DRILLS)?.name).toBe('0.8 mm');
  });
});
