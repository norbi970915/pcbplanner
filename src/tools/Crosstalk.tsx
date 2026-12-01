import { CrosstalkDiagram } from '../components/CrosstalkDiagram';
import { useEffect, useMemo, useState } from 'react';
import { ToolPage } from '../components/ToolPage';
import { ComparisonButton, ComparisonPanel } from '../components/DesignComparison';
import { PlyEditor } from '../components/PlyEditor';
import { useDesignComparison } from '../state/useDesignComparison';
import { comparisonRow as row } from '../lib/designComparison';
import { Big, Check, LenField, Notes, NumField, Panel, Result, Section, SelectField } from '../components/ui';
import { CROSSTALK_DEFAULTS, crosstalkGeometry, xtalk } from '../lib/crosstalk';
import { formatPlies, parsePlies } from '../lib/plies';
import { runPooled, useFieldSolve } from '../lib/solverClient';
import { fmt, fromMm } from '../lib/units';
import { useSettings } from '../state/settings';
import { useUrlState } from '../state/useUrlState';

const DEFAULTS = CROSSTALK_DEFAULTS;
const RATIOS = [1, 1.5, 2, 3, 4, 5];
const TYPE_LABEL: Record<string, string> = { microstrip: 'Surface microstrip', embedded: 'Embedded microstrip', stripline: 'Stripline' };

export default function Crosstalk() {
  const [p, set, reset] = useUrlState(DEFAULTS);
  const { unit } = useSettings();
  const built = useMemo(() => crosstalkGeometry(p, p.s), [p]);
  const errors = [...built.errors, ...(p.len > 0 ? [] : ['Coupled length must be greater than 0.']), ...(p.tr > 0 ? [] : ['Rise time must be greater than 0.'])];
  const ok = !!built.geom && !errors.length;
  const geom = ok ? built.geom : null;
  const st = useFieldSolve(geom, { accuracy: 'normal', even: true });
  const x = st.result?.even && st.result.odd ? xtalk(st.result, p.len, p.tr, p.v) : null;
  const plyBelow = parsePlies(p.dl) ?? [];
  const plyAbove = parsePlies(p.dl2) ?? [];
  const homogeneous = p.type === 'stripline' && !plyBelow.length && !plyAbove.length && p.er === p.er2;

  // spacing sweep on the worker pool
  const [sweep, setSweep] = useState<{ ratio: number; kb: number; fext: number }[] | null>(null);
  const sweepKey = JSON.stringify({ ...p, s: 0 });
  useEffect(() => {
    if (!ok) return;
    let alive = true;
    setSweep(null);
    Promise.all(
      RATIOS.map((k) => {
        const g = crosstalkGeometry(p, k * p.w).geom;
        return g
          ? runPooled({ type: 'solve', geom: g, opts: { accuracy: 'fast', even: true } }).then((r) => (r.ok && r.result?.even && r.result.odd ? { ratio: k, ...xtalk(r.result, p.len, p.tr, 1) } : null))
          : Promise.resolve(null);
      }),
    ).then((rows) => alive && setSweep(rows.filter(Boolean) as { ratio: number; kb: number; fext: number }[]));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sweepKey, ok]);

  const L = (mm: number) => `${fmt(fromMm(mm, unit), 4)} ${unit}`;
  const pct = (v: number) => `${fmt(100 * v, 3)} %`;

  const comparison = useDesignComparison('/crosstalk', {
    state: p,
    inputs: [
      row('type', 'Line type', TYPE_LABEL[p.type] ?? p.type), ...(p.type === 'microstrip' ? [row('mask', 'Solder mask', p.mask)] : []),
      ...(p.type === 'microstrip' && p.mask ? [row('c1', 'Mask over laminate', p.c1, 'mm'), row('c2', 'Mask over trace', p.c2, 'mm'), row('erm', 'Mask Dk', p.erm)] : []),
      row('w', 'Trace width', p.w, 'mm'), row('etch', 'Etch (W − top)', p.etch, 'mm'), row('t', 'Copper thickness', p.t, 'mm'), row('s', 'Edge-to-edge gap', p.s, 'mm'),
      ...(plyBelow.length ? [row('dl', 'Lower dielectric plies', p.dl)] : [row('h', 'Height to lower plane', p.h, 'mm'), row('er', 'Lower dielectric Dk', p.er)]),
      ...(p.type !== 'microstrip' ? (plyAbove.length ? [row('dl2', 'Upper dielectric plies', p.dl2)] : [row('h2', p.type === 'stripline' ? 'Height to upper plane' : 'Cover thickness', p.h2, 'mm'), row('er2', 'Upper dielectric Dk', p.er2)]) : []),
      row('len', 'Coupled length', p.len, 'mm'), row('tr', 'Rise time', p.tr, 'ps'), row('v', 'Aggressor swing', p.v, 'V'),
    ],
    results: [
      row('next', 'Near-end crosstalk (NEXT)', x ? x.next * 1000 : null, 'mV'),
      row('fext', 'Far-end crosstalk (magnitude)', x ? Math.abs(x.fext) * 1000 : null, 'mV'),
      row('kb', 'Saturated NEXT coefficient', x ? x.kb * 100 : null, '%'),
      row('td', 'Coupled-section delay', x ? x.td * 1e12 : null, 'ps'),
      row('zeven', 'Even-mode impedance', st.result?.even?.z ?? null, 'Ω'),
      row('zodd', 'Odd-mode impedance', st.result?.odd?.z ?? null, 'Ω'),
    ],
  }, ok && !!x && !st.busy && !st.error, set);

  const properties = (
    <>
      <Section title="Line Pair">
        <SelectField
          label="Line type"
          value={p.type as 'microstrip' | 'embedded' | 'stripline'}
          onChange={(v) => set({ type: v })}
          options={[
            { value: 'microstrip', label: TYPE_LABEL.microstrip },
            { value: 'embedded', label: TYPE_LABEL.embedded },
            { value: 'stripline', label: TYPE_LABEL.stripline },
          ]}
        />
        {p.type === 'microstrip' && <Check label="Solder mask coating" checked={p.mask} onChange={(v) => set({ mask: v })} />}
        {p.type === 'microstrip' && p.mask && (
          <>
            <LenField label="Mask over laminate" symbol="C1" value={p.c1} onChange={(v) => set({ c1: v })} allowZero />
            <LenField label="Mask over trace" symbol="C2" value={p.c2} onChange={(v) => set({ c2: v })} allowZero />
            <NumField label="Mask εr" value={p.erm} onChange={(v) => set({ erm: v })} min={1} allowZero />
          </>
        )}
        <LenField label="Trace width" hint="Copper trace width. The cross-section is schematic; use the numerical dimensions for fabrication." symbol="W" value={p.w} onChange={(v) => set({ w: v })} />
        <LenField label="Etch (W − top)" diagramKey="etch" hint="Trapezoidal etch: the top of each trace is narrower by this amount. Zero for rectangular copper; 0.5 mil is typical for 1 oz." value={p.etch} onChange={(v) => set({ etch: v })} allowZero />
        <LenField label="Copper thickness" hint="Copper thickness after processing. Selecting oz converts copper weight to an approximate thickness." symbol="T" value={p.t} onChange={(v) => set({ t: v })} units={['mm', 'mil', 'um', 'oz']} />
        <LenField label="Edge-to-edge spacing" hint="Copper edge-to-edge clearance between the two traces. Centre pitch equals W + S." symbol="S" value={p.s} onChange={(v) => set({ s: v })} />
      </Section>
      <Section title={p.type === 'stripline' ? 'Dielectric Below' : 'Dielectric'}>
        <Check
          label="Stacked plies (different Dk)"
          checked={!!plyBelow.length}
          onChange={(v) => set({ dl: v ? formatPlies([{ t: p.h / 2, dk: p.er }, { t: p.h / 2, dk: p.er }]) : '' })}
          hint="Model each prepreg or core between the plane and the traces separately, with its own Dk."
        />
        {plyBelow.length ? (
          <PlyEditor value={p.dl} onChange={(v) => set({ dl: v })} firstLabel="plane" />
        ) : (
          <>
            <LenField label={p.type === 'stripline' ? 'Plane to trace' : 'Height to plane'} hint="Dielectric distance from the nearest copper trace face to the reference plane; copper thickness is separate." symbol="H" value={p.h} onChange={(v) => set({ h: v })} />
            <NumField label="Dielectric constant" diagramKey="er" hint="Relative permittivity (Dk). Use a laminate value appropriate for your signal frequency." symbol="εr" value={p.er} onChange={(v) => set({ er: v })} min={1} allowZero />
          </>
        )}
      </Section>
      {p.type !== 'microstrip' && (
        <Section title={p.type === 'stripline' ? 'Dielectric Above' : 'Cover Dielectric'}>
          <Check
            label="Stacked plies (different Dk)"
            checked={!!plyAbove.length}
            onChange={(v) => set({ dl2: v ? formatPlies([{ t: p.h2 / 2, dk: p.er2 }, { t: p.h2 / 2, dk: p.er2 }]) : '' })}
            hint="Model each prepreg or core between the traces and the layer above separately."
          />
          {plyAbove.length ? (
            <PlyEditor value={p.dl2} onChange={(v) => set({ dl2: v })} firstLabel="trace" />
          ) : (
            <>
              <LenField label={p.type === 'stripline' ? 'Trace to upper plane' : 'Cover thickness'} hint="Dielectric distance between the trace and the upper reference plane or the top of the cover." symbol="H2" value={p.h2} onChange={(v) => set({ h2: v })} />
              <NumField label="Upper εr" diagramKey="er2" hint="Relative permittivity of the upper dielectric." value={p.er2} onChange={(v) => set({ er2: v })} min={1} allowZero />
            </>
          )}
        </Section>
      )}
      <Section title="Signal">
        <LenField label="Coupled length" symbol="Len" value={p.len} onChange={(v) => set({ len: v })} units={['mm', 'cm', 'in', 'mil']} />
        <NumField label="Rise time (10–90 %)" symbol="tr" value={p.tr} onChange={(v) => set({ tr: v })} unit="ps" />
        <NumField label="Aggressor swing" symbol="V" value={p.v} onChange={(v) => set({ v })} unit="V" />
      </Section>
    </>
  );

  return (
    <ToolPage
      title="Crosstalk Calculator"
      description="Near-end (NEXT) and far-end (FEXT) crosstalk between two parallel PCB traces, from the even- and odd-mode solution of the field solver, with a sweep over the spacing."
      onReset={reset}
      reportBusy={st.busy}
      properties={properties}
      status={x ? `NEXT ${pct(x.next / p.v)} (${fmt(x.next * 1000, 4)} mV) · FEXT ${fmt(Math.abs(x.fext) * 1000, 4)} mV` : st.busy ? 'Solving…' : 'Check the inputs'}
      method={<Method />}
    >
      <Notes kind="error" items={ok ? (st.error ? [st.error] : []) : errors.length ? errors : ['Check the inputs.']} />
      {/* drawn with placeholders until the first solve finishes, so the page does not jump when results arrive */}
      {ok && (
        <div className="grid gap-3 xl:grid-cols-2">
          <Panel title="Results" right={<ComparisonButton comparison={comparison} />}>
            <div className="flex flex-wrap gap-8 px-2.5 py-2">
              <Big label="Near-end crosstalk (NEXT)" value={x ? fmt(x.next * 1000, 4) : '—'} unit="mV" busy={st.busy} />
              <Big label="Far-end crosstalk (FEXT)" value={x ? fmt(Math.abs(x.fext) * 1000, 4) : '—'} unit="mV" busy={st.busy} />
            </div>
            <table className="tbl">
              <tbody>
                <Result label="Backward coefficient Kb (saturated NEXT)" value={x ? pct(x.kb) : '—'} strong />
                <Result label="NEXT as % of aggressor" value={x ? pct(x.next / p.v) : '—'} sub={!x ? ' ' : x.saturated ? 'saturated: coupled length exceeds the rise-time length' : `grows with length until ${L(x.satLenMm)}`} />
                <Result label="FEXT as % of aggressor" value={x ? pct(Math.abs(x.fext) / p.v) : '—'} sub={!x ? ' ' : x.fextSaturated ? 'saturated: modal delay difference exceeds the rise time (max V/2)' : homogeneous ? 'homogeneous stripline: FEXT cancels' : 'grows linearly with the coupled length'} />
                <Result label="Zeven / Zodd" value={x && st.result ? `${fmt(st.result.even!.z, 4)} / ${fmt(st.result.odd!.z, 4)}` : '—'} unit="Ω" />
                <Result label="εeff even / odd" value={x && st.result ? `${fmt(st.result.even!.eeff, 4)} / ${fmt(st.result.odd!.eeff, 4)}` : '—'} />
                <Result label="Coupled-section delay" value={x ? fmt(x.td * 1e12, 4) : '—'} unit="ps" />
              </tbody>
            </table>
          </Panel>
          <Panel title="Spacing Sweep (same geometry)">
            <table className="tbl" aria-busy={ok && !sweep}>
              <thead>
                <tr>
                  <th>Edge gap</th>
                  <th className="v">S</th>
                  <th className="v">NEXT (Kb)</th>
                  <th className="v">FEXT at this length</th>
                </tr>
              </thead>
              <tbody>
                {sweep
                  ? sweep.map((r) => (
                      <tr key={r.ratio} className={Math.abs(r.ratio * p.w - p.s) < 1e-9 ? 'sel' : ''}>
                        <td>{r.ratio} W</td>
                        <td className="v">{L(r.ratio * p.w)}</td>
                        <td className="v">{pct(r.kb)}</td>
                        <td className="v">{pct(Math.abs(r.fext))}</td>
                      </tr>
                    ))
                  : RATIOS.map((k) => (
                      <tr key={k}>
                        <td>{k} W</td>
                        <td className="v">{L(k * p.w)}</td>
                        <td className="v text-faint" colSpan={2}>
                          solving…
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
            <p className="px-2.5 py-1.5 text-faint">Sweep rows use edge clearance S. The 2 W row corresponds to the 3W centre-pitch reference (P = W + S).</p>
          </Panel>
        </div>
      )}
      <ComparisonPanel comparison={comparison} />
      {ok && <Panel title="Trace Spacing and the 3W Reference"><CrosstalkDiagram width={p.w} spacing={p.s} length={L}/></Panel>}
    </ToolPage>
  );
}

export function Method() {
  return (
    <>
      <h2>Even and odd modes</h2>
      <p>Two coupled lines are described by their even-mode (both lines driven alike) and odd-mode (driven oppositely) impedances and effective dielectric constants, which the field solver computes directly.</p>
      <div className="eq">
        <span className="no">(1)</span>
        <i>K</i>
        <sub>b</sub> = (<i>Z</i>
        <sub>even</sub> − <i>Z</i>
        <sub>odd</sub>) / (2 (<i>Z</i>
        <sub>even</sub> + <i>Z</i>
        <sub>odd</sub>))
      </div>
      <p>
        Near-end noise grows with coupled length until the round-trip delay 2<i>T</i>
        <sub>D</sub> equals the rise time, then saturates at <i>K</i>
        <sub>b</sub> · <i>V</i>. Far-end noise comes from the difference in modal velocities. It is zero in homogeneous stripline and grows linearly with length in microstrip:
      </p>
      <div className="eq">
        <span className="no">(2)</span>
        <i>V</i>
        <sub>FEXT</sub> = <i>V</i> · (<i>T</i>
        <sub>D,even</sub> − <i>T</i>
        <sub>D,odd</sub>) / (2 <i>t</i>
        <sub>r</sub>)
      </div>
      <p>Both expressions assume weak coupling, matched terminations and a linear edge, which are standard first-order assumptions.</p>
      <p>The cross-section is the one the Impedance Calculator builds for an edge-coupled pair: surface microstrip with optional solder mask (C1 over the laminate, C2 over the traces), embedded microstrip under a dielectric cover, or stripline, each dielectric as one layer or as stacked plies, and an optional trapezoidal etch.</p>
      <h2>References</h2>
      <ol>
        <li>E. Bogatin, <i>Signal and Power Integrity – Simplified</i>, 3rd ed., ch. 10.</li>
        <li>H. Johnson, M. Graham, <i>High-Speed Digital Design</i>, 1993.</li>
      </ol>
    </>
  );
}
