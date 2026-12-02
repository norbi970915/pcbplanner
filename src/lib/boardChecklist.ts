import { escapeHtml } from './calculationReport';
import { checkRequirement } from './requirements';
import { fmt } from './units';
import { pcbReviewStages, type ReviewPrompt } from './pcbReviewTemplate';
import { designTopics } from './designReviewTopics';

export const outcomes = ['Pending', 'Pass', 'Fail', 'N/A'] as const;
export type Outcome = typeof outcomes[number];
export const reviewClasses = ['Prototype', 'Production'] as const;
export type ReviewClass = typeof reviewClasses[number];
export type Measurement = { value: number | null; uncertainty: number; min: number | null; max: number | null; unit: string };
export type CheckItem = {
  id: string;
  category: string;
  title: string;
  note: string;
} & ({ kind: 'manual'; status: Outcome } | { kind: 'numeric'; measurement: Measurement; excluded?: boolean });

export interface BoardChecklist {
  board: string;
  revision: string;
  items: CheckItem[];
  templateVersion?: 2 | 3;
  detailedDesign?: boolean;
  reviewClass?: ReviewClass;
}

// The first row in each group keeps its original ID so existing reviews can adopt the additions.
const legacyPrompts: Record<string, ReviewPrompt[]> = {
  Power: [
    ['starter-0', 'Check rail voltage at the load under peak current.'],
    ['power-ripple', 'Measure peak-to-peak supply ripple at the most sensitive load.', 'mV'],
    ['power-inrush', 'Measure peak input current when the board powers up.', 'A'],
    ['power-droop', 'Record the lowest rail voltage during a load step.', 'V'],
    ['power-startup', 'Capture the startup sequence and check when reset releases relative to the rails.'],
    ['power-return', 'Follow the highest-current supply and return paths through connectors, vias and copper necks.'],
    ['power-off', 'Check for backfeeding when a cable stays connected while the board supply is off.'],
  ],
  'Signal integrity': [
    ['starter-1', 'Check the timing margin on the fastest interface.'],
    ['si-impedance', 'Compare the controlled trace impedance with the target range for this interface.', 'Ω'],
    ['si-skew', 'Measure arrival-time skew between signals sampled together.', 'ps'],
    ['si-overshoot', 'Measure the highest signal voltage at the receiver during a transition.', 'V'],
    ['si-return', 'Follow the return path beneath critical nets, including layer changes and plane gaps.'],
    ['si-pairs', 'Trace each differential lane from transmitter to receiver and verify its polarity and pin mapping.'],
    ['si-termination', 'Check the termination value and placement against the actual driver, receiver and topology.'],
  ],
  Thermal: [
    ['starter-2', 'Check the hottest component at the maximum design ambient.'],
    ['thermal-junction', 'Estimate junction temperature for the device with the smallest thermal margin.', '°C'],
    ['thermal-connector', 'Measure connector temperature rise above local ambient at sustained load.', '°C'],
    ['thermal-surface', 'Measure the enclosure surface temperature after thermal soak.', '°C'],
    ['thermal-path', 'Follow the heat path from the exposed pad through the PCB and into the surrounding air or chassis.'],
    ['thermal-airflow', 'Repeat the thermal check with the board installed in its intended orientation and enclosure.'],
    ['thermal-neighbors', 'Check whether nearby heat sources change the readings of sensors or temperature-sensitive parts.'],
  ],
  Fabrication: [
    ['starter-3', 'Compare the smallest finished hole with the fabricator’s capability.'],
    ['fab-track', 'Measure the narrowest routed copper feature in the manufacturing output.', 'mm'],
    ['fab-gap', 'Measure the smallest copper gap between different nets.', 'mm'],
    ['fab-edge', 'Measure the nearest copper feature to a routed edge or cutout.', 'mm'],
    ['fab-stack', 'Match the exported layer order, copper weights and finished thickness to the stackup drawing.'],
    ['fab-drill', 'Overlay the drill files on copper and check slots, tooling holes and plating assignments.'],
    ['fab-outline', 'Inspect the exported outline for open contours, duplicate segments and missing cutouts.'],
  ],
  Assembly: [
    ['starter-4', 'Verify connector orientation against the mating part.'],
    ['assy-height', 'Measure the smallest vertical clearance between a fitted part and the enclosure.', 'mm'],
    ['assy-probe', 'Measure the usable copper diameter on the smallest round test pad.', 'mm'],
    ['assy-pins', 'Match pin one and polarity on the footprint, assembly drawing and actual component.'],
    ['assy-paste', 'Inspect paste openings on exposed pads and fine-pitch parts with the assembler.'],
    ['assy-bom', 'Cross-check fitted and unpopulated references between the BOM and placement file for this variant.'],
    ['assy-access', 'Try the intended assembly sequence and verify access for fasteners, probes and programming cables.'],
  ],
  Release: [
    ['starter-5', 'Compare the final Gerber layers with the reviewed revision.'],
    ['release-open', 'Count unresolved review findings against the project release limit.', 'findings'],
    ['release-erc', 'Review the electrical-rule results and record the reason for each accepted exception.'],
    ['release-drc', 'Run layout-rule checks on the final revision and review any remaining violations.'],
    ['release-netlist', 'Compare the routed connections with the approved schematic and resolve unexpected differences.'],
    ['release-package', 'Open the delivery archive and verify that artwork, drill, BOM and placement files identify the same revision.'],
    ['release-test', 'Record bring-up and acceptance-test results for the board revision and firmware build being released.'],
  ],
};

export function templateCategories(board: BoardChecklist) {
  return Object.keys(board.templateVersion === 3 ? pcbReviewStages : legacyPrompts);
}

const topicById = new Map(designTopics.flatMap((topic, order) => [
  ...topic.existingIds, ...topic.prototype.map(p => p[0]), ...topic.productionOnly.map(p => p[0]),
].map(id => [id, { stage: topic.stage, title: topic.title, order }] as const)));

function itemTopic(item: CheckItem) {
  const topic = topicById.get(item.id);
  return topic?.stage === item.category ? topic : undefined;
}

export function topicTitle(item: CheckItem) {
  return itemTopic(item)?.title ?? '';
}

export function groupedChecks(board: BoardChecklist) {
  const groups = new Map<string, CheckItem[]>();
  if (board.templateVersion === 3) {
    for (const stage of templateCategories(board)) groups.set(stage, []);
  }
  for (const item of board.items) {
    const group = groups.get(item.category);
    if (group) group.push(item);
    else groups.set(item.category, [item]);
  }
  for (const [name, items] of groups) {
    if (!items.length) groups.delete(name);
    else if (board.detailedDesign) items.sort((a, b) => (itemTopic(a)?.order ?? Infinity) - (itemTopic(b)?.order ?? Infinity));
  }
  return groups;
}

function itemsFor(category: string, prompts: ReviewPrompt[]): CheckItem[] {
  return prompts.map(([id, title, unit]): CheckItem => {
    const base = { id, title, category, note: '' };
    return unit === undefined ? { ...base, kind: 'manual', status: 'Pending' }
      : { ...base, kind: 'numeric', measurement: { unit, value: null, uncertainty: 0, min: null, max: null } };
  });
}

const legacyPrototypeIds = new Set([
  'starter-0', 'power-ripple', 'power-startup',
  'starter-1', 'si-return', 'si-overshoot',
  'starter-2', 'thermal-junction', 'thermal-path',
  'starter-3', 'fab-gap', 'fab-drill',
  'starter-4', 'assy-pins', 'assy-access',
  'starter-5', 'release-erc', 'release-drc',
]);

export function newChecklist(reviewClass: ReviewClass = 'Production'): BoardChecklist {
  const items = Object.entries(pcbReviewStages).flatMap(([stage, prompts]) =>
    itemsFor(stage, reviewClass === 'Prototype' ? prompts.prototype : [...prompts.prototype, ...prompts.productionOnly]));
  return addDesignChecks({ board: '', revision: '', templateVersion: 3, reviewClass, items });
}

export function addDesignChecks(board: BoardChecklist): BoardChecklist {
  if (board.templateVersion !== 3 || board.detailedDesign) return board;
  const ids = new Set(board.items.map(item => item.id));
  const additions = designTopics.flatMap(topic => itemsFor(topic.stage, board.reviewClass === 'Prototype'
    ? topic.prototype : [...topic.prototype, ...topic.productionOnly]));
  return { ...board, detailedDesign: true, items: [...board.items, ...additions.filter(item => !ids.has(item.id))] };
}

function legacyItems() {
  return Object.entries(legacyPrompts).flatMap(([group, prompts]) => itemsFor(group, prompts));
}

export function expandChecklist(board: BoardChecklist): BoardChecklist {
  if (board.templateVersion !== undefined) return board;
  const ids = new Set(board.items.map(item => item.id));
  const additions = legacyItems().filter(item => !item.id.startsWith('starter-') && !ids.has(item.id));
  return { ...board, templateVersion: 2, items: [...board.items, ...additions] };
}

export function moveToProduction(board: BoardChecklist): BoardChecklist {
  if (board.reviewClass !== 'Prototype') return board;
  const existing = new Set(board.items.map(item => item.id));
  const extra = board.templateVersion === 3
    ? Object.entries(pcbReviewStages).flatMap(([stage, prompts]) => itemsFor(stage, prompts.productionOnly))
    : legacyItems().filter(item => !legacyPrototypeIds.has(item.id));
  if (board.templateVersion === 3 && board.detailedDesign) {
    for (const topic of designTopics) extra.push(...itemsFor(topic.stage, topic.productionOnly));
  }
  return { ...board, reviewClass: 'Production', templateVersion: board.templateVersion ?? 2,
    items: [...board.items, ...extra.filter(item => !existing.has(item.id))] };
}

export function evaluate(m: Measurement) {
  return m.value === null ? null : checkRequirement(m.value, m.uncertainty, m.min, m.max);
}

export function newRevision(board: BoardChecklist, revision: string): BoardChecklist {
  const items = board.items.map((item): CheckItem => item.kind === 'manual'
    ? { ...item, note: '', status: 'Pending' }
    : { ...item, note: '', excluded: false, measurement: { ...item.measurement, value: null, uncertainty: 0 } });
  return { ...board, revision: revision.trim(), items };
}

export function validMeasurement(m: Measurement) {
  const values = [m.value, m.min, m.max];
  if (!values.every(x => x === null || Number.isFinite(x)) || !Number.isFinite(m.uncertainty) || m.uncertainty < 0) return false;
  if (m.min !== null && m.max !== null && m.min > m.max) return false;
  return m.value === null || (m.min === null && m.max === null) || !!evaluate(m);
}

export function outcome(item: CheckItem): Outcome {
  if (item.kind === 'manual') return item.status;
  if (item.excluded) return 'N/A';
  const result = evaluate(item.measurement);
  return result ? (result.meets ? 'Pass' : 'Fail') : 'Pending';
}

export function summarize(items: CheckItem[]) {
  const counts = { Pending: 0, Pass: 0, Fail: 0, 'N/A': 0 };
  for (const item of items) counts[outcome(item)]++;
  const status = counts.Fail ? 'Failed' : counts.Pending ? 'Incomplete' : counts.Pass ? 'Passed' : 'No applicable checks';
  return { counts, status };
}

export function measurementText(m: Measurement) {
  const unit = m.unit ? ' ' + m.unit : '';
  const result = evaluate(m);
  const reading = m.value === null ? 'Awaiting measurement' + (m.uncertainty ? ` (± ${m.uncertainty}${unit})` : '') : `${m.value} ± ${m.uncertainty}${unit}`;
  const limit = m.min === null && m.max === null ? 'Project limits needed' :
    'Allowed ' + (m.min === null ? '≤ ' + m.max : m.max === null ? '≥ ' + m.min : m.min + ' to ' + m.max) + unit;
  return reading + ' · ' + limit +
    (result ? ` · Margin ${fmt(result.margin, 6)}${unit}` : '');
}

const reportColors: Record<Outcome, { text: string; row: string }> = {
  Pass: { text: '#176137', row: '#edf6f0' }, Fail: { text: '#9e3026', row: '#fbefed' },
  Pending: { text: '#305b88', row: '#edf3fa' }, 'N/A': { text: '#505963', row: '#f1f2f4' },
};

export function checklistHtml(checklist: BoardChecklist, standalone: boolean, date: string) {
  const { counts, status } = summarize(checklist.items);
  const title = [checklist.board.trim() || 'Board checklist', checklist.revision.trim()].filter(Boolean).join(' · ');
  const items = checklist.templateVersion === 3 ? [...groupedChecks(checklist).values()].flat() : checklist.items;
  const rows = items.map(item => {
    const evidence = [item.kind === 'numeric' ? measurementText(item.measurement) : '', item.note].filter(Boolean).map(escapeHtml).join('<br>');
    const result = outcome(item);
    const colors = reportColors[result];
    const topicCell = checklist.detailedDesign ? '<td>' + escapeHtml(topicTitle(item)) + '</td>' : '';
    return `<tr style="background-color:${colors.row};color:#20252b"><td>${escapeHtml(item.category)}</td>${topicCell}<th scope="row">${escapeHtml(item.title)}</th><td style="color:${colors.text};font-weight:bold">${result}</td><td>${evidence}</td></tr>`;
  }).join('\n');
  const section = `<section><h2>${escapeHtml(title)}</h2>
<p>Board review${checklist.reviewClass ? ' · PCB Planner class: ' + escapeHtml(checklist.reviewClass) : ''} · ${escapeHtml(date)} · <strong>${status}</strong></p>
<p>${counts.Pass} passed · ${counts.Fail} failed · ${counts.Pending} pending · ${counts['N/A']} not applicable</p>
<table><caption>Project requirements and review evidence</caption><thead><tr><th scope="col">Category</th>${checklist.detailedDesign ? '<th scope="col">Topic</th>' : ''}<th scope="col">Requirement</th><th scope="col">Result</th><th scope="col">Measurement or note</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  if (!standalone) return section;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title>
<style>body{font:1rem/1.5 system-ui;color:#162920;margin:2rem auto;max-width:70rem;padding:0 1rem}table{width:100%;border-collapse:collapse}caption{text-align:left;font-weight:bold}td,th{padding:.5rem;border:1px solid #aeb9b3;text-align:left;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}@media print{tr{break-inside:avoid}}</style><body>${section}</body></html>`;
}

function isCheckItem(input: unknown): input is CheckItem {
  if (!input || typeof input !== 'object') return false;
  const item = input as Partial<CheckItem>;
  if (typeof item.id !== 'string' || typeof item.category !== 'string' || typeof item.title !== 'string' || typeof item.note !== 'string') return false;
  if (item.kind === 'manual') return outcomes.includes(item.status as Outcome);
  if (item.kind !== 'numeric' || !item.measurement || typeof item.measurement.unit !== 'string') return false;
  const m = item.measurement;
  return (item.excluded === undefined || typeof item.excluded === 'boolean') && validMeasurement(m);
}

export function readChecklist(raw: string | null): BoardChecklist {
  if (raw === null) return newChecklist();
  const data = JSON.parse(raw);
  if (data && typeof data.board === 'string' && typeof data.revision === 'string' && Array.isArray(data.items) &&
    (data.reviewClass === undefined || reviewClasses.includes(data.reviewClass)) &&
    data.items.every(isCheckItem) && new Set(data.items.map((item: CheckItem) => item.id)).size === data.items.length) return data;
  throw new Error('Unrecognized board checklist');
}
