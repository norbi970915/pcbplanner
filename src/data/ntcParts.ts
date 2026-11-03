import type { DataSource } from './source';

export interface NtcPart {
  id: string;
  name: string;
  /** Resistance at 25 °C, Ω. */
  r25: number;
  /** Datasheet B value, K, and the temperature pair (°C) it is defined for. */
  beta: number;
  betaPair: [number, number] | null;
  /** Tolerances, % (null = not part of the preset). */
  rTol: number | null;
  bTol: number | null;
  /** Dissipation constant, mW/K (null = not given). */
  delta: number | null;
  deltaNote?: string;
  /** Operating range from the datasheet, °C. */
  range: [number, number] | null;
  /** Datasheet R/T table: [°C, Ω]. */
  table: readonly (readonly [number, number])[] | null;
  /** Default Steinhart–Hart calibration temperatures (°C, all present in `table`). */
  fit: [number, number, number];
  note: string;
  source: DataSource | null;
}

export const NTC_PARTS: readonly NtcPart[] = [
  {
    id: 'generic',
    name: 'Generic 10 kΩ, B = 3950 K',
    r25: 10e3,
    beta: 3950,
    betaPair: null,
    rTol: null,
    bTol: null,
    delta: null,
    range: null,
    table: null,
    fit: [-40, 25, 125],
    note: 'Sets R25 and B only. Without a datasheet table the Steinhart–Hart points are generated from the Beta model, so both models agree.',
    source: null,
  },
];

export const partById = (id: string) => NTC_PARTS.find((p) => p.id === id);

/** Resistance from a part's table at an exact table temperature, or undefined. */
export const tableR = (part: NtcPart | undefined, tC: number) => part?.table?.find(([t]) => Math.abs(t - tC) < 1e-9)?.[1];
