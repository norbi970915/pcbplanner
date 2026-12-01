import { ToolPage } from '../components/ToolPage';
import { Big, Check, Notes, NumField, Panel, Result, Section, SelectField } from '../components/ui';
import { GAUGES, METALS, minimumGauge, preeceFusing, voltageDrop, type Metal } from '../lib/wire';
import { fmt, si } from '../lib/units';
import { useUrlState } from '../state/useUrlState';

const DEFAULTS = { n: 18, metal: 'copper', len: 2, rt: true, i: 3, v: 12, t: 20, maxPct: 3 };

export default function WireGauge() {
  const [p, set, reset] = useUrlState(DEFAULTS);
  const knownMetal = Object.hasOwn(METALS, p.metal);
  const metal = (knownMetal ? p.metal : 'copper') as Metal;
  const errors: string[] = [];
  if (!knownMetal) errors.push('Choose a supported conductor: copper or aluminium.');
  if (!(p.len > 0)) errors.push('Length must be greater than 0.');
  if (!(p.i >= 0)) errors.push('Current cannot be negative.');
  if (!(p.v > 0)) errors.push('Supply voltage must be greater than 0.');
  if (!GAUGES.some(g => g.n === p.n)) errors.push('Choose a supported AWG gauge.');
  if (!(p.maxPct > 0)) errors.push('Allowed drop must be greater than 0.');
  const base = { metal, lengthM: p.len, roundTrip: p.rt, currentA: p.i, supplyV: p.v, tempC: p.t };
  let r: ReturnType<typeof voltageDrop> | null = null;
  let minG: ReturnType<typeof minimumGauge> = null;
  if (!errors.length) {
    try {
      const calculated = voltageDrop({ ...base, n: p.n });
      if (![calculated.R, calculated.V, calculated.loadV, calculated.power, calculated.dropPct].every(Number.isFinite)) throw new RangeError('The resistance or voltage-drop result is outside the supported numerical range.');
      r = calculated;
      minG = minimumGauge(base, p.maxPct);
    } catch (error) { r = null; errors.push(error instanceof Error ? error.message : 'Unable to calculate wire resistance.'); }
  }
  const notes: string[] = [];
  if (r && r.dropPct > p.maxPct) notes.push(`The drop is ${fmt(r.dropPct, 3)} %, above your ${fmt(p.maxPct, 3)} % limit. ${minG ? `Use AWG ${minG.label} or thicker.` : 'No AWG size meets it.'}`);

  const properties = (
    <>
      <Section title="Wire">
        <SelectField label="Gauge (AWG)" value={String(p.n)} onChange={(v) => set({ n: Number(v) })} options={GAUGES.map((g) => ({ value: String(g.n), label: g.label }))} width={110} />
        <SelectField label="Conductor" value={p.metal} onChange={(v) => set({ metal: v })} options={[...(!knownMetal ? [{ value: p.metal, label: 'Choose a conductor' }] : []), ...(Object.keys(METALS) as Metal[]).map((m) => ({ value: m, label: METALS[m].label }))]} />
        <NumField label="Conductor temperature" value={p.t} onChange={(v) => set({ t: v })} unit="°C" allowNegative />
      </Section>
      <Section title="Circuit">
        <NumField label="Cable length (one way)" value={p.len} onChange={(v) => set({ len: v })} unit="m" />
        <Check label="Count the return conductor (×2)" checked={p.rt} onChange={(v) => set({ rt: v })} />
        <NumField label="Current" value={p.i} onChange={(v) => set({ i: v })} unit="A" allowZero />
        <NumField label="Supply voltage" value={p.v} onChange={(v) => set({ v })} unit="V" />
        <NumField label="Allowed drop" value={p.maxPct} onChange={(v) => set({ maxPct: v })} unit="%" />
      </Section>
    </>
  );

  return (
    <ToolPage
      title="Wire Gauge & Voltage Drop"
      description="AWG wire diameter, cross-section and resistance, the voltage drop and loss over a cable run, the smallest gauge that meets a drop limit, and the Preece fusing current."
      onReset={reset}
      properties={properties}
      status={r ? `AWG ${GAUGES.find((g) => g.n === p.n)?.label}: ${fmt(r.dropPct, 3)} % drop, ${si(r.V, 'V', 3)} · minimum gauge ${minG?.label ?? '—'}` : 'Check the inputs'}
      method={<Method />}
    >
      <Notes kind="error" items={errors} />
      <Notes items={notes} />
      {r && (
        <div className="grid gap-3 xl:grid-cols-2">
          <Panel title="Results">
            <div className="flex flex-wrap gap-8 px-2.5 py-2">
              <Big label="Voltage drop" value={fmt(r.dropPct, 3)} unit="%" />
              <Big label="Smallest gauge for the limit" value={minG ? `AWG ${minG.label}` : '—'} unit="" />
            </div>
            <table className="tbl">
              <tbody>
                <Result label="Voltage drop" value={si(r.V, 'V')} strong />
                <Result label="Voltage at the load" value={si(r.loadV, 'V')} />
                <Result label="Cable resistance" value={si(r.R, 'Ω')} sub={p.rt ? 'both conductors' : 'one conductor'} />
                <Result label="Power lost in the cable" value={si(r.power, 'W')} />
              </tbody>
            </table>
          </Panel>
          <Panel title="Wire Properties">
            <table className="tbl">
              <tbody>
                <Result label="Diameter" value={fmt(r.diameterMm, 4)} unit="mm" sub={`${fmt(r.diameterMm / 25.4, 4)} in`} />
                <Result label="Cross-section" value={fmt(r.areaMm2, 4)} unit="mm²" sub={`${fmt(r.areaMm2 / (Math.PI / 4) / 0.0254 ** 2, 5)} circular mils`} />
                <Result label="Resistance" value={fmt(r.rPerKm, 4)} unit="Ω/km" sub={`at ${fmt(p.t, 3)} °C · ${fmt(r.rPerKm * 0.3048, 4)} Ω/1000 ft`} />
                <Result label="Fusing current (Preece)" value={fmt(preeceFusing(r.diameterMm, metal), 4)} unit="A" sub="bare wire in free air, long duration" />
              </tbody>
            </table>
          </Panel>
        </div>
      )}
    </ToolPage>
  );
}

export function Method() {
  return (
    <>
      <h2>Formulas</h2>
      <div className="eq">
        <span className="no">(1)</span>
        <i>d</i> = 0.005 in · 92<sup>(36 − n)/39</sup>
      </div>
      <p>
        Starting at 0.005 inch for gauge 36, each step towards a thicker wire multiplies diameter by the 39th root of 92. For 1/0 through 4/0, use indices 0 through −3. The calculator uses the unrounded diameter to find the cross-section, then scales resistance by the selected material, temperature and conductor length. Selecting a wired return doubles the electrical length.
      </p>
      <p>The linear resistance correction is an approximation around 20 °C. Inputs that predict nonpositive resistivity are rejected; this is not a cryogenic material model. For copper at low temperatures, use <a href="https://www.nist.gov/publications/properties-copper-and-copper-alloys-cryogenic-temperatures" target="_blank" rel="noreferrer">NIST's temperature-specific material data</a>.</p>
      <div className="eq">
        <span className="no">(2)</span>
        <i>I</i>
        <sub>fuse</sub> = <i>K</i> · <i>d</i>
        <sup>1.5</sup>
      </div>
      <p>
        The separate Preece estimate uses bare-wire diameter in inches. K is 10,244 for copper and 7,585 for aluminium. It estimates steady fusing current in free air. The voltage-drop calculation and gauge selection use resistance. Check the insulation, installation and allowable current separately.
      </p>
      <h2>References</h2>
      <ol>
        <li><a href="https://nvlpubs.nist.gov/nistpubs/Legacy/hb/nbshandbook100.pdf#page=12">National Bureau of Standards, Copper Wire Tables, Handbook 100</a>, gauge progression and copper resistance.</li>
        <li>IEC 60028, International standard of resistance for copper.</li>
        <li><a href="https://hallaweb.jlab.org/tech/Detectors/public_html/hall_a/miscellaneous_info/Fusing_Currents_Melting_Temperature_Copper_Aluminum_Magnet_Wire_R2.011609.pdf">HM Wire International, Fusing Currents – Melting Temperature</a>, inch-based coefficients for the Preece estimate.</li>
      </ol>
    </>
  );
}
