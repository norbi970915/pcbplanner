import type { DataSource } from './source';

export type RuleKey = 'z' | 'skew' | 'length' | 'loss' | 'cap' | 'via' | 'ref' | 'term' | 'space' | 'clock' | 'other';

export interface SpecRule {
  key: RuleKey;
  label: string;
  /** What the document requires, as text. */
  req: string;
  detail?: string;
  /** true when the interface specification itself demands it. */
  normative?: boolean;
  src: number;
}

export interface InterfaceSpec {
  id: string;
  name: string;
  family: string;
  /** One line for the tool header and the page description. */
  summary: string;
  /** Line rate per lane or per line, Gb/s. */
  rateGbps: number;
  nyquistGHz: number;
  encoding: string;
  /** Impedance the pair or line is built to. */
  z: { kind: 'diff' | 'se'; target: number; min?: number; max?: number; note?: string };
  /** A second controlled impedance on the same interface (clock pair, single-ended target of a pair, …). */
  z2?: { kind: 'diff' | 'se'; target: number; label: string };
  intraPairPs?: number;
  intraPairMm?: number;
  /** The intra-pair limit above is a vendor layout guideline, not a limit of the specification:
   *  a pair over it is a warning, and a fail only beyond intraPairBudgetPs. */
  intraPairGuideline?: boolean;
  /** Intra-pair skew the specification itself allows, ps, where the routing limit above is a tighter guideline. */
  intraPairBudgetPs?: number;
  laneSkewPs?: number;
  laneSkewMm?: number;
  /**
   * Vendor layout guidelines the routing check measures on a routed board, each with the index of the source
   * it was read in. They are recommendations, so a pair outside one is a warning, never a fail.
   */
  layout?: LayoutGuides;
  /** Names for the two skew limits where “intra-pair” and “lane-to-lane” do not fit. */
  skewLabels?: { intra?: string; lane?: string };
  /** Board share of the channel insertion loss at the Nyquist frequency, dB. */
  lossBudgetDb?: number;
  lossNote?: string;
  maxLenMm?: number;
  /** Limit given as a delay rather than a length (DDR and other memory buses). */
  maxDelayPs?: number;
  /** Laminate quality the published length limits assume, dB per inch per GHz. */
  maxLossPerInGHz?: number;
  rules: SpecRule[];
  sources: DataSource[];
}

export interface Guide {
  value: number;
  src: number;
}

export interface LayoutGuides {
  /** Longest via stub, mm (the unused barrel beyond the outermost layer the signal uses). */
  viaStubMm?: Guide;
  /** Ground stitching via within this distance of each signal via (centre to centre, mm) where the pair moves to a layer with no common reference plane. */
  returnViaMm?: Guide;
  /** Most vias on each trace of a pair. */
  viasPerTrace?: Guide;
  /** Both traces of a pair have the same number of vias. */
  equalVias?: { src: number };
  /** Edge-to-edge spacing to any other signal on the same layer, mm. */
  spaceMm?: Guide;
  /** Edge-to-edge spacing to another pair, mm. */
  pairSpaceMm?: Guide;
  /** Spacing to another pair in trace widths (the 5W rule). */
  pairSpaceW?: Guide;
  /** Spacing to another pair in heights of the trace above its reference plane. */
  pairSpaceH?: Guide;
  /** Length difference between the lanes of one link (a layout guideline, mm or ps) … */
  laneSkewMm?: Guide;
  laneSkewPs?: Guide;
  /** … and the lane-to-lane skew the specification allows, ps: beyond it a lane fails. */
  laneSkewBudgetPs?: Guide;
}

export const INTERFACES: InterfaceSpec[] = [];
export const INTERFACE_FAMILIES: string[] = [];
export const interfaceById = (id: string) => INTERFACES.find(i => i.id === id);
