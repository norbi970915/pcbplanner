import { describe, expect, it } from 'vitest';
import {
  besselPoles,
  RESPONSE_LABEL,
  cascadeAt,
  cascadeCorner,
  chebyshevCornerRatio,
  designFilter,
  designSection,
  filterCoefficients,
  idealStages,
  mfbHighPassC,
  passbandGain,
  prefAtLeast,
  prefNearest,
  prefNeighbors,
  requiredGbw,
  requiredSlewRate,
  sectionK,
  sectionPeak,
  sectionQ,
  stageF0Q,
  stageFromParts,
  type Coef,
  type FilterInput,
  type FilterResponse,
} from './activeFilter';
import { E_SERIES } from './electronics';

const near = (a: number, b: number, rel = 1e-9) => expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.abs(b) * rel + 1e-15);
const DB3 = -10 * Math.log10(2); // −3.0103 dB

const RESPONSES = Object.keys(RESPONSE_LABEL) as FilterResponse[];

describe('normalized section poles', () => {
  it('finds the half-power crossing of each section', () => {
    for (const response of RESPONSES) {
      for (let order = 1; order <= 8; order++) {
        for (const section of filterCoefficients(response, order)) {
          const k = sectionK(section);
          near((1 - section.b * k * k) ** 2 + (section.a * k) ** 2, 2);
        }
      }
    }
  });

  it('orders the sections first-order first, then by rising Q', () => {
    for (const r of RESPONSES)
      for (let n = 1; n <= 8; n++) {
        const c = filterCoefficients(r, n);
        expect(c.filter((s) => s.b === 0).length).toBe(n % 2);
        if (n % 2) expect(c[0].b).toBe(0);
        for (let i = 1; i < c.length; i++) expect(sectionQ(c[i])).toBeGreaterThanOrEqual(sectionQ(c[i - 1]));
      }
  });

  it('rejects invalid orders', () => {
    expect(() => filterCoefficients('butterworth', 0)).toThrow();
    expect(() => filterCoefficients('butterworth', 9)).toThrow();
    expect(() => filterCoefficients('butterworth', 2.5)).toThrow();
  });
});

describe('exact responses of the normalised filters', () => {
  const at = (r: FilterResponse, n: number, kind: 'lowpass' | 'highpass', f: number) => {
    const st = idealStages(filterCoefficients(r, n), kind, 1000, []);
    return cascadeAt(st, f).mag;
  };

  it('is 3.0103 dB below the passband at fc for every response, order and kind', () => {
    for (const r of RESPONSES)
      for (let n = 1; n <= 8; n++)
        for (const kind of ['lowpass', 'highpass'] as const) expect(20 * Math.log10(at(r, n, kind, 1000))).toBeCloseTo(DB3, 9);
  });

  it('Butterworth is maximally flat: |H|² = 1/(1 + Ω^2n)', () => {
    for (let n = 1; n <= 8; n++) for (const w of [0.1, 0.5, 2, 5]) near(at('butterworth', n, 'lowpass', 1000 * w), 1 / Math.sqrt(1 + w ** (2 * n)), 1e-9);
  });

  it('Chebyshev passband ripple equals the rated ripple and ends at the ripple-band edge', () => {
    for (const r of ['cheb05', 'cheb1', 'cheb2', 'cheb3'] as const) {
      const rip = { cheb05: 0.5, cheb1: 1, cheb2: 2, cheb3: 3 }[r];
      for (let n = 2; n <= 8; n++) {
        const edge = 1000 / chebyshevCornerRatio(n, rip);
        let hi = -Infinity;
        let lo = Infinity;
        for (let i = 0; i <= 4000; i++) {
          const db = 20 * Math.log10(at(r, n, 'lowpass', (edge * i) / 4000 + 1e-9));
          hi = Math.max(hi, db);
          lo = Math.min(lo, db);
        }
        expect(hi - lo).toBeCloseTo(rip, 3);
        // even order: DC sits at a trough, so the peaks are +ripple above the DC gain
        expect(hi).toBeCloseTo(n % 2 ? 0 : rip, 3);
        expect(20 * Math.log10(at(r, n, 'lowpass', edge))).toBeCloseTo(n % 2 ? -rip : 0, 9);
      }
    }
  });

  it('high-pass mirrors low-pass about fc', () => {
    for (const r of RESPONSES) for (const w of [0.3, 0.9, 1.7]) near(at(r, 5, 'highpass', 1000 / w), at(r, 5, 'lowpass', 1000 * w), 1e-9);
  });

  it('group delay equals −dφ/dω and the Bessel delay is flat at low frequency', () => {
    const st = idealStages(filterCoefficients('cheb1', 6), 'lowpass', 1000, []);
    for (const f of [100, 700, 1200]) {
      const h = 1e-3;
      const d = -(cascadeAt(st, f + h).phase - cascadeAt(st, f - h).phase) / (2 * Math.PI * 2 * h);
      near(cascadeAt(st, f).delay, d, 1e-5);
    }
    // Bessel poles are maximally flat in delay: within 0.1 % up to 0.2 fc for 4th order
    const be = idealStages(filterCoefficients('bessel', 4), 'lowpass', 1000, []);
    near(cascadeAt(be, 200).delay, cascadeAt(be, 1).delay, 1e-3);
  });

  it('Bessel polynomial roots satisfy the polynomial (order 4: s⁴ + 10s³ + 45s² + 105s + 105)', () => {
    for (const [re, im] of besselPoles(4)) {
      // evaluate the polynomial at the root
      let pr = 1;
      let pi = 0;
      for (const k of [10, 45, 105, 105]) {
        const nr = pr * re - pi * im + k;
        pi = pr * im + pi * re;
        pr = nr;
      }
      expect(Math.hypot(pr, pi)).toBeLessThan(1e-9);
    }
  });

  it('phase is continuous and ends at −90°·n for a low-pass', () => {
    const st = idealStages(filterCoefficients('butterworth', 5), 'lowpass', 1000, []);
    expect((cascadeAt(st, 1e7).phase * 180) / Math.PI).toBeCloseTo(-450, 0);
    expect((cascadeAt(st, 1000).phase * 180) / Math.PI).toBeCloseTo(-225, 9);
  });
});

describe('amplifier requirements', () => {
  it('scales bandwidth with gain and corner for every section', () => {
    for (const c of filterCoefficients('cheb1', 5)) {
      const nominal = requiredGbw(c, 3700, 1);
      expect(nominal).toBeGreaterThan(3700);
      near(requiredGbw(c, 7400, 3), 6 * nominal);
    }
  });

  it('needs the maximum derivative of a sinusoidal output', () => {
    const frequency = 32e3, peak = 0.83;
    near(requiredSlewRate(2 * peak, frequency), peak * 2 * Math.PI * frequency);
  });
});

describe('section transfer functions from parts reproduce the target coefficients', () => {
  const fc = 2500;
  const wc = 2 * Math.PI * fc;
  const check = (circuit: Parameters<typeof stageFromParts>[0], k: Coef, caps: Record<string, number>, g = 1) => {
    const p = designSection(k, circuit, fc, caps, g);
    const s = stageFromParts(circuit, p);
    if (circuit.startsWith('lp')) {
      near(s.d1 * wc, k.a, 1e-9);
      near(s.d2 * wc * wc, k.b, 1e-9);
    } else if (k.b === 0) near(s.d0 / wc, k.a, 1e-9);
    else {
      near(s.d1 / wc, k.a, 1e-9);
      near(s.d0 / (wc * wc), k.b, 1e-9);
    }
    return s;
  };
  const k = { a: 0.7654, b: 1 };

  it('Sallen-Key low-pass (unity gain)', () => expect(check('lp-sk', k, { C1: 10e-9, C2: 100e-9 }).gain).toBe(1));
  it('MFB low-pass with gain −2.2', () => near(check('lp-mfb', k, { C1: 10e-9, C2: 330e-9 }, 2.2).gain, -2.2));
  it('Sallen-Key high-pass (unity gain, equal C)', () => expect(check('hp-sk', k, { C1: 10e-9 }).gain).toBe(1));
  it('MFB high-pass with gain −C/C2', () => near(check('hp-mfb', k, { C1: 10e-9, C2: 4.7e-9 }, 2).gain, -10 / 4.7));
  it('first-order sections', () => {
    check('lp1', { a: 0.6656, b: 0 }, { C1: 1e-9 });
    check('hp1', { a: 0.6656, b: 0 }, { C1: 1e-9 });
  });

  it('refuses a Sallen-Key C2 below the 4b/a² limit', () => {
    expect(() => designSection(k, 'lp-sk', fc, { C1: 10e-9, C2: 10e-9 })).toThrow();
  });

  it('Q and f0 of the realised section', () => {
    const s = stageFromParts('lp-sk', { R1: 10e3, R2: 10e3, C1: 10e-9, C2: 20e-9 });
    near(stageF0Q(s).f0, 1 / (2 * Math.PI * Math.sqrt(1e8 * 2e-16)));
    near(stageF0Q(s).q, Math.sqrt(1e8 * 2e-16) / (10e-9 * 20e3));
  });

  it('peak gain of a section is Q²/√(Q² − ¼)', () => {
    const q = 3;
    const st = idealStages([{ a: 1 / q, b: 1 }], 'lowpass', 1000, []);
    let peak = 0;
    for (let i = 0; i < 20000; i++) peak = Math.max(peak, cascadeAt(st, 800 + i * 0.02).mag);
    expect(peak).toBeCloseTo(sectionPeak(q), 6);
  });
});

describe('standard values', () => {
  it('E6 is every other E12 value', () => {
    for (const v of [1.5e-9, 2.2e-9, 33e-9, 470e-12]) expect(prefNearest(v, 'E6')).toBe(v);
    expect(E_SERIES.E12.filter((_, i) => i % 2 === 0)).toEqual([100, 150, 220, 330, 470, 680]);
    expect(prefNeighbors(1.26e-9, 'E6')).toEqual({ below: 1e-9, above: 1.5e-9 });
    expect(prefAtLeast(3.46e-9, 'E6')).toBe(4.7e-9); // TI example 16-3 third filter
    expect(prefAtLeast(1.5e-9, 'E6')).toBe(1.5e-9);
  });
});

describe('full design', () => {
  const base: FilterInput = { kind: 'lowpass', response: 'butterworth', order: 5, fc: 50e3, topology: 'sallen-key', mfbGain: 1, capMode: 'auto', rLevel: 10e3, cFixed: 1e-9, rSeries: 'E96', cSeries: 'E12' };

  it('keeps the realised corner close to the target with E96 resistors', () => {
    const d = designFilter(base);
    expect(d.sections.length).toBe(3);
    expect(Math.abs(d.fcReal / 50e3 - 1)).toBeLessThan(0.02);
    near(d.gainIdeal, 1);
    near(cascadeCorner(d.ideal, 'lowpass', 50e3), 50e3, 1e-9);
    for (const s of d.sections) expect(s.capRatio).toBeGreaterThanOrEqual(s.minRatio * (1 - 1e-6));
  });

  it('auto capacitors put the resistors that set f0 near the resistance level', () => {
    for (const kind of ['lowpass', 'highpass'] as const)
      for (const topology of ['sallen-key', 'mfb'] as const) {
        const d = designFilter({ ...base, kind, topology, response: 'cheb1', order: 6, mfbGain: 2, rSeries: 'E96', cSeries: 'E24' });
        for (const s of d.sections) {
          const r = s.circuit === 'lp-mfb' ? Math.sqrt(s.std.R2 * s.std.R3) : Math.sqrt(s.std.R1 * s.std.R2);
          expect(r / 10e3).toBeGreaterThan(0.75);
          expect(r / 10e3).toBeLessThan(1.33);
        }
      }
  });

  it('MFB high-pass picks capacitors whose ratio is closest to the gain', () => {
    const c = mfbHighPassC(15e-9, 2, 'E12');
    expect(c / prefNearest(c / 2, 'E12')).toBeCloseTo(6.8 / 3.3, 9); // best E12 ratio near 2 within √10 of 15 nF
    expect(mfbHighPassC(10e-9, 2.2, 'E12') / prefNearest(mfbHighPassC(10e-9, 2.2, 'E12') / 2.2, 'E12')).toBeCloseTo(2.2, 9);
  });

  it('high-pass MFB with gain: passband gain is the product of the section gains', () => {
    const d = designFilter({ ...base, kind: 'highpass', topology: 'mfb', mfbGain: 2, order: 4, response: 'cheb1', capMode: 'fixed', cFixed: 10e-9 });
    near(d.gainIdeal, 4);
    near(passbandGain(d.real, 'highpass'), d.sections.reduce((g, s) => g * (s.std.C1 / s.std.C2), 1));
    expect(Math.abs(d.fcReal / 50e3 - 1)).toBeLessThan(0.05);
    expect(d.sections.every((s) => s.gbw === null)).toBe(true);
  });

  it('low-pass MFB inverts each section and needs C2/C1 ≥ 4b(1 + |A0|)/a²', () => {
    const d = designFilter({ ...base, topology: 'mfb', mfbGain: 1, order: 4 });
    expect(d.sections.every((s) => s.real.gain < 0)).toBe(true);
    for (const s of d.sections) expect(s.capRatio).toBeGreaterThanOrEqual((8 * s.coef.b) / s.coef.a ** 2 - 1e-9);
  });

  it('rejects invalid inputs', () => {
    expect(() => designFilter({ ...base, fc: 0 })).toThrow();
    expect(() => designFilter({ ...base, capMode: 'fixed', cFixed: 0 })).toThrow();
    expect(() => designFilter({ ...base, topology: 'mfb', mfbGain: 0 })).toThrow();
  });
});
