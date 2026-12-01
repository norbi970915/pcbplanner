import { ToolPage } from '../components/ToolPage';
import { Big, LenField, Notes, NumField, Panel, Section } from '../components/ui';
import { onderdonk } from '../lib/copper';
import { fmt, MM_PER_OZ, si } from '../lib/units';
import { useUrlState } from '../state/useUrlState';

const DEFAULTS = { w: 0.25, t: MM_PER_OZ, sec: 1, amb: 25 };
const DURATIONS = [0.001, 0.01, 0.1, 1, 5, 10];

export default function Fusing() {
  const [p, set, reset] = useUrlState(DEFAULTS);
  const ok = p.w > 0 && p.t > 0 && p.sec > 0;
  const area = p.w * p.t;
  const i = ok ? onderdonk(area, p.sec, p.amb) : NaN;

  const properties = (
    <Section title="Conductor and Pulse">
      <LenField label="Trace width" symbol="W" value={p.w} onChange={(v) => set({ w: v })} />
      <LenField label="Copper thickness" symbol="T" value={p.t} onChange={(v) => set({ t: v })} units={['oz', 'um', 'mil', 'mm']} />
      <NumField label="Pulse duration" symbol="t" value={p.sec} onChange={(v) => set({ sec: v })} unit="s" />
      <NumField label="Ambient" value={p.amb} onChange={(v) => set({ amb: v })} unit="°C" allowNegative />
    </Section>
  );

  return (
    <ToolPage
      title="Fusing Current"
      description="Estimate the constant pulse current that heats a copper trace to its melting temperature for the width, thickness and duration you enter."
      onReset={reset}
      properties={properties}
      status={ok ? `Fusing current ${fmt(i, 4)} A in ${si(p.sec, 's', 3)}` : 'Check the inputs'}
      method={<Method />}
    >
      <Notes items={[
        'The estimate assumes that heat stays in the copper during the pulse. Longer pulses give heat more time to flow into pads, planes and laminate.',
        'A PCB trace is not a rated protective device. Where overcurrent protection is required, use a rated fuse.',
      ]} />
      <Panel title="Results">
        <div className="px-2.5 py-2">
          <Big label={`Fusing current for ${si(p.sec, 's', 3)}`} value={fmt(i, 4)} unit="A" />
          <p className="mt-1 text-muted">Cross-section {fmt(area, 4)} mm².</p>
        </div>
        <table className="tbl">
          <thead>
            <tr>
              <th>Duration</th>
              <th className="v">Fusing current</th>
            </tr>
          </thead>
          <tbody>
            {ok &&
              DURATIONS.map((d) => (
                <tr key={d}>
                  <td>{si(d, 's', 3)}</td>
                  <td className="v">{fmt(onderdonk(area, d, p.amb), 4)} A</td>
                </tr>
              ))}
          </tbody>
        </table>
      </Panel>
    </ToolPage>
  );
}

export function Method() {
  return (
    <>
      <h2>Copper pulse heating</h2>
      <div className="eq">
        <span className="no">(1)</span>
        <i>I</i> = <i>A</i> · √( log<sub>10</sub>( (<i>T</i>
        <sub>m</sub> − <i>T</i>
        <sub>a</sub>) / (234 + <i>T</i>
        <sub>a</sub>) + 1 ) / (33 <i>t</i>) )
      </div>
      <p>
        Multiply width by finished copper thickness to obtain area, then convert that area to circular mils for A. The calculation uses the starting temperature Ta, a copper melting temperature Tm of 1084.62 °C and the entered time t in seconds. Each row repeats the same calculation at a different duration. At a fixed starting temperature, four times the duration gives half the estimated current.
      </p>
      <h2>References</h2>
      <ol>
        <li>Onderdonk’s adiabatic copper model. For experimental work on board traces, see <a href="https://www.ultracad.com/articles/reprints/codreanu.pdf">New Methods of Testing PCB Traces Capacity and Fusing</a>.</li>
      </ol>
    </>
  );
}
