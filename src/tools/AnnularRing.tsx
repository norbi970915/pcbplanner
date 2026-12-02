import { Link } from 'react-router-dom';
import { ToolPage } from '../components/ToolPage';
import { Big, Panel, Result, Section, TextField } from '../components/ui';
import { annularRing } from '../lib/annularRing';
import { parseNumericInput } from '../lib/numericInput';
import { fmt } from '../lib/units';
import { useUrlState } from '../state/useUrlState';

const defaults = { pad: '', hole: '', offset: '', minimum: '' };
const fields = [
  ['pad', 'Smallest copper pad diameter', 'Use the minimum as-produced diameter on the layer being reviewed.'],
  ['hole', 'Largest hole diameter', 'Use the largest hole diameter for the fabrication stage being checked.'],
  ['offset', 'Maximum center offset', 'Enter the radial displacement between hole and pad centers. Enter 0 for concentric circles.'],
  ['minimum', 'Required ring (optional)', 'Enter the minimum copper ring agreed for this board and layer.'],
] as const;

function Profile({ pad, hole, offset }: { pad: number; hole: number; offset: number }) {
  // Normalize before adding distances so the drawing also fits very large inputs.
  const scale = Math.max(pad, hole, offset);
  const p = pad / scale, h = hole / scale, x = offset / scale;
  const left = Math.min(-p / 2, x - h / 2);
  const span = Math.max(p / 2, x + h / 2) - left;
  const size = (n: number) => (n / span * 100) + '%';
  return <figure className="annular-profile">
    <div className="annular-circles" role="img" aria-label="Round copper pad with the hole displaced to the right by the entered center offset">
      <i className="annular-pad" style={{ left: size(-left - p / 2), width: size(p) }} />
      <i className="annular-hole" style={{ left: size(x - left - h / 2), width: size(h) }} />
    </div>
    <figcaption className="text-muted">Copper pad and hole at maximum offset</figcaption>
  </figure>;
}

export default function AnnularRing() {
  const [p, set, reset] = useUrlState(defaults);
  const pad = parseNumericInput(p.pad), hole = parseNumericInput(p.hole);
  const offset = parseNumericInput(p.offset), minimum = parseNumericInput(p.minimum);
  const result = pad !== null && hole !== null && offset !== null && (!p.minimum.trim() || minimum !== null)
    ? annularRing(pad, hole, offset, minimum) : null;
  const status = result?.target ? (result.target.meets ? 'Meets entered minimum' : 'Below entered minimum')
    : result ? (result.ring < 0 ? 'Hole breaks out of the pad' : result.ring === 0 ? 'Hole touches the pad edge' : 'Copper surrounds the hole')
    : 'Enter valid dimensions in mm';
  const query = result?.target && minimum !== null
    ? new URLSearchParams({ rule: 'min', value: String(result.ring), min: String(minimum), uncertainty: '0', unit: 'mm', check: 'lay-review-hole-edge' }) : null;

  return <ToolPage title="Annular Ring Calculator" description="Check how much copper remains on the narrow side of a round drilled pad and size the pad for your own minimum ring."
    properties={<Section title="Fabrication dimensions (mm)">
      {fields.map(([key, label, hint]) => {
        const n = parseNumericInput(p[key]);
        const invalid = !!p[key].trim() && (n === null || (key === 'pad' || key === 'hole' ? n <= 0 : n < 0));
        return <TextField key={key} label={label} hint={hint} value={p[key]} invalid={invalid} onChange={v => set({ [key]: v })} />;
      })}
    </Section>} status={status} onReset={reset} method={<Method />}>
    <Panel title="Ring at maximum offset">
      <div className="grid gap-3 p-3">
        <p role="status">{status}</p>
        {result && pad !== null && hole !== null && offset !== null && <>
          <div className="flex flex-wrap items-center gap-6">
            <Big label={result.ring < 0 ? 'Breakout beyond pad edge' : 'Narrowest copper ring'} value={fmt(Math.abs(result.ring), 6)} unit="mm" />
            <Profile pad={pad} hole={hole} offset={offset} />
          </div>
          <table className="tbl"><tbody>
            <Result label="Centered radial clearance" value={fmt(result.concentric, 6)} unit="mm" />
            {result.target && <>
              <Result label="Margin to required ring" value={fmt(result.target.margin, 6)} unit="mm" />
              <Result label="Minimum as-produced pad diameter" value={fmt(result.target.minimumPad, 6)} unit="mm" />
            </>}
          </tbody></table>
          {query && <div><Link className="btn" to={'/requirements?' + query}>Use result in Requirements</Link></div>}
        </>}
        <div><button type="button" className="btn" onClick={() => set({ pad: '0.60', hole: '0.30', offset: '0.05', minimum: '0.08' })}>Load example dimensions</button></div>
      </div>
    </Panel>
  </ToolPage>;
}

export function Method() {
  return <>
    <h2>Circular pad and hole geometry</h2>
    <p>For pad diameter D, hole diameter H and center offset e, the signed edge clearance is (D − H) / 2 − e. A positive value is the narrowest copper ring. Zero means the edges touch. A negative value measures how far the hole extends beyond the pad.</p>
    <p>For a required ring r, the smallest acceptable as-produced pad diameter is H + 2(e + r). Use the same layer and fabrication stage for every input. Ask the shop which hole diameter it uses for its ring check. A production drill can be larger than the finished plated opening.</p>
    <p>Offset is a radial distance. If the shop specifies independent maximum X and Y errors that can occur together, use their diagonal distance. If it already supplies a radial allowance, use it directly. The example uses illustrative dimensions.</p>
  </>;
}
