export const MM_PER_INCH = 25.4;

export interface DrillSize {
  /** Display name, e.g. '#43', 'F', '1/8"', '0.8 mm'. */
  name: string;
  kind: 'fraction' | 'metric';
  inch: number;
  mm: number;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** Fractional drills 1/64" … 32/64" (= 1/2"), reduced fractions, exact values. */
export const FRACTIONAL_DRILLS: readonly DrillSize[] = Array.from({ length: 32 }, (_, k) => {
  const n = k + 1;
  const g = gcd(n, 64);
  const inch = n / 64;
  return { name: `${n / g}/${64 / g}"`, kind: 'fraction' as const, inch, mm: inch * MM_PER_INCH };
});

/** Metric drills 0.2 … 6.5 mm in 0.1 mm steps (values rounded to 0.1 mm to avoid float drift). */
export const METRIC_DRILLS: readonly DrillSize[] = Array.from({ length: 64 }, (_, k) => {
  const mm = (k + 2) / 10;
  return { name: `${mm.toFixed(1)} mm`, kind: 'metric' as const, inch: mm / MM_PER_INCH, mm };
});

/** Nearest drill in a list to a target diameter in mm. Ties go to the larger drill. */
export function nearestDrill(targetMm: number, list: readonly DrillSize[]): DrillSize | undefined {
  let best: DrillSize | undefined;
  for (const d of list) {
    if (!best) { best = d; continue; }
    const e = Math.abs(d.mm - targetMm);
    const eb = Math.abs(best.mm - targetMm);
    if (e < eb - 1e-12 || (Math.abs(e - eb) <= 1e-12 && d.mm > best.mm)) best = d;
  }
  return best;
}
