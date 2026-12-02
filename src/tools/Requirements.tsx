import { BoardChecklist } from '../components/BoardChecklist';
import { Link } from 'react-router-dom';
import { ToolPage } from '../components/ToolPage';
import { Panel, Result, Section, SelectField, TextField } from '../components/ui';
import { parseNumericInput } from '../lib/numericInput';
import { checkRequirement } from '../lib/requirements';
import { fmt } from '../lib/units';
import { useUrlState } from '../state/useUrlState';

const DEFAULTS = { rule: 'range', value: '', uncertainty: '', min: '', max: '', unit: '', check: '' };
const RULES = [
  { value: 'range', label: 'Allowed range' },
  { value: 'min', label: 'Minimum' },
  { value: 'max', label: 'Maximum' },
] as const;

export default function Requirements() {
  const [p, set, reset] = useUrlState(DEFAULTS);
  const rule = p.rule === 'min' || p.rule === 'max' ? p.rule : 'range';
  const showMin = rule !== 'max';
  const showMax = rule !== 'min';
  const value = parseNumericInput(p.value);
  const uncertainty = p.uncertainty.trim() ? parseNumericInput(p.uncertainty) : 0;
  const min = showMin ? parseNumericInput(p.min) : null;
  const max = showMax ? parseNumericInput(p.max) : null;
  const missingOrInvalid = value === null || uncertainty === null || uncertainty < 0 ||
    (showMin && min === null) || (showMax && max === null);
  const result = missingOrInvalid ? null : checkRequirement(value, uncertainty, min, max);
  const message = min !== null && max !== null && min > max
    ? 'The maximum must be at least as large as the minimum.'
    : missingOrInvalid ? 'Enter a value and the applicable limits in the same units.' : 'The inputs are outside the supported numeric range.';
  const status = result ? (result.meets ? 'Meets entered limits' : 'Outside entered limits') : 'Waiting for valid inputs';
  const unit = p.unit.trim().slice(0, 20);
  const display = (n: number) => unit ? `${fmt(n, 6)} ${unit}` : fmt(n, 6);
  const invalid = (text: string) => !!text.trim() && parseNumericInput(text) === null;

  return (
    <ToolPage
      title="Requirements"
      description="Review the schematic and PCB layout, check fabrication files, inspect delivered boards and record first-power measurements."
      onReset={reset}
      status={status}
      properties={
        <Section title="Requirement and value">
          <SelectField label="Limit type" value={rule} options={[...RULES]} onChange={(v) => set({ rule: v })} />
          <TextField label="Measured or estimated value" value={p.value} invalid={invalid(p.value)} onChange={(v) => set({ value: v })} />
          <TextField label="Uncertainty ±" value={p.uncertainty} placeholder="0" invalid={invalid(p.uncertainty) || (uncertainty !== null && uncertainty < 0)} onChange={(v) => set({ uncertainty: v })} />
          {showMin && <TextField label="Minimum allowed" value={p.min} invalid={invalid(p.min)} onChange={(v) => set({ min: v })} />}
          {showMax && <TextField label="Maximum allowed" value={p.max} invalid={invalid(p.max)} onChange={(v) => set({ max: v })} />}
          <TextField label="Unit (optional)" value={p.unit.slice(0, 20)} placeholder="mV, mm, Ω…" onChange={(v) => set({ unit: v.slice(0, 20) })} />
        </Section>
      }
      method={<Method />}
    >
      <BoardChecklist checkId={p.check} current={result && value !== null && uncertainty !== null ? { value, uncertainty, min, max, unit } : null} />
      <Panel title="Individual requirement result">
        <div className="space-y-2 px-2.5 py-2">
          {result ? (
            <>
              <p className="font-semibold" role="status">{status}</p>
              <table className="tbl"><tbody>
                <Result label="Worst-case margin" value={display(result.margin)} />
                <Result label="Value including uncertainty" value={`${display(result.low)} to ${display(result.high)}`} />
                {result.lowerMargin !== null && <Result label="Margin above minimum" value={display(result.lowerMargin)} />}
                {result.upperMargin !== null && <Result label="Margin below maximum" value={display(result.upperMargin)} />}
              </tbody></table>
            </>
          ) : <p role="status">{message}</p>}
        </div>
      </Panel>
      <Panel title="Try an example">
        <p className="flex flex-wrap gap-3 px-2.5 py-2">
          <Link to="/requirements?rule=max&value=62&uncertainty=8&max=80&unit=mV">Voltage drop</Link>
          <Link to="/requirements?rule=min&value=0.24&uncertainty=0.02&min=0.2&unit=mm">Copper spacing</Link>
          <Link to="/requirements?rule=range&value=48&uncertainty=2&min=45&max=55&unit=%CE%A9">Trace impedance</Link>
        </p>
      </Panel>
    </ToolPage>
  );
}

export function Method() {
  return (
    <>
      <h2>Review a board revision</h2>
      <p>In Schematic or PCB layout, use Review topic to work on one part of the design. For example, check boot-pin states before firmware runs, or follow a signal’s return through a layer change. Mark a question N/A if the circuit or feature is absent. Both exports include the complete board review across all topics.</p>
      <p>Use Saved reviews to open any board or revision stored in this browser. New board starts a separate checklist. New revision copies the selected board’s checks, class, units and limits. Take fresh measurements and record new decisions for that revision. To export earlier results, select the earlier review.</p>
      <p>Choose Prototype for a first build or Production for the full manufacturing and release review. These PCB Planner classes select the starting checks. You supply the acceptance limits for either class.</p>
      <p>When the same board is ready for production, choose <strong>Move to Production</strong> in its Prototype checklist. Your limits, notes, results and custom checks carry forward. The additional production checks start pending.</p>
      <p>Start with the schematic and PCB layout. Before ordering, open the fabrication files and check what the shop will receive. When the bare PCBs arrive, inspect the pads and holes and check continuity on the unpowered board. After assembly, verify polarity before first power, then record input current, rail voltages and startup behavior. Use the stage filter to work through one part of the review at a time.</p>
      <p>For a numeric check, enter the limits from your project, part or board shop. You can save limits before measuring and record the conditions in the evidence note. The check stays pending until it has a measurement and at least one limit. Use N/A for a check outside this board’s scope.</p>
      <p>One failed check makes the board review fail. Pending checks keep it incomplete. A board passes when every applicable check passes and at least one check applies. Mark an excluded check N/A and record the reason in its note.</p>
      <p>The HTML report and embeddable table capture the board name, revision, selected review class, date, checks, results and evidence at export time. You can host the downloaded file or paste the HTML into a project page. Your editable checklist stays in this browser.</p>
      <h2>Numeric limits and uncertainty</h2>
      <p>Enter the value and its symmetric uncertainty in the same units as the limits. The unit label is for display.</p>
      <p>The lower margin is value − uncertainty − minimum. The upper margin is maximum − value − uncertainty. The smaller applicable margin determines the result. A zero margin meets an inclusive limit.</p>
      <p>The examples use invented limits. Use the requirements and operating conditions that apply to your design. The checker evaluates the numbers you enter, including their stated uncertainty.</p>
    </>
  );
}
