/// <reference types="node" />
// The Trace Loss and timing mappings of "From KiCad Project" on the example project, checked against
// the routing check of /kicad-project (kicadRoutingSolve.useRoutingCheck → checkItem).
import { describe,expect,it } from 'vitest';
import { KICAD_ANALYSIS_DEFAULTS } from '../components/kicad/useKicadAnalysis';
import { FOILS } from '../data/laminates';
import { djordjevicSarkar } from './dielectric';
import { solve } from './fieldsolver';
import { psPerMm } from './interfaceRules';
import { EXAMPLE_FILE,EXAMPLE_PROJECT_FILE,exampleBoard,exampleProject } from './kicadExample';
import { analyseRequest,lossRequest } from './kicadImpedance';
import { parseKicadBoard } from './kicadImport';
import { timingPatch,timingSource,traceLossPatch } from './kicadLossTiming';
import { projectCalc,projectPlans,resolvePick,routeGroups,type KicadPickSelection,type KicadProjectData } from './kicadProjectQueries';
import { checkItem,itemLayers,pairCoupled,parseKicadProject,solveWidth,targetById,type LayerSolve } from './kicadRouting';
import { lossGHz } from './kicadRoutingSolve';
import { lineLoss } from './loss';
import { delayPsPerMm } from './signal';
import type { LossRequest } from './solver.worker';
import { buildTraceLossRequest,TRACE_LOSS_DEFAULTS,type TraceLossInputs } from './traceLossRequest';

const board = parseKicadBoard(exampleBoard());
const project = parseKicadProject(exampleProject(), EXAMPLE_PROJECT_FILE);
const data: KicadProjectData = { boardName: EXAMPLE_FILE, board, project, projectName: EXAMPLE_PROJECT_FILE, otherBoards: [], roleOverrides: {} };
const L = (mm: number) => `${mm.toFixed(4)} mm`;
const settings = { gapRule: 'fixed' as const, gap: KICAD_ANALYSIS_DEFAULTS.gap, fGHz: KICAD_ANALYSIS_DEFAULTS.f, rqUm: FOILS.find((f) => f.id === KICAD_ANALYSIS_DEFAULTS.foil)!.rq };

const runLoss = ({ slabSpecs, maskSpec, ...rest }: LossRequest) => lineLoss({ ...rest, slabModels: slabSpecs.map(djordjevicSarkar), maskModel: maskSpec ? djordjevicSarkar(maskSpec) : undefined });

/** The routing check's item, target and loss frequency for a pair or net (its default settings, solder mask on). */
function routing(name: string) {
  const g = routeGroups(data).find((x) => x.items.some((i) => i.name === name))!;
  const item = g.items.find((i) => i.name === name)!;
  const target = targetById(g.suggest);
  return { item, target, f: lossGHz(target, settings.fGHz) };
}

/** What the routing check solves per layer: Z and εeff of the measured line, and its loss in dB/in at the target's frequency. */
function routingSolves(name: string, withLoss: boolean): Record<string, LayerSolve> {
  const { item, f } = routing(name);
  const calc = projectCalc(data)!;
  const plans = projectPlans(data);
  const out: Record<string, LayerSolve> = {};
  for (const l of itemLayers(item)) {
    const plan = plans.find((p) => p.layer.name === l.layer)!;
    if (item.kind === 'pair' && !pairCoupled(l)) continue;
    const w = solveWidth(l);
    const s = item.kind === 'pair' ? l.gap : undefined;
    const q = analyseRequest(plan.sg!, w, s);
    const r = solve(q.geom, q.opts);
    const solved: LayerSolve = s !== undefined ? { z: r.zdiff, eeff: r.odd?.eeff } : { z: r.se?.z, eeff: r.se?.eeff };
    if (withLoss) solved.dbPerIn = (runLoss(lossRequest(calc, plan, w, s, s !== undefined, { ...settings, fGHz: f })).points[0].alpha / 1000) * 25.4;
    out[l.layer] = solved;
  }
  return out;
}

/** Apply in the Trace Loss calculator from its defaults, then what it solves at the frequency of interest. */
function appliedLoss(sel: KicadPickSelection, length: 'layer' | 'route' = 'layer', cur: TraceLossInputs = TRACE_LOSS_DEFAULTS) {
  const r = traceLossPatch(data, resolvePick(data, sel), cur, { length, L });
  if ('error' in r) throw new Error(r.error);
  const state = { ...cur, ...r.patch };
  const req = buildTraceLossRequest(state).req!;
  const at = runLoss({ ...req, freqs: [req.fRef] }).points[0];
  const dbPerIn = at.alpha / 39.3700787;
  return { ...r, state, dbPerIn, db: (dbPerIn * state.len) / 25.4 };
}

describe('Trace Loss from the KiCad project', () => {




  it('the whole route instead of the layer length; a net is single-ended; the frequency stays without an interface', () => {
    expect(appliedLoss({ layer: 'In2.Cu', pair: '/USB_D' }, 'route').patch.len).toBeCloseTo((46.639457279872715 + 46.63987149343508) / 2, 5);
    const clk = appliedLoss({ layer: 'In2.Cu', net: '/CLK' }, 'layer', { ...TRACE_LOSS_DEFAULTS, f: 2.5 });
    expect(clk.patch).toMatchObject({ mode: 'se', w: 0.121, len: 65, f: 2.5 });
    expect(clk.patch.s).toBeUndefined();
    expect(appliedLoss({ layer: 'In2.Cu', net: '/CLK' }, 'route').patch.len).toBe(105);
    expect(traceLossPatch(data, resolvePick(data, { layer: 'In1.Cu', pair: '/USB_D' }), TRACE_LOSS_DEFAULTS, { length: 'layer', L })).toHaveProperty('error');
  });





  it('says when the copper model differs from the routing check’s', () => {
    expect(appliedLoss({ layer: 'F.Cu', pair: '/HDMI_D0' }).note).not.toContain('copper settings differ');
    const r = traceLossPatch(data, resolvePick(data, { layer: 'F.Cu', pair: '/HDMI_D0' }), { ...TRACE_LOSS_DEFAULTS, rough: 'huray' }, { length: 'layer', L });
    expect('note' in r && r.note).toContain('copper settings differ');
  });
});

describe('Delay and timing from the KiCad project', () => {
  /** Apply in the timing tool: the solve the tool runs on the worker, then the patch. */
  const applied = (sel: KicadPickSelection) => {
    const v = resolvePick(data, sel);
    const src = timingSource(v, L);
    if ('error' in src) throw new Error(src.error);
    const r = solve(src.req.geom, src.req.opts);
    const eeff = (src.diff ? r.odd?.eeff : r.se?.eeff)!;
    return { src, eeff, ...timingPatch(v, src, eeff, L) };
  };

  it('the delay per length is the routing check’s', () => {
    for (const e of [1, 2.9, 3.4, 4.36]) expect(delayPsPerMm(e)).toBeCloseTo(psPerMm(e), 12);
  });

  it('a pair fills both lengths and εeff of its main layer; the skew in ps equals the routing check’s', { timeout: 60_000 }, () => {
    for (const [name, layer] of [
      ['/USB_D', 'In2.Cu'],
      ['/HDMI_D0', 'F.Cu'],
    ]) {
      const { patch, src } = applied({ layer, pair: name });
      const { item, target } = routing(name);
      const res = checkItem(item, target, routingSolves(name, false), L);
      expect(src.diff).toBe(true);
      expect([patch.src, patch.len, patch.lenB]).toEqual(['direct', res.lenP, res.lenN]);
      const ps = Math.abs(patch.len! - patch.lenB!) * delayPsPerMm(patch.eeff);
      expect(res.skew!.ps).toBeGreaterThan(0);
      expect(ps / res.skew!.ps!).toBeCloseTo(1, 5);
    }
  });



  it('a net alone fills the first length with its single-ended εeff; a pair and a net compare the pair with the net', () => {
    const clk = applied({ layer: 'In2.Cu', net: '/CLK' });
    expect(clk.src.diff).toBe(false);
    expect(clk.patch.len).toBe(105);
    expect(clk.patch.lenB).toBeUndefined();
    expect(clk.patch.skew).toBeUndefined();
    expect(clk.eeff).toBeGreaterThan(4); // stripline: about the laminate's Dk
    const both = applied({ layer: 'F.Cu', pair: '/HDMI_D0', net: '/CLK' });
    expect([both.patch.len, both.patch.lenB, both.patch.skew]).toEqual([44.0893420416774, 105, undefined]);
    expect(timingSource(resolvePick(data, { layer: 'F.Cu' }), L)).toEqual({ error: 'Choose a pair or a net.' });
  });

  it('a pair not routed on the chosen layer falls back to its class and says where the routing check takes its delay', () => {
    const { src, note } = applied({ layer: 'B.Cu', pair: '/USB_D' });
    expect([src.w, src.s]).toEqual([0.117, 0.15]);
    expect(note).toContain('The routing check takes the delay of In2.Cu');
  });
});
