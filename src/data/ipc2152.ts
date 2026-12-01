// External trace model from Brooks and Adam, equation 3-2. Width and thickness are in mils.
import type { DataSource } from './source';

export interface Ipc2152Fit {
  id: string;
  environment: 'external' | 'internal' | 'vacuum';
  /** Copper weight the fit was derived for (oz/ft²); undefined = all thicknesses. */
  copperOz?: number;
  /** Width range (mil) this constant applies to, when the paper gives a width-specific constant. */
  widthMil?: { min?: number; max?: number };
  K: number;
  /** Exponent of current. */
  a: number;
  /** Exponent of width. */
  b: number;
  /** Exponent of thickness. */
  c: number;
  note?: string;
}

/** The single external equation (Eq. 3-2): ΔT = 215.3 · I² · W^-1.15 · Th^-1.0. */
export const IPC2152_EXTERNAL: Ipc2152Fit = {
  id: 'external',
  environment: 'external',
  K: 215.3,
  a: 2,
  b: -1.15,
  c: -1.0,
  note: 'Fits the IPC-2152 2 oz and 3 oz external data with one equation (Brooks & Adam Eq. 3-2).',
};

/** Range over which the external fit was compared with IPC-2152 data in the paper. */
export const IPC2152_EXTERNAL_VALIDITY = {
  widthMil: { min: 5, max: 200 },
  currentA: { max: 20 },
  deltaTC: { max: 100 },
  copperOz: [2, 3] as const,
} as const;

/** Temperature rise (°C) predicted by a fit. */
export function ipc2152DeltaT(fit: Ipc2152Fit, currentA: number, widthMil: number, thicknessMil: number): number {
  return fit.K * Math.pow(currentA, fit.a) * Math.pow(widthMil, fit.b) * Math.pow(thicknessMil, fit.c);
}

/** Current (A) for a given temperature rise, by inverting the fit. */
export function ipc2152Current(fit: Ipc2152Fit, deltaTC: number, widthMil: number, thicknessMil: number): number {
  return Math.pow(deltaTC / (fit.K * Math.pow(widthMil, fit.b) * Math.pow(thicknessMil, fit.c)), 1 / fit.a);
}

/** Width (mil) for a given current and temperature rise, by inverting the fit. */
export function ipc2152Width(fit: Ipc2152Fit, currentA: number, deltaTC: number, thicknessMil: number): number {
  return Math.pow(deltaTC / (fit.K * Math.pow(currentA, fit.a) * Math.pow(thicknessMil, fit.c)), 1 / fit.b);
}

export const SOURCES: readonly DataSource[] = [
  {
    title: 'D. G. Brooks with J. Adam, "Trace Currents and Temperatures Revisited", UltraCAD Design, April 2015 (ed. 7/20/15)',
    url: 'https://www.mathscinotes.com/wp-content/uploads/2016/06/pcbtempr.pdf',
    note: 'Eq. 3-2, Table 3-1, Appendix 6, Figs. 3-4 to 3-6 (fit vs IPC-2152 data). Mirror of the paper originally hosted at ultracad.com.',
  },
  {
    title: 'D. Brooks, J. Adam, "PCB Trace and Via Currents and Temperatures: The Complete Analysis" (book, 2nd ed.)',
    url: 'https://books.google.com/books/about/PCB_Trace_and_Via_Currents_and_Temperatu.html?id=w6bTDAEACAAJ',
    note: 'Book-length treatment by the same authors. Not used for coefficients.',
  },
  {
    title: 'IPC-2152 Standard for Determining Current Carrying Capacity in Printed Board Design (2009)',
    url: 'https://www.electronics.org/TOC/IPC-2152.pdf',
    note: 'The underlying data (copyrighted charts). Not reproduced.',
  },
];
