import { useMemo } from 'react';
import { Sources } from '../components/Sources';
import { ToolPage } from '../components/ToolPage';
import { LenField, Panel, Section, Segmented } from '../components/ui';
import { AWG, copperOhmPerMetre, SOURCES as AWG_SOURCES } from '../data/awg';
import { FRACTIONAL_DRILLS, METRIC_DRILLS, nearestDrill } from '../data/drills';
import { fmt } from '../lib/units';
import { useUrlState } from '../state/useUrlState';

type Chart = 'drills' | 'awg';
const DEFAULTS = { chart: 'drills', find: 0.8, filter: 'all' };

export default function ReferenceCharts() {
  const [p, set, reset] = useUrlState(DEFAULTS);
  const chart: Chart = p.chart === 'awg' ? 'awg' : 'drills';
  const nearestInch = nearestDrill(p.find, FRACTIONAL_DRILLS);
  const nearestMetric = nearestDrill(p.find, METRIC_DRILLS);
  const filter = p.filter === 'fraction' || p.filter === 'metric' ? p.filter : 'all';
  const drills = useMemo(() => {
    const all = [...FRACTIONAL_DRILLS, ...METRIC_DRILLS];
    const list = filter === 'all' ? all : all.filter((d) => d.kind === filter);
    return [...list].sort((a, b) => a.mm - b.mm);
  }, [filter]);

  const properties = (
    <>
      <Section title="Chart">
        <Segmented
          label="Chart"
          value={chart}
          onChange={(v) => set({ chart: v })}
          options={[
            { value: 'drills', label: 'Drills' },
            { value: 'awg', label: 'AWG' },
          ]}
        />
      </Section>
      {chart === 'drills' && (
        <Section title="Find a Drill">
          <LenField label="Wanted diameter" value={p.find} onChange={(v) => set({ find: v })} units={['mm', 'in', 'mil']} />
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1 pt-1">
            <span className="text-muted">Nearest fractional drill</span>
            <span className="tnum">{nearestInch ? `${nearestInch.name} (${fmt(nearestInch.mm, 4)} mm)` : '—'}</span>
            <span className="text-muted">Nearest metric drill</span>
            <span className="tnum">{nearestMetric ? `${nearestMetric.name}` : '—'}</span>
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {[
              ['all', 'All'],
              ['fraction', 'Fraction'],
              ['metric', 'Metric'],
            ].map(([k, lbl]) => (
              <button key={k} className={`btn px-1.5 ${filter === k ? 'btn-primary' : ''}`} onClick={() => set({ filter: k })}>
                {lbl}
              </button>
            ))}
          </div>
        </Section>
      )}
    </>
  );

  return (
    <ToolPage
      title="Reference Charts"
      description="Generated metric and fractional drill sizes, nearest diameter and AWG wire dimensions."
      onReset={reset}
      properties={properties}
      status={chart === 'drills' ? `${drills.length} drill sizes · nearest to ${fmt(p.find, 4)} mm: ${nearestInch?.name ?? '—'} / ${nearestMetric?.name ?? '—'}` : `${AWG.length} AWG sizes`}
      method={<Method />}
    >
      {chart === 'drills' && (
        <Panel title="Drill Sizes (sorted by diameter)">
          <div className="max-h-[70vh] overflow-y-auto">
            <table className="tbl">
              <thead className="sticky top-0">
                <tr>
                  <th>Drill</th>
                  <th>Type</th>
                  <th className="v">Inch</th>
                  <th className="v">mm</th>
                </tr>
              </thead>
              <tbody>
                {drills.map((d) => (
                  <tr key={d.kind + d.name} className={d === nearestInch || d === nearestMetric ? 'sel' : ''}>
                    <td>{d.name}</td>
                    <td className="text-muted">{d.kind}</td>
                    <td className="v">{d.inch.toFixed(4)}</td>
                    <td className="v">{d.mm.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      {chart === 'awg' && (
        <Panel title="AWG solid copper wire">
          <div className="max-h-[70vh] overflow-y-auto">
            <table className="tbl">
              <thead className="sticky top-0">
                <tr>
                  <th>AWG</th>
                  <th className="v">Diameter (in)</th>
                  <th className="v">Diameter (mm)</th>
                  <th className="v">Area (mm²)</th>
                  <th className="v">Area (cmil)</th>
                  <th className="v">Ω/km at 20 °C</th>
                </tr>
              </thead>
              <tbody>
                {AWG.map((a) => (
                  <tr key={a.name}>
                    <td>{a.name}</td>
                    <td className="v">{a.inch.toFixed(4)}</td>
                    <td className="v">{fmt(a.mm, 4)}</td>
                    <td className="v">{fmt((Math.PI / 4) * a.mm * a.mm, 4)}</td>
                    <td className="v">{fmt(a.cmil, 5)}</td>
                    <td className="v">{fmt(copperOhmPerMetre(a, 20) * 1000, 4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="px-2.5 py-1.5 text-faint">
            The Wire Gauge calculator uses the unrounded gauge diameter for cable voltage drop.
          </p>
        </Panel>
      )}
    </ToolPage>
  );
}

export function Method() {
  return (
    <>
      <h2>Drill sizes</h2>
      <p>Fractional drill sizes use increments of 1/64 inch through 1/2 inch. Metric drill sizes use 0.1 mm increments from 0.2 to 6.5 mm. Check available diameters with your fabricator.</p>
      <h2>AWG wire</h2>
      <p>Each row starts with a gauge number. We calculate its nominal diameter and round to the nearest 0.0001 inch before calculating area and resistance. The resistance column assumes solid annealed copper at 20 °C. Installation and insulation determine the allowable current.</p>
      <Sources items={AWG_SOURCES} />
    </>
  );
}
