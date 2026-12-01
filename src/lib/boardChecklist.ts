import { escapeHtml } from './calculationReport';
import { checkRequirement } from './requirements';
import { fmt } from './units';

export const outcomes = ['Pending', 'Pass', 'Fail', 'N/A'] as const;
export type Outcome = typeof outcomes[number];
export type Measurement = { value: number; uncertainty: number; min: number | null; max: number | null; unit: string };
export type CheckItem = {
  id: string;
  category: string;
  title: string;
  note: string;
} & ({ kind: 'manual'; status: Outcome } | { kind: 'numeric'; measurement: Measurement });

export interface BoardChecklist {
  board: string;
  revision: string;
  items: CheckItem[];
}

const starterChecks = [
  ['Power', 'Check rail voltage at the load under peak current.'],
  ['Signal integrity', 'Check the timing margin on the fastest interface.'],
  ['Thermal', 'Check the hottest component at the maximum design ambient.'],
  ['Fabrication', 'Compare the smallest finished hole with the fabricator’s capability.'],
  ['Assembly', 'Verify connector orientation against the mating part.'],
  ['Release', 'Compare the final Gerber layers with the reviewed revision.'],
];
export const categories = starterChecks.map(([category]) => category);

export function newChecklist(): BoardChecklist {
  return { board: '', revision: '', items: starterChecks.map(([category, title], index) => ({
    id: 'starter-' + index, kind: 'manual', category, title, note: '', status: 'Pending',
  })) };
}

export function evaluate(m: Measurement) {
  return checkRequirement(m.value, m.uncertainty, m.min, m.max);
}

export function outcome(item: CheckItem): Outcome {
  if (item.kind === 'manual') return item.status;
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
  const limit = m.min === null ? '≤ ' + m.max : m.max === null ? '≥ ' + m.min : m.min + ' to ' + m.max;
  const result = evaluate(m);
  return `${m.value} ± ${m.uncertainty}${unit} · Allowed ${limit}${unit}` +
    (result ? ` · Margin ${fmt(result.margin, 6)}${unit}` : '');
}

export function checklistHtml(checklist: BoardChecklist, standalone: boolean, date: string) {
  const { counts, status } = summarize(checklist.items);
  const title = [checklist.board.trim() || 'Board checklist', checklist.revision.trim()].filter(Boolean).join(' · ');
  const rows = checklist.items.map(item => {
    const evidence = [item.kind === 'numeric' ? measurementText(item.measurement) : '', item.note].filter(Boolean).map(escapeHtml).join('<br>');
    return `<tr><td>${escapeHtml(item.category)}</td><th scope="row">${escapeHtml(item.title)}</th><td>${outcome(item)}</td><td>${evidence}</td></tr>`;
  }).join('\n');
  const section = `<section><h2>${escapeHtml(title)}</h2>
<p>Board review · ${escapeHtml(date)} · <strong>${status}</strong></p>
<p>${counts.Pass} passed · ${counts.Fail} failed · ${counts.Pending} pending · ${counts['N/A']} not applicable</p>
<table><caption>Project requirements and review evidence</caption><thead><tr><th scope="col">Category</th><th scope="col">Requirement</th><th scope="col">Result</th><th scope="col">Measurement or note</th></tr></thead><tbody>${rows}</tbody></table></section>`;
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
  return typeof m.value === 'number' && typeof m.uncertainty === 'number' &&
    (m.min === null || typeof m.min === 'number') && (m.max === null || typeof m.max === 'number') && !!evaluate(m);
}

export function readChecklist(raw: string | null): BoardChecklist {
  if (raw === null) return newChecklist();
  const data = JSON.parse(raw);
  if (data && typeof data.board === 'string' && typeof data.revision === 'string' && Array.isArray(data.items) &&
    data.items.every(isCheckItem) && new Set(data.items.map((item: CheckItem) => item.id)).size === data.items.length) return data;
  throw new Error('Unrecognized board checklist');
}
