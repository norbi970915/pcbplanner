// Frequency-accuracy budget of a crystal or oscillator, in ppm, and the clock tolerances of
// common interfaces. Tolerance terms are ± half-widths; the load-capacitance error is a signed
// offset that shifts the whole window. Capacitances in pF.
import { crystalPullPpm } from './electronics';

/**
 * Aging over a service life from the two figures datasheets give: the first year, then a figure
 * per year after it. Less than a year still counts the whole first-year figure, because crystal
 * aging is fastest at the start. A datasheet that gives one figure per year: use it for both.
 */
export function agingPpm(firstYear: number, perYearAfter: number, years: number): number {
  if (!(years > 0)) return 0;
  return years <= 1 ? firstYear : firstYear + perYearAfter * (years - 1);
}

export interface LoadPull {
  offset: number; // signed ppm at the fitted load
  tol: number; // ± ppm for a ±dCl uncertainty of the load
}

/**
 * Pulling from a load capacitance other than the one the crystal was calibrated at, with the same
 * motional-capacitance model as the crystal tool (crystalPullPpm). cm in pF (fF × 1e-3).
 * The tolerance is the larger excursion for CL ± dCl; the curve is steeper at the smaller CL.
 * Returns null when CL − dCl would not be positive.
 */
export function loadPull(cm: number, c0: number, clSpec: number, clActual: number, dCl: number): LoadPull | null {
  if (!(cm >= 0 && c0 >= 0 && clSpec > 0 && clActual > 0 && dCl >= 0) || !(clActual - dCl > 0)) return null;
  const at = (cl: number) => crystalPullPpm(cm, c0, cl, clSpec);
  const offset = at(clActual);
  const tol = Math.max(Math.abs(at(clActual - dCl) - offset), Math.abs(at(clActual + dCl) - offset));
  return { offset, tol };
}

export interface BudgetTerm {
  key: string;
  label: string;
  ppm: number; // ± half-width, or the signed value of an offset
  kind: 'tol' | 'offset';
}

export interface Budget {
  terms: BudgetTerm[];
  offset: number; // sum of the signed offsets
  tolWorst: number; // linear sum of the ± terms
  tolRss: number; // root-sum-square of the ± terms
  worst: number; // largest |error|: |offset| + tolWorst
  rss: number; // |offset| + tolRss
  min: number; // worst-case window, offset ∓ tolWorst
  max: number;
}

/** Worst case adds every ± term linearly; RSS assumes they are independent. Offsets add to both. */
export function ppmBudget(terms: readonly BudgetTerm[]): Budget {
  const tols = terms.filter((t) => t.kind === 'tol').map((t) => Math.abs(t.ppm));
  const offset = terms.filter((t) => t.kind === 'offset').reduce((s, t) => s + t.ppm, 0);
  const tolWorst = tols.reduce((s, v) => s + v, 0);
  const tolRss = Math.sqrt(tols.reduce((s, v) => s + v * v, 0));
  return { terms: [...terms], offset, tolWorst, tolRss, worst: Math.abs(offset) + tolWorst, rss: Math.abs(offset) + tolRss, min: offset - tolWorst, max: offset + tolWorst };
}

/** Largest frequency offset between two independent clocks: their worst-case errors add. */
export const linkOffsetPpm = (a: number, b: number) => Math.abs(a) + Math.abs(b);

/**
 * Largest relative clock mismatch an ideal UART receiver tolerates. It finds the start edge within
 * one sample (1/oversampling of a bit) and samples every bit at its centre by its own clock; the
 * centre of the stop bit, bitsBeforeStop + ½ bits after the edge, must stay inside the stop bit.
 */
export const uartMaxMismatch = (bitsBeforeStop: number, oversampling: number) => (0.5 - 1 / oversampling) / (bitsBeforeStop + 0.5);

export interface ClockTolerance {
  id: string;
  label: string;
  /** Limit in ppm: for 'each', every clock against nominal; for 'link', the two ends against each other. */
  ppm: number;
  scope: 'each' | 'link';
  detail: string;
}

export const IDEAL_UART_LIMIT: ClockTolerance = {
  id: 'uart',
  label: 'Ideal UART 8N1 with 16× oversampling',
  scope: 'link',
  ppm: uartMaxMismatch(9, 16) * 1e6,
  detail: 'Derived from the ideal bit-sampling model. Use your receiver datasheet for an actual design.',
};

export interface Compliance {
  /** error compared against the limit, ppm */
  error: number;
  limit: number;
  margin: number; // limit − error; negative fails
  pass: boolean;
}

/**
 * Check against an interface. 'each' compares this clock alone; 'link' compares the sum of this
 * clock and the far-end clock with the limit.
 */
export function compliance(t: ClockTolerance, thisEnd: number, farEnd: number): Compliance {
  const error = t.scope === 'link' ? linkOffsetPpm(thisEnd, farEnd) : Math.abs(thisEnd);
  const margin = t.ppm - error;
  return { error, limit: t.ppm, margin, pass: margin >= 0 };
}
