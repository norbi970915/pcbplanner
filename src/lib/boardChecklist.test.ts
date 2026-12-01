import { describe, expect, it } from 'vitest';
import { checklistHtml, newChecklist, outcome, readChecklist, summarize, type CheckItem, type Outcome } from './boardChecklist';

const manual = (status: Outcome): CheckItem => ({ id: 'm', category: 'Power', title: 'Rail check', note: '', kind: 'manual', status });
const numeric: CheckItem = {
  id: 'n', category: 'Power', title: 'Rail voltage', note: 'Under load', kind: 'numeric',
  measurement: { min: 3.135, max: 3.465, value: 3.44, uncertainty: 0.04, unit: 'V' },
};

describe('board design review', () => {
  it('starts fresh with six pending checks and never passes an empty or excluded review', () => {
    expect(summarize(newChecklist().items).counts.Pending).toBe(6);
    for (const items of [[], [manual('N/A')]]) expect(summarize(items).status).toBe('No applicable checks');
    expect(summarize([manual('Pass'), manual('N/A')]).status).toBe('Passed');
    expect(summarize([manual('Pass'), manual('Pending')]).status).toBe('Incomplete');
    expect(summarize([manual('Pending'), numeric]).status).toBe('Failed');
  });

  it('uses uncertainty on numeric checks and round-trips the editable review', () => {
    expect(outcome(numeric)).toBe('Fail');
    const board = { board: 'DAQ', revision: '2', items: [manual('Pending'), numeric] };
    expect(readChecklist(JSON.stringify(board))).toEqual(board);
    expect(() => readChecklist(JSON.stringify({ ...board, items: [numeric, numeric] }))).toThrow();
    expect(() => readChecklist(JSON.stringify({ ...board, items: [{ ...numeric, measurement: {} }] }))).toThrow();
  });

  it('exports the same results and escaped board data in standalone and embedded HTML', () => {
    const board = { board: 'A & B', revision: '<rev>', items: [{ ...numeric, note: '<script>alert(1)</script>' }] };
    const snippet = checklistHtml(board, false, '2026-12-01 UTC');
    expect(snippet).toContain('A &amp; B · &lt;rev&gt;');
    expect(snippet).toContain('&lt;script&gt;'); expect(snippet).not.toContain('<script>');
    expect(snippet).toContain('<td>Fail</td>'); expect(snippet).toContain('3.44 ± 0.04 V');
    expect(checklistHtml(board, true, '2026-12-01 UTC')).toContain(snippet);
  });
});
