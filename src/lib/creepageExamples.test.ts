import { expect, it } from 'vitest';
import { CREEPAGE_DEFAULTS, CREEPAGE_EXAMPLES } from './creepageExamples';
import { altitudeFactor, clearance, creepage, ratedImpulse, reinforcedImpulse } from './creepage';

it('reproduces all four existing guide examples with complete, explicit settings', () => {
  const expected = [[0.5, 0.25, 0.5], [1.5, 0.5, 1.5], [1.5, 1, 1.5], [3, 2, 3]];
  CREEPAGE_EXAMPLES.forEach(({ inputs: p }, index) => {
    expect(Object.keys(p).sort()).toEqual(Object.keys(CREEPAGE_DEFAULTS).sort());
    expect(p).toMatchObject({ src: 'mains', ovc: 2, pd: 2, mg: 'IIIa', pwb: true, field: 'A', alt: 2000, rib: false });
    const impulse = ratedImpulse(p.vln, 2)!.v;
    const reinforced = p.ins === 'reinforced';
    const throughAir = clearance((reinforced ? reinforcedImpulse(impulse) : impulse) / 1000, 'A', 2, true, false).mm * altitudeFactor(p.alt)!.k;
    const alongSurface = creepage(p.vw, 2, 'IIIa', true, false, p.interp).mm * (reinforced ? 2 : 1);
    expect([throughAir, alongSurface, Math.max(throughAir, alongSurface)]).toEqual(expected[index]);
  });
});
