/** Worked examples from the existing mains guide; these are explicit assumptions, not product approvals. */
export const CREEPAGE_DEFAULTS = { ins: 'basic', src: 'mains', vln: 230, ovc: 2, kv: 0.5, vw: 250, pd: 2, mg: 'IIIa', pwb: true, field: 'A', alt: 2000, rib: false, interp: true };

export const CREEPAGE_EXAMPLES = [
  { id: '120-basic', label: '120 V · basic', inputs: { ...CREEPAGE_DEFAULTS, vln: 120, vw: 125 } },
  { id: '120-reinforced', label: '120 V · reinforced', inputs: { ...CREEPAGE_DEFAULTS, vln: 120, vw: 125, ins: 'reinforced' } },
  { id: '230-basic', label: '230 V · basic', inputs: { ...CREEPAGE_DEFAULTS } },
  { id: '230-reinforced', label: '230 V · reinforced', inputs: { ...CREEPAGE_DEFAULTS, ins: 'reinforced' } },
];
