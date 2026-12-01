// American Wire Gauge (AWG) diameters, 0000 (4/0) … 40.
//
// Diameters follow the geometric progression in NBS Handbook 100.
// Reference Charts rounds the nominal diameter to 0.0001 inch before deriving the other columns.

import type { DataSource } from './source';

export const MM_PER_INCH = 25.4;

export interface AwgSize {
  /** Display name: '0000', '000', '00', '0', '1', … '40'. */
  name: string;
  /** Gauge index n used in the formula: 0000 = −3, 000 = −2, 00 = −1, 0 = 0, 1 = 1, … */
  n: number;
  /** Computed nominal diameter in inches, rounded for the reference chart. */
  inch: number;
  /** Nominal diameter, mm (inch × 25.4). */
  mm: number;
  /** Cross-section, circular mils (diameter in mils squared). */
  cmil: number;
  /** Cross-section, mm² (π/4·d²). */
  mm2: number;
}

function awgName(n: number): string {
  return n < 0 ? '0'.repeat(1 - n) : String(n);
}

export const AWG: readonly AwgSize[] = Array.from({ length: 44 }, (_, i) => {
  const n = i - 3;
  const inch = awgDiameterInchRounded(n);
  const mils = inch * 1000;
  const mm = inch * MM_PER_INCH;
  return { name: awgName(n), n, inch, mm, cmil: mils * mils, mm2: (Math.PI / 4) * mm * mm };
});

/** AWG diameter in inches before display rounding. */
export function awgDiameterInch(n: number): number {
  return 0.005 * Math.pow(92, (36 - n) / 39);
}

/** Diameter used by this chart, rounded to the nearest 0.0001 inch. */
export function awgDiameterInchRounded(n: number): number {
  return Math.round(awgDiameterInch(n) * 10000) / 10000;
}

/**
 * Annealed copper constants (International Annealed Copper Standard, IEC 1913),
 * from NBS Handbook 100 Appendix: resistivity at 20 °C = 1/58 Ω·mm²/m (0.017241…),
 * = 10.371 Ω·cmil/ft; temperature coefficient of resistance at 20 °C α20 = 0.00393 /°C.
 */
export const IACS_RESISTIVITY_20C_OHM_MM2_PER_M = 1 / 58;
export const IACS_RESISTIVITY_20C_OHM_CMIL_PER_FT = 10.371;
export const IACS_ALPHA_20C = 0.00393;

/** DC resistance of solid annealed copper, Ω per metre, at temperature tC (linear α model). */
export function copperOhmPerMetre(size: AwgSize, tC = 20): number {
  return (IACS_RESISTIVITY_20C_OHM_MM2_PER_M / size.mm2) * (1 + IACS_ALPHA_20C * (tC - 20));
}

export const AMPACITY_NOTES = 'Allowable current depends on the insulation, installation and permitted temperature rise.';

export const SOURCES: readonly DataSource[] = [
  {
    title: 'National Bureau of Standards, Copper Wire Tables, Handbook 100',
    url: 'https://nvlpubs.nist.gov/nistpubs/Legacy/hb/nbshandbook100.pdf#page=12',
    note: 'Gauge diameter progression and reference properties of annealed copper.',
  },
];
