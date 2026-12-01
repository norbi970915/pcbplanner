import { useId, useMemo, useState } from 'react';
import { SiField } from '../components/SiField';
import { ToolPage } from '../components/ToolPage';
import { Big, Notes, NumField, Panel, Result, Section, Segmented, SelectField } from '../components/ui';
import {
  cascadeAt,
  chebyshevCornerRatio,
  designFilter,
  MAX_ORDER,
  requiredSlewRate,
  RESPONSE_LABEL,
  RIPPLE_DB,
  sectionPeak,
  type CapSeries,
  type FilterDesign,
  type FilterKind,
  type FilterResponse,
  type FilterTopology,
  type SectionCircuit,
  type SectionDesign,
} from '../lib/activeFilter';
import type { ESeries } from '../lib/electronics';
import { fmt, si } from '../lib/units';
import { useUrlState } from '../state/useUrlState';

const DEFAULTS = {
  kind: 'lowpass', resp: 'butterworth', order: 4, fc: 1000, topo: 'sallen-key', gain: 1,
  cap: 'auto', rl: 10e3, c: 10e-9, rser: 'E96', cser: 'E12', gbw: 1e6, sr: 0.5, vpp: 2,
};

const RESPONSES = Object.keys(RESPONSE_LABEL) as FilterResponse[];
const asResp = (s: string): FilterResponse => (RESPONSES.includes(s as FilterResponse) ? (s as FilterResponse) : 'butterworth');
const asR = (s: string): ESeries => (s === 'E12' || s === 'E24' ? s : 'E96');
const asC = (s: string): CapSeries => (s === 'E6' || s === 'E24' ? s : 'E12');
const pct = (e: number) => `${e >= 0 ? '+' : ''}${fmt(e * 100, 3)} %`;
const DB3 = 10 * Math.log10(2);
const CIRCUIT_LABEL: Record<SectionCircuit, string> = {
  lp1: '1st-order low-pass',
  hp1: '1st-order high-pass',
  'lp-sk': 'Sallen-Key low-pass',
  'lp-mfb': 'MFB low-pass',
  'hp-sk': 'Sallen-Key high-pass',
  'hp-mfb': 'MFB high-pass',
};

export default function ActiveFilter() {
  const [p, set, reset] = useUrlState(DEFAULTS);
  const kind: FilterKind = p.kind === 'highpass' ? 'highpass' : 'lowpass';
  const resp = asResp(p.resp);
  const topo: FilterTopology = p.topo === 'mfb' ? 'mfb' : 'sallen-key';
  const capMode = p.cap === 'fixed' ? 'fixed' : 'auto';
  const rSeries = asR(p.rser);
  const cSeries = asC(p.cser);
  const order = Math.round(p.order);

  const errors: string[] = [];
  if (!(Number.isInteger(p.order) && p.order >= 1 && p.order <= MAX_ORDER)) errors.push(`Order must be a whole number from 1 to ${MAX_ORDER}.`);
  if (!(p.fc >= 1e-3 && p.fc <= 1e9)) errors.push('Corner frequency must be between 1 mHz and 1 GHz.');
  if (topo === 'mfb' && !(p.gain >= 0.1 && p.gain <= 100)) errors.push('MFB section gain must be between 0.1 and 100.');
  if (capMode === 'auto' && !(p.rl >= 1 && p.rl <= 100e6)) errors.push('Resistance level must be between 1 Ω and 100 MΩ.');
  if (capMode === 'fixed' && !(p.c >= 1e-15 && p.c <= 1)) errors.push('Capacitor must be between 1 fF and 1 F.');
  if (!(p.gbw > 0 && p.sr > 0 && p.vpp > 0)) errors.push('GBW, slew rate and output swing must be greater than 0.');

  const inputs = errors.length === 0 ? { kind, response: resp, order, fc: p.fc, topology: topo, mfbGain: p.gain, capMode, rLevel: p.rl, cFixed: p.c, rSeries, cSeries } as const : null;
  const key = inputs ? JSON.stringify(inputs) : '';
  const design = useMemo((): FilterDesign | string | null => {
    if (!inputs) return null;
    try {
      return designFilter(inputs);
    } catch (e) {
      return e instanceof Error ? e.message : 'Unable to design this filter.';
    }
    // inputs is fully described by key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const d = typeof design === 'object' ? design : null;
  if (typeof design === 'string') errors.push(design);

  const notes: string[] = [];
  if (d) {
    const ripple = RIPPLE_DB[resp];
    const slow = d.sections.filter((s) => s.gbw !== null && s.gbw > p.gbw);
    if (slow.length) notes.push(`Section${slow.length > 1 ? 's' : ''} ${slow.map((s) => s.index + 1).join(', ')} need${slow.length > 1 ? '' : 's'} more than the entered GBW of ${si(p.gbw, 'Hz', 3)} (TI rule, below).`);
    if (kind === 'lowpass' && requiredSlewRate(p.vpp, p.fc) > p.sr * 1e6) notes.push(`A ${fmt(p.vpp, 3)} Vpp output at fc needs ${fmt(requiredSlewRate(p.vpp, p.fc) / 1e6, 3)} V/µs; the entered slew rate is ${fmt(p.sr, 3)} V/µs.`);
    if (kind === 'highpass') notes.push("TI's bandwidth rules are written for low-pass sections. A high-pass passband ends where the op amp's own closed-loop gain falls, about GBW / noise gain; choose GBW well above the highest signal frequency.");
    if (Math.abs(d.gainReal / d.gainIdeal - 1) > 0.01) notes.push(`The passband gain with standard values is ${fmt(d.gainReal, 4)} V/V against ${fmt(d.gainIdeal, 4)} V/V ideal: the gain-setting ${kind === 'highpass' ? 'capacitors (C1/C2)' : 'resistors (R2/R1)'} are rounded independently.`);
    if (ripple > 0 && order > 1 && order % 2 === 0) notes.push(`Even-order Chebyshev: the passband peaks are ${fmt(ripple, 2)} dB above the DC gain, so the output can exceed the input by that much.`);
  }

  const plot = useMemo(() => {
    if (!d) return null;
    const lo = Math.log10(p.fc / 30);
    const hi = Math.log10(p.fc * 30);
    const fs = Array.from({ length: 301 }, (_, i) => 10 ** (lo + ((hi - lo) * i) / 300));
    return { fs, ideal: fs.map((f) => cascadeAt(d.ideal, f)), real: fs.map((f) => cascadeAt(d.real, f)) };
  }, [d, p.fc]);

  const properties = (
    <>
      <Section title="Filter">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <span className="text-muted">Type</span>
          <Segmented label="Filter type" value={kind} onChange={(v) => set({ kind: v })} options={[{ value: 'lowpass', label: 'Low-pass' }, { value: 'highpass', label: 'High-pass' }]} />
        </div>
        <SelectField label="Response" value={resp} onChange={(v) => set({ resp: v })} options={RESPONSES.map((value) => ({ value, label: RESPONSE_LABEL[value] }))} width={150} />
        <SelectField label="Order" value={String(order)} onChange={(v) => set({ order: Number(v) })} options={Array.from({ length: MAX_ORDER }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} width={150} />
        <SiField label="Corner frequency" symbol="fc" value={p.fc} onChange={(v) => set({ fc: v })} unit="Hz" prefixes={['m', '', 'k', 'M']} hint="Gain 3.01 dB below the passband gain, for every response type (TI normalisation)." />
        <SelectField label="Topology" value={topo} onChange={(v) => set({ topo: v })} options={[{ value: 'sallen-key', label: 'Sallen-Key, unity gain' }, { value: 'mfb', label: 'Multiple feedback' }]} width={150} />
        {topo === 'mfb' && <NumField label="Gain per MFB section" symbol="|A|" value={p.gain} onChange={(v) => set({ gain: v })} unit="V/V" hint="Passband gain magnitude of each second-order MFB section (inverting). First-order sections are unity-gain buffers." />}
      </Section>
      <Section title="Components">
        <SelectField label="Capacitors" value={capMode} onChange={(v) => set({ cap: v })} options={[{ value: 'auto', label: 'From resistance level' }, { value: 'fixed', label: 'Fixed C1' }]} width={150} />
        {capMode === 'auto' ? (
          <SiField label="Resistance level" symbol="R0" value={p.rl} onChange={(v) => set({ rl: v })} unit="Ω" prefixes={['', 'k', 'M']} hint="Capacitors are chosen so that the resistors setting each section's natural frequency come out near R0." />
        ) : (
          <SiField label="Capacitor C1" symbol="C1" value={p.c} onChange={(v) => set({ c: v })} unit="F" prefixes={['p', 'n', 'µ']} hint="Used as C1 in every section (C1 = C3 = C in the high-pass circuits)." />
        )}
        <SelectField label="Resistor series" value={rSeries} onChange={(v) => set({ rser: v })} options={['E12', 'E24', 'E96'].map((value) => ({ value, label: value }))} />
        <SelectField label="Capacitor series" value={cSeries} onChange={(v) => set({ cser: v })} options={['E6', 'E12', 'E24'].map((value) => ({ value, label: value }))} />
        <p className="text-faint">C2 is the next standard value at or above the minimum ratio; resistors are then calculated and rounded to the nearest series value.</p>
      </Section>
      <Section title="Op amp">
        <SiField label="Gain-bandwidth product" symbol="GBW" value={p.gbw} onChange={(v) => set({ gbw: v })} unit="Hz" prefixes={['k', 'M', 'G']} />
        <NumField label="Slew rate" symbol="SR" value={p.sr} onChange={(v) => set({ sr: v })} unit="V/µs" />
        <NumField label="Output swing" value={p.vpp} onChange={(v) => set({ vpp: v })} unit="Vpp" />
        <p className="text-faint">From the op amp datasheet. The response plots assume an ideal op amp.</p>
      </Section>
    </>
  );

  const status = d ? `${kind === 'lowpass' ? 'Low-pass' : 'High-pass'} ${RESPONSE_LABEL[resp]}, order ${order}: fc ${si(d.fcReal, 'Hz', 4)} with standard values (target ${si(p.fc, 'Hz', 4)})` : 'Check the inputs';
  const worstGbw = d ? Math.max(0, ...d.sections.map((s) => s.gbw ?? 0)) : 0;

  return (
    <ToolPage
      title="Active Filter Calculator"
      description="Sallen-Key and multiple-feedback low-pass and high-pass filters up to 8th order with Butterworth, Bessel and Chebyshev responses: section coefficients, standard component values, the resulting response and op amp requirements, from the TI active filter design equations."
      onReset={reset}
      properties={properties}
      status={status}
      method={<Method />}
    >
      <Notes kind="error" items={errors} />
      <Notes items={notes} />
      {d && plot && (
        <>
          <div className="grid gap-3 xl:grid-cols-2">
            <Panel title="Filter result">
              <div className="flex flex-wrap gap-8 px-3 py-3">
                <Big label="Corner with standard values" value={si(d.fcReal, 'Hz', 4).split(' ')[0]} unit={si(d.fcReal, 'Hz', 4).split(' ').slice(1).join(' ')} />
                <Big label="Passband gain" value={fmt(d.gainReal, 4)} unit={`V/V (${fmt(20 * Math.log10(d.gainReal), 3)} dB)`} />
                <Big label="Sections" value={String(d.sections.length)} unit={`op amp${d.sections.length > 1 ? 's' : ''}`} />
              </div>
              <table className="tbl">
                <tbody>
                  <Result label="Corner error" value={pct(d.fcReal / p.fc - 1)} sub="−3.01 dB point relative to the passband gain" strong />
                  {RIPPLE_DB[resp] > 0 && order > 1 && <Result label="Ripple band edge" value={si(kind === 'lowpass' ? p.fc / chebyshevCornerRatio(order, RIPPLE_DB[resp]) : p.fc * chebyshevCornerRatio(order, RIPPLE_DB[resp]), 'Hz', 4)} sub={`passband ripple ${fmt(RIPPLE_DB[resp], 2)} dB ends here (ideal)`} />}
                  <Result label="Ideal passband gain" value={`${fmt(d.gainIdeal, 5)} V/V`} sub={d.sections.some((s) => s.real.gain < 0) ? `${d.sections.filter((s) => s.real.gain < 0).length} inverting section(s)` : 'non-inverting'} />
                  {kind === 'lowpass' && <Result label="Op amp GBW needed (worst section)" value={si(worstGbw, 'Hz', 3)} sub={`TI rule; entered ${si(p.gbw, 'Hz', 3)}`} strong />}
                  {kind === 'lowpass' && <Result label="Slew rate needed" value={`${fmt(requiredSlewRate(p.vpp, p.fc) / 1e6, 3)} V/µs`} sub={`π · ${fmt(p.vpp, 3)} Vpp · fc`} />}
                </tbody>
              </table>
            </Panel>
            <Panel title="Gain">
              <ResponsePlot fs={plot.fs} ideal={plot.ideal.map((x) => 20 * Math.log10(x.mag))} real={plot.real.map((x) => 20 * Math.log10(x.mag))} fc={p.fc} unit="dB" floorAt={20 * Math.log10(d.gainIdeal) - 100} refLine={20 * Math.log10(d.gainIdeal) - DB3} />
            </Panel>
          </div>
          <div className="grid gap-3 xl:grid-cols-2">
            <Panel title="Phase">
              <ResponsePlot fs={plot.fs} ideal={plot.ideal.map((x) => (x.phase * 180) / Math.PI)} real={plot.real.map((x) => (x.phase * 180) / Math.PI)} fc={p.fc} unit="°" />
            </Panel>
            <Panel title="Group delay">
              <ResponsePlot fs={plot.fs} ideal={plot.ideal.map((x) => x.delay)} real={plot.real.map((x) => x.delay)} fc={p.fc} unit="s" />
            </Panel>
          </div>
          <p className="text-faint">Dashed: ideal design. Solid: with the standard values listed below. Ideal op amps. Vertical line: target fc; horizontal line on the gain plot: −3.01 dB.</p>
          <Panel title="Sections (lowest Q first)">
            <table className="tbl">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Circuit</th>
                  <th className="v">a</th>
                  <th className="v">b</th>
                  <th className="v">Q</th>
                  <th className="v">{kind === 'lowpass' ? 'f0' : 'f0'} target</th>
                  <th className="v">f0 actual</th>
                  <th className="v">Q actual</th>
                  <th className="v">Peak</th>
                  {kind === 'lowpass' && <th className="v">GBW needed</th>}
                </tr>
              </thead>
              <tbody>
                {d.sections.map((s) => (
                  <tr key={s.index}>
                    <td>{s.index + 1}</td>
                    <td>{CIRCUIT_LABEL[s.circuit]}</td>
                    <td className="v">{fmt(s.coef.a, 5)}</td>
                    <td className="v">{fmt(s.coef.b, 5)}</td>
                    <td className="v">{s.q ? fmt(s.q, 4) : '—'}</td>
                    <td className="v">{si(s.f0, 'Hz', 4)}</td>
                    <td className="v">{si(s.f0Real, 'Hz', 4)} ({pct(s.f0Real / s.f0 - 1)})</td>
                    <td className="v">{s.q ? `${fmt(s.qReal, 4)} (${pct(s.qReal / s.q - 1)})` : '—'}</td>
                    <td className="v">{s.q > Math.SQRT1_2 ? `${fmt(20 * Math.log10(sectionPeak(s.q) * s.gainMag), 3)} dB` : `${fmt(20 * Math.log10(s.gainMag), 3)} dB`}</td>
                    {kind === 'lowpass' && <td className={`v ${s.gbw !== null && s.gbw > p.gbw ? 'text-[var(--err-line)]' : ''}`}>{s.gbw !== null ? si(s.gbw, 'Hz', 3) : '—'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-3 py-2 text-faint">
              a, b: section coefficients normalised to fc. f0 is the natural frequency of a second-order section ({kind === 'lowpass' ? 'fc/√b' : 'fc·√b'}) or the corner of a first-order section ({kind === 'lowpass' ? 'fc/a' : 'fc·a'}). Peak: highest gain of the section
              on its own, which sets the signal level inside the filter.
            </p>
          </Panel>
          <Panel title="Components">
            <div className="grid gap-x-3 sm:grid-cols-2 2xl:grid-cols-4">
              {d.sections.map((s) => (
                <StageCard key={s.index} s={s} />
              ))}
            </div>
            <p className="px-3 py-2 text-faint">
              Signal flows from section 1 to the last. Values are the standard values used for the solid curves; the calculated resistor before rounding is shown below each part. C2/C1 must be at least the minimum ratio for
              real resistor values.
            </p>
          </Panel>
        </>
      )}
    </ToolPage>
  );
}

/* ------------------------------------------------------------------ plots */

function ResponsePlot({ fs, ideal, real, fc, unit, floorAt, refLine }: { fs: number[]; ideal: number[]; real: number[]; fc: number; unit: 'dB' | '°' | 's'; floorAt?: number; refLine?: number }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const W = 600, H = 240, left = 62, right = 14, top = 16, bottom = 34;
  const lo = Math.log10(fs[0]);
  const hi = Math.log10(fs[fs.length - 1]);
  const all = [...ideal, ...real].filter((v) => Number.isFinite(v) && (floorAt === undefined || v >= floorAt));
  let ymin = Math.min(...all);
  let ymax = Math.max(...all);
  const step = unit === 'dB' ? 20 : unit === '°' ? 90 : 0;
  if (step) {
    ymin = Math.floor(ymin / step) * step;
    ymax = Math.ceil(ymax / step) * step;
    if (unit === 'dB') ymax = Math.max(ymax, ymin + step);
  } else {
    ymin = 0;
    ymax = ymax > 0 ? ymax * 1.1 : 1;
  }
  if (ymax === ymin) ymax = ymin + 1;
  const X = (f: number) => left + ((Math.log10(f) - lo) / (hi - lo)) * (W - left - right);
  const Y = (v: number) => top + ((ymax - Math.max(ymin, Math.min(ymax, v))) / (ymax - ymin)) * (H - top - bottom);
  const path = (v: number[]) => v.map((y, i) => `${i ? 'L' : 'M'}${X(fs[i]).toFixed(1)},${Y(y).toFixed(1)}`).join(' ');
  const fmtY = (v: number) => (unit === 's' ? si(v, 's', 3) : `${fmt(v, 4)}${unit === 'dB' ? ' dB' : '°'}`);
  const yt = step ? Array.from({ length: Math.round((ymax - ymin) / step) + 1 }, (_, i) => ymin + i * step) : Array.from({ length: 5 }, (_, i) => (ymax * i) / 4);
  const xt: number[] = [];
  for (let e = Math.ceil(lo); e <= hi; e++) xt.push(10 ** e);
  const hi_ = hover === null ? null : Math.max(0, Math.min(fs.length - 1, Math.round(((Math.log10(hover) - lo) / (hi - lo)) * (fs.length - 1))));
  const labelTicks = yt.length > 9 ? yt.filter((_, i) => i % 2 === 0) : yt;
  return (
    <div className="min-w-0 px-2 pt-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`${unit === 'dB' ? 'Gain' : unit === '°' ? 'Phase' : 'Group delay'} versus frequency, ideal and with standard values`}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - r.left) / r.width) * W;
          setHover(10 ** (lo + Math.max(0, Math.min(1, (x - left) / (W - left - right))) * (hi - lo)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <clipPath id={id}>
            <rect x={left} y={top} width={W - left - right} height={H - top - bottom} />
          </clipPath>
        </defs>
        {xt.map((f) => (
          <g key={f}>
            <line x1={X(f)} x2={X(f)} y1={top} y2={H - bottom} stroke="var(--line)" />
            <text x={X(f)} y={H - bottom + 15} textAnchor="middle" fontSize={11} fill="var(--muted)">{si(f, 'Hz', 2)}</text>
          </g>
        ))}
        {yt.map((v) => (
          <line key={v} x1={left} x2={W - right} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
        ))}
        {labelTicks.map((v) => (
          <text key={v} x={left - 5} y={Y(v) + 4} textAnchor="end" fontSize={11} fill="var(--muted)">{unit === 's' ? si(v, 's', 2) : fmt(v, 4)}</text>
        ))}
        <g clipPath={`url(#${id})`}>
          <line x1={X(fc)} x2={X(fc)} y1={top} y2={H - bottom} stroke="var(--muted)" strokeDasharray="5 4" />
          {refLine !== undefined && <line x1={left} x2={W - right} y1={Y(refLine)} y2={Y(refLine)} stroke="var(--muted)" strokeDasharray="5 4" />}
          <path d={path(ideal)} fill="none" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="6 4" />
          <path d={path(real)} fill="none" stroke={unit === 'dB' ? 'var(--accent)' : 'var(--copper)'} strokeWidth={2} />
          {hi_ !== null && <line x1={X(fs[hi_])} x2={X(fs[hi_])} y1={top} y2={H - bottom} stroke="var(--ink)" strokeDasharray="2 3" />}
        </g>
        <rect x={left} y={top} width={W - left - right} height={H - top - bottom} fill="none" stroke="var(--line)" />
        <text x={(left + W - right) / 2} y={H - 3} textAnchor="middle" fontSize={11} fill="var(--muted)">Frequency</text>
      </svg>
      <p className="px-2 pb-2 text-muted">{hi_ !== null ? `${si(fs[hi_], 'Hz', 4)} · ideal ${fmtY(ideal[hi_])} · standard values ${fmtY(real[hi_])}` : 'Point at the plot to read values.'}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ schematics */

// Each pair gives the two nodes of one part. The op amp pins use the same node names.
type Net = 'Input' | 'Junction' | 'Sense' | 'Return' | 'Output';
type StageWiring = { parts: Record<string, [Net, Net]>; plus: Net; minus: Net };
const WIRING: Record<SectionCircuit, StageWiring> = {
  lp1: { parts: { R1: ['Input', 'Sense'], C1: ['Sense', 'Return'] }, plus: 'Sense', minus: 'Output' },
  hp1: { parts: { C1: ['Input', 'Sense'], R1: ['Sense', 'Return'] }, plus: 'Sense', minus: 'Output' },
  'lp-sk': {
    parts: { R1: ['Input', 'Junction'], R2: ['Junction', 'Sense'], C1: ['Sense', 'Return'], C2: ['Junction', 'Output'] },
    plus: 'Sense', minus: 'Output',
  },
  'hp-sk': {
    parts: { C1: ['Input', 'Junction'], C2: ['Junction', 'Sense'], R1: ['Sense', 'Return'], R2: ['Junction', 'Output'] },
    plus: 'Sense', minus: 'Output',
  },
  'lp-mfb': {
    parts: { R1: ['Input', 'Junction'], R2: ['Junction', 'Output'], R3: ['Junction', 'Sense'], C1: ['Sense', 'Output'], C2: ['Junction', 'Return'] },
    plus: 'Return', minus: 'Sense',
  },
  'hp-mfb': {
    parts: { C1: ['Input', 'Junction'], C2: ['Junction', 'Output'], C3: ['Junction', 'Sense'], R1: ['Sense', 'Output'], R2: ['Junction', 'Return'] },
    plus: 'Return', minus: 'Sense',
  },
};

function StageConnections({ circuit }: { circuit: SectionCircuit }) {
  const { parts, plus, minus } = WIRING[circuit];
  const rows: [string, Net[]][] = [...Object.entries(parts), ['Amp +', [plus]], ['Amp −', [minus]], ['Amp out', ['Output']]];
  const nets: Net[] = ['Input', 'Junction', 'Sense', 'Return', 'Output'];
  const used = nets.filter(net => rows.some(([, ends]) => ends.includes(net)));
  const x = (column: number) => 87 + 58 * column;
  const y = (row: number) => 34 + 19 * row;
  const height = y(rows.length - 1) + 10;
  return (
    <svg viewBox={`0 0 ${x(used.length - 1) + 30} ${height}`} className="mx-3 my-2 block h-auto w-[calc(100%-1.5rem)] max-w-[390px]" role="img" aria-label={`${CIRCUIT_LABEL[circuit]} wiring matrix. Connections are listed in the following table.`}>
      {used.map((net, i) => <g key={net}>
        <text x={x(i)} y={15} textAnchor="middle" fill="currentColor" fontSize={10}>{net}</text>
        <line x1={x(i)} x2={x(i)} y1={22} y2={height - 4} stroke="var(--line)" />
      </g>)}
      {rows.map(([part, ends], i) => <g key={part}>
        <text x={7} y={y(i) + 3} fontSize={11} fill="currentColor">{part}</text>
        <line x1={53} x2={x(Math.max(...ends.map(net => used.indexOf(net))))} y1={y(i)} y2={y(i)} stroke="var(--line)" />
        {ends.map(net => <circle key={net} cx={x(used.indexOf(net))} cy={y(i)} r={3.5} fill="var(--accent)" />)}
      </g>)}
    </svg>
  );
}

function StageCard({ s }: { s: SectionDesign }) {
  const wiring = WIRING[s.circuit];
  return (
    <div className="min-w-0 border-b border-line py-2">
      <div className="px-3 font-semibold">
        Section {s.index + 1}: {CIRCUIT_LABEL[s.circuit]}
        {s.real.gain < 0 ? `, gain −${fmt(Math.abs(s.real.gain), 4)}` : ''}
      </div>
      <StageConnections circuit={s.circuit} />
      <table className="tbl">
        <caption className="px-3 py-1 text-left text-muted">Stage connections · Return is signal ground</caption>
        <thead><tr><th>Part</th><th>Between nodes</th><th className="v">Selected</th></tr></thead>
        <tbody>
          {Object.entries(wiring.parts).map(([name, [from, to]]) => {
            const unit = name.startsWith('R') ? 'Ω' : 'F';
            return (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{from} ↔ {to}</td>
                <td className="v">{si(s.std[name], unit, 3)}
                  {unit === 'Ω' && <small className="block text-faint">calc. {si(s.exact[name], unit, 4)}</small>}
                </td>
              </tr>
            );
          })}
          <tr><th scope="row">Op amp</th><td colSpan={2}>+ at {wiring.plus} · − at {wiring.minus} · out at Output</td></tr>
          {s.minRatio > 0 && (
            <tr>
              <td>C2/C1</td>
              <td className="v">{fmt(s.capRatio, 4)}</td>
              <td className="v text-faint">min. {fmt(s.minRatio, 4)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ method */

export function Method() {
  return (
    <>
      <h2>How the response is built</h2>
      <p>The corner input sets the half-power frequency relative to the passband reference. Butterworth poles give a flat magnitude response, Bessel poles give a flat low-frequency group delay, and Chebyshev poles trade passband ripple for a steeper transition. For Chebyshev designs the calculator also reports the ripple band edge.</p>
      <p>Each pole pair becomes one section with a normalized denominator 1 + a·s + b·s² and Q = √b / a. An unpaired real pole becomes a buffered RC section. The calculator places that section first, then orders the pairs by increasing Q. High-pass synthesis uses the reciprocal frequency substitution.</p>
      <h2>From poles to parts</h2>
      <p>In the wiring matrix, dots in the same column share a node. Each stage lists the two nodes of every passive component and the connections of its op amp. Node names are local to the stage. Connect its Output to the next stage’s Input. In a multiple-feedback stage the signal changes polarity.</p>
      <p>With a fixed C1, synthesis starts from your capacitance. In automatic mode the resistance-level input sets the scale. Low-pass capacitor pairs must give a real-valued resistor solution. In the multiple-feedback high-pass design the capacitor ratio also sets the gain. The calculator solves for resistance using the chosen capacitors, then rounds the resistors to your series.</p>
      <h2>Reading the plots</h2>
      <p>The dashed curve uses the target poles. The solid curve uses the selected parts, with each stage evaluated as an ideal op amp circuit. The reported corner is measured on the resulting cascade. Component tolerance, parasitic capacitance and op amp roll-off can move the measured response on a board.</p>
      <h2>Checking the amplifier</h2>
      <p>The low-pass bandwidth estimate applies the 40 dB open-loop gain margin described by Kugelstadt. It is calculated for each section, and the result panel shows the highest requirement. Slew rate is a separate large-signal check. A sine wave of peak-to-peak amplitude Vpp at frequency f has a maximum slope of π·f·Vpp.</p>
      <h2>References</h2>
      <ol>
        <li>
          <a href="https://e2echina.ti.com/cfs-file/__key/telligent-evolution-components-attachments/00-52-01-00-00-04-59-46/OP-amp-for-everyone.pdf#page=287" target="_blank" rel="noopener noreferrer">
            TI SLOA088, Active Filter Design Techniques (T. Kugelstadt), excerpted from Op Amps for Everyone, SLOD006
          </a>
        </li>
        <li>IEC 60063, Preferred number series for resistors and capacitors (E6, E12, E24, E96).</li>
      </ol>
    </>
  );
}
