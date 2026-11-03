// Stackup model, presets and conversion to an impedance geometry.
import { regionStackup } from './stackupRegions';

export type LayerKind = 'mask' | 'copper' | 'dielectric' | 'coverlay' | 'adhesive';
export type CopperRole = 'signal' | 'plane';

export interface Layer {
  id: string;
  kind: LayerKind;
  name: string;
  t: number; // mm
  er?: number;
  df?: number; // loss tangent (dielectric and mask)
  role?: CopperRole;
  material?: string;
  fGHz?: number; // measurement frequency of the entered Dk/Df
}

export interface StackupRegion {
  id: string;
  name: string;
  kind: 'rigid' | 'flex';
  layerIds: string[]; // membership in the shared, ordered layer catalogue
  nominal?: number;
}

export interface Stackup {
  id: string;
  name: string;
  layers: Layer[];
  builtin?: boolean;
  regions?: StackupRegion[];
  construction?: 'rigid' | 'flex' | 'rigid-flex';
  parentId?: string; // flattened region result; never saved as a complete construction
  regionId?: string;
  regionName?: string;
  label?: string; // short name inside its layer-count/thickness group (library stackups)
  note?: string;
  vendor?: string;
  nominal?: number; // nominal finished thickness, mm
}

let uid = 0;
export const newId = () => `l${Date.now().toString(36)}${(uid++).toString(36)}`;

/**
 * Default signal/plane assignment per copper count. Every signal layer gets at
 * least one adjacent reference plane; inner signal layers sit between planes.
 */
export const ROLE_PATTERNS: Record<number, string> = {
  2: 'SP',
  4: 'SPPS',
  6: 'SPSPPS',
  8: 'SPSPPSPS',
  10: 'SPSPPSPSPS',
  12: 'SPSPSPPSPSPS',
};

/** Initial editable estimates, not manufacturer or standards data. */
export const FR4_DF = 0.02;
export const MASK_DF = 0.02;
export const DEFAULT_DF = FR4_DF;
const MASK_ER = 4;
export function createStackup(n: number, thickness: number, er: number): Stackup {
  if (!Number.isInteger(n) || n < 2 || n > 32 || n % 2 || !Number.isFinite(thickness) || thickness <= n * 0.035 || !Number.isFinite(er) || er < 1) throw new Error('Enter an even copper count from 2 to 32, positive board thickness and Dk of at least 1.');
  const id = 'custom-' + newId();
  const gap = (thickness - n * 0.035) / (n - 1);
  const pattern = ROLE_PATTERNS[n] ?? ('S' + 'P'.repeat(n - 2) + 'S');
  const layers: Layer[] = [];
  for (let i = 0; i < n; i++) {
    layers.push({id:id+'-c'+i,kind:'copper',name:'L'+(i+1),t:0.035,role:pattern[i]==='P'?'plane':'signal'});
    if (i < n - 1) layers.push({id:id+'-d'+i,kind:'dielectric',name:'Dielectric '+(i+1),t:gap,er,df:DEFAULT_DF});
  }
  return {id,name:'My '+n+'-layer stackup',layers,builtin:false,nominal:thickness,note:'User-created construction. Initial copper and equal dielectric spacings are editable estimates. Enter actual pressed thicknesses, Dk/Df and reference-plane roles before using results.'};
}

/** Name inside a stackup dropdown group (the group already says layers and thickness). */
export const shortName = (s: Stackup) => s.label ?? s.name;
export const copperCount = (s: Stackup) => regionStackup(s).layers.filter((l) => l.kind === 'copper').length;
export const signalLayers = (s: Stackup) => regionStackup(s).layers.filter((l) => l.kind === 'copper' && l.role !== 'plane');
export const totalThickness = (s: Stackup) => regionStackup(s).layers.reduce((a, l) => a + l.t, 0);
/** Thickness without solder mask (what the fab quotes as board thickness). */
export const boardThickness = (s: Stackup) => regionStackup(s).layers.filter((l) => l.kind !== 'mask').reduce((a, l) => a + l.t, 0);

export interface Ply {
  t: number;
  er: number;
  df?: number;
  fGHz?: number;
}

/**
 * Plies of a run of layers, in order. Copper of an intermediate (unreferenced)
 * signal layer is kept as a ply with the εr of the surrounding dielectric,
 * because the resin fills around it.
 */
function plies(layers: Layer[]): Ply[] {
  const known = layers.filter((l) => l.kind !== 'copper' && l.kind !== 'mask');
  const tk = known.reduce((a, l) => a + l.t, 0);
  const avg = tk > 0 ? known.reduce((a, l) => a + l.t * (l.er ?? 4), 0) / tk : 4;
  return layers.map((l) => ({ t: l.t, er: l.kind !== 'copper' ? (l.er ?? 4) : avg, df: l.df, fGHz: l.fGHz }));
}

/** Total thickness and thickness-weighted average εr of a list of plies. */
function combine(p: Ply[]) {
  const t = p.reduce((a, l) => a + l.t, 0);
  const er = t > 0 ? p.reduce((a, l) => a + l.t * l.er, 0) / t : 4;
  return { t, er };
}

export interface StackupGeometry {
  type: 'microstrip' | 'embedded' | 'stripline';
  h: number;
  er: number;
  t: number;
  h2?: number;
  er2?: number;
  mask?: { c1: number; c2: number; er: number };
  /** plies from the reference plane up to the trace (sum = h) */
  below?: Ply[];
  /** plies from the trace upward to the other plane or the surface (sum = h2) */
  above?: Ply[];
  outer: boolean;
  note: string;
}

/**
 * Derive the impedance cross-section for a copper layer from the stackup.
 * The reference planes are the nearest copper layers marked as planes.
 */
export function geometryForLayer(s: Stackup, layerId: string, regionId?: string): StackupGeometry | null {
  s = regionStackup(s, regionId);
  if(s.layers.some(l=>l.kind!=='copper' && (!Number.isFinite(l.er) || (l.er ?? 0)<1))) return null;
  const idx = s.layers.findIndex((l) => l.id === layerId);
  if (idx < 0 || s.layers[idx].kind !== 'copper') return null;
  const trace = s.layers[idx];
  const outerCopper = idx === s.layers.findIndex(l=>l.kind==='copper') || idx === s.layers.findLastIndex(l=>l.kind==='copper');
  const traceLabel = (s.regionName ? s.regionName + ' / ' : '') + trace.name;

  const scan = (dir: 1 | -1) => {
    const dielectrics: Layer[] = [];
    const masks: Layer[] = [];
    let plane: Layer | null = null;
    for (let i = idx + dir; i >= 0 && i < s.layers.length; i += dir) {
      const l = s.layers[i];
      if (l.kind === 'copper') {
        if (l.role === 'plane') {
          plane = l;
          break;
        }
        dielectrics.push(l); // an intermediate signal layer: its thickness is part of the spacing
        continue;
      }
      if (l.kind === 'mask') masks.push(l);
      else dielectrics.push(l);
    }
    // plies ordered outward from the trace
    return { run: plies(dielectrics), masks, plane };
  };
  const up = scan(-1);
  const down = scan(1);
  const planes = [up.plane, down.plane].filter(Boolean).length;

  if (planes === 0) return null;
  if (planes === 2) {
    const a = combine(down.run);
    const b = combine(up.run);
    return {
      type: 'stripline',
      h: a.t,
      er: a.er,
      h2: b.t,
      er2: b.er,
      t: trace.t,
      below: [...down.run].reverse(),
      above: up.run,
      outer: false,
      note: `${traceLabel}: stripline between ${down.plane!.name} and ${up.plane!.name}.`,
    };
  }
  const ref = up.plane ? up : down;
  const open = up.plane ? down : up;
  const below = combine(ref.run);
  const cover = combine(open.run);
  if (cover.t === 0) {
    const m = open.masks[0];
    return {
      type: 'microstrip',
      h: below.t,
      er: below.er,
      t: trace.t,
      mask: m ? { c1: m.t, c2: m.t / 2, er: m.er ?? MASK_ER } : undefined,
      below: [...ref.run].reverse(),
      outer: true,
      note: `${traceLabel}: surface microstrip over ${ref.plane!.name}${m ? ', solder-mask coated' : ''}.`,
    };
  }
  return {
    type: 'embedded',
    h: below.t,
    er: below.er,
    h2: cover.t,
    er2: cover.er,
    t: trace.t,
    below: [...ref.run].reverse(),
    above: open.run,
    outer: outerCopper,
    note: `${traceLabel}: embedded microstrip over ${ref.plane!.name}.`,
  };
}
