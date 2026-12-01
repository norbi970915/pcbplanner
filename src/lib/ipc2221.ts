// IPC-2221 conductor sizing: I = k · ΔT^0.44 · A^0.725 (A in mil², ΔT in °C).
import { rhoCu } from './copper';
import { MM_PER_MIL } from './units';

export const IPC2221 = { kExternal: 0.048, kInternal: 0.024, b: 0.44, c: 0.725 } as const;
const MM2_PER_MIL2 = MM_PER_MIL * MM_PER_MIL;

/** Cross-section (mil²) needed to carry `currentA` with a rise of `dTC` °C. */
export function areaMil2(currentA: number, dTC: number, k: number): number {
  return Math.pow(currentA / (k * Math.pow(dTC, IPC2221.b)), 1 / IPC2221.c);
}

/** Current (A) a cross-section of `aMil2` mil² carries for a rise of `dTC` °C. */
export function currentFor(aMil2: number, dTC: number, k: number): number {
  return k * Math.pow(dTC, IPC2221.b) * Math.pow(aMil2, IPC2221.c);
}

/** Temperature rise (°C) of a cross-section of `aMil2` mil² carrying `currentA`. */
export function tempRiseFor(currentA: number, aMil2: number, k: number): number {
  return Math.pow(currentA / (k * Math.pow(aMil2, IPC2221.c)), 1 / IPC2221.b);
}

export interface TraceInput {
  currentA: number;
  dTC: number;
  thicknessMm: number;
  lengthMm: number;
  ambientC: number;
}

export interface LayerResult {
  areaMm2: number;
  areaMil2: number;
  widthMm: number;
  widthMil: number;
  resistance: number;
  voltageDrop: number;
  power: number;
  currentDensity: number; // A/mm²
}

function layer(k: number, i: TraceInput): LayerResult {
  const aMil2 = areaMil2(i.currentA, i.dTC, k);
  const areaMm2 = aMil2 * MM2_PER_MIL2;
  const widthMm = areaMm2 / i.thicknessMm;
  const tempC = i.ambientC + i.dTC;
  const resistance = (rhoCu(tempC) * (i.lengthMm * 1e-3)) / (areaMm2 * 1e-6);
  return {
    areaMm2,
    areaMil2: aMil2,
    widthMm,
    widthMil: widthMm / MM_PER_MIL,
    resistance,
    voltageDrop: i.currentA * resistance,
    power: i.currentA * i.currentA * resistance,
    currentDensity: i.currentA / areaMm2,
  };
}

export function traceWidth(i: TraceInput) {
  return {
    external: layer(IPC2221.kExternal, i),
    internal: layer(IPC2221.kInternal, i),
    conductorTempC: i.ambientC + i.dTC,
  };
}

/** Advisories for inputs where a board-specific thermal check is particularly important. */
export function ipc2221Warnings(i: TraceInput, widthMil: number): string[] {
  const w: string[] = [];
  const oz = i.thicknessMm / (1.378 * MM_PER_MIL);
  if (i.currentA > 35) w.push('Current exceeds 35 A. Check heat sinking and current distribution along the full route.');
  if (widthMil > 400) w.push('Width exceeds 400 mil. Check whether the copper tapers or necks down near the terminals.');
  if (i.dTC < 10 || i.dTC > 100) w.push('The requested rise is outside the 10–100 °C range used for this calculator’s advisory. Check the estimate against data for your board.');
  if (oz < 0.5 || oz > 3) w.push('Copper weight falls outside the 0.5–3 oz range used for this calculator’s advisory. Confirm finished thickness with the fabricator.');
  if (i.ambientC + i.dTC > 105) w.push('Conductor temperature above 105 °C — check the laminate Tg and nearby parts.');
  return w;
}
