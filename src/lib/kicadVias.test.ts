import { describe,expect,it } from 'vitest';
import { parseKicadBoard } from './kicadImport';
import { laneLink } from './kicadRouting';
import { copperFaces,stubLength } from './kicadVias';

// four copper layers: 0.035 copper, 0.2 prepreg, 1.2 core, 0.2 prepreg
const STACK = `(layer "F.Cu" (type "copper") (thickness 0.035))
  (layer "dielectric 1" (type "prepreg") (thickness 0.2) (material "FR4") (epsilon_r 4.2) (loss_tangent 0.015))
  (layer "In1.Cu" (type "copper") (thickness 0.035))
  (layer "dielectric 2" (type "core") (thickness 1.2) (material "FR4") (epsilon_r 4.4) (loss_tangent 0.015))
  (layer "In2.Cu" (type "copper") (thickness 0.035))
  (layer "dielectric 3" (type "prepreg") (thickness 0.2) (material "FR4") (epsilon_r 4.2) (loss_tangent 0.015))
  (layer "B.Cu" (type "copper") (thickness 0.035))`;

const board = (extra: string) => `(kicad_pcb (version 20240108) (generator "pcbnew") (generator_version "8.0")
  (general (thickness 1.74))
  (layers (0 "F.Cu" signal) (1 "In1.Cu" signal) (2 "In2.Cu" signal) (31 "B.Cu" signal) (44 "Edge.Cuts" user))
  (setup (stackup ${STACK}))
  (net 0 "") (net 1 "GND") (net 2 "/D_P") (net 3 "/D_N") (net 4 "/SIG")
  (gr_rect (start 0 0) (end 100 50) (layer "Edge.Cuts"))
  ${extra}
)`;
const seg = (net: number, layer: string, x1: number, y1: number, x2: number, y2: number, w = 0.15) => `(segment (start ${x1} ${y1}) (end ${x2} ${y2}) (width ${w}) (layer "${layer}") (net ${net}) (uuid "s"))`;
const via = (net: number, x: number, y: number, more = '') => `(via ${more}(at ${x} ${y}) (size 0.45) (drill 0.2) (layers "F.Cu" "B.Cu") (net ${net}) (uuid "v"))`;

/** A pair from F.Cu through vias at x 30 to `inner`, with a ground via `gnd` mm from the positive via. */
const pairBoard = (inner: string, gnd: number, extra = '') =>
  board(
    seg(2, 'F.Cu', 10, 20, 30, 20) + seg(3, 'F.Cu', 10, 20.3, 30, 20.3) + via(2, 30, 20) + via(3, 30, 20.3) + seg(2, inner, 30, 20, 60, 20) + seg(3, inner, 30, 20.3, 60, 20.3) + via(1, 30 - gnd, 20) + extra,
  );


describe('via stubs from the stackup', () => {
  const faces = copperFaces(parseKicadBoard(board('')).stackup)!;
  it('copper faces from the stackup, mask and paste left out', () => {
    expect(faces.get('F.Cu')).toEqual({ top: 0, bottom: 0.035 });
    expect(faces.get('B.Cu')!.bottom).toBeCloseTo(1.74, 9);
  });
  it('the stub is the barrel beyond the outermost layers the signal uses', () => {
    expect(stubLength(['F.Cu', 'B.Cu'], ['F.Cu', 'B.Cu'], faces)).toBe(0);
    expect(stubLength(['F.Cu', 'B.Cu'], ['F.Cu', 'In1.Cu'], faces)).toBeCloseTo(1.74 - 0.27, 9);
    expect(stubLength(['F.Cu', 'B.Cu'], ['In2.Cu', 'B.Cu'], faces)).toBeCloseTo(1.47, 9); // from the top of In2.Cu up to the top of F.Cu
  });
  it('vias of a pair: layers used, stub, nearest ground via; back-drilled and one-sided vias are not measured', () => {
    const r = parseKicadBoard(pairBoard('In1.Cu', 1)).routing!;
    const v = r.nets.find((n) => n.name === '/D_P')!.viaUse!;
    expect(v).toHaveLength(1);
    expect(v[0]).toMatchObject({ span: ['F.Cu', 'B.Cu'], used: ['F.Cu', 'In1.Cu'], retNet: 'GND' });
    expect(v[0].stub).toBeCloseTo(1.47, 4);
    expect(v[0].ret).toBeCloseTo(1, 9);
    expect(r.nets.find((n) => n.name === 'GND')?.viaUse).toBeUndefined(); // plane nets are not listed
    const bd = parseKicadBoard(pairBoard('In1.Cu', 1).replace('(via (at 30 20)', '(via (at 30 20) (backdrill (size 0.4) (layers "B.Cu" "In2.Cu"))')).routing!;
    const b0 = bd.nets.find((n) => n.name === '/D_P')!.viaUse![0];
    expect([b0.backdrill, b0.stub, b0.span]).toEqual([true, undefined, ['F.Cu', 'B.Cu']]);
    const blind = parseKicadBoard(pairBoard('In1.Cu', 1).replace('(via (at 30 20)', '(via blind (at 30 20)')).routing!;
    expect(blind.nets.find((n) => n.name === '/D_P')!.viaUse![0].kind).toBe('blind');
  });
});





describe('lane-to-lane matching', () => {
  it('lanes of one link by name', () => {
    expect(['HDMI_D0_', 'HDMI_D2_', 'HDMI_CLK_', '/CM5/HDMI_PI.CK_', '/CM5/HDMI_PI.D1_'].map(laneLink)).toEqual(['HDMI_', 'HDMI_', 'HDMI_', '/CM5/HDMI_PI.', '/CM5/HDMI_PI.']);
    expect(['DPHY0_P.C_', 'DPHY0_P.D3_', 'HDMI_TXC', 'HDMI_TX2'].map(laneLink)).toEqual(['DPHY0_P.', 'DPHY0_P.', 'HDMI_', 'HDMI_']);
  });

});
