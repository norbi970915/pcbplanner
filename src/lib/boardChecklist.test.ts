import { describe, expect, it } from 'vitest';
import { categories, checklistHtml, expandChecklist, newChecklist, outcome, readChecklist, summarize, type CheckItem, type Outcome } from './boardChecklist';

const manual = (status: Outcome): CheckItem => ({ id: 'm', category: 'Power', title: 'Rail check', note: '', kind: 'manual', status });
const numeric: CheckItem = {
  id: 'n', category: 'Power', title: 'Rail voltage', note: 'Under load', kind: 'numeric',
  measurement: { min: 3.135, max: 3.465, value: 3.44, uncertainty: 0.04, unit: 'V' },
};

describe('board design review', () => {
  it('starts each review class with fresh pending checks and exports the selected class', () => {
    const prototype = newChecklist('Prototype');
    const production = newChecklist('Production');
    expect(prototype.items).toHaveLength(18);
    expect(production.items).toHaveLength(42);
    for (const category of categories) expect(prototype.items.filter(item => item.category === category)).toHaveLength(3);
    expect(production.items.map(item => item.id)).toEqual(expect.arrayContaining(prototype.items.map(item => item.id)));
    for (const board of [prototype, production]) {
      expect(summarize(board.items).counts.Pending).toBe(board.items.length);
      for (const item of board.items) {
        if (item.kind === 'numeric') expect(item.measurement).toMatchObject({ min: null, max: null, value: null });
      }
      const saved = { ...board, board: 'Sample', revision: 'A', items: [...board.items, numeric] };
      expect(readChecklist(JSON.stringify(saved))).toEqual(saved);
      for (const standalone of [true, false]) {
        const html = checklistHtml(saved, standalone, 'today');
        expect(html).toContain('PCB Planner class: ' + board.reviewClass);
        expect(html).toContain('3.44 ± 0.04 V');
        expect(html).toContain('<td>Fail</td>');
      }
    }
  });

  it('starts with an unreviewed board and never passes an empty or excluded review', () => {
    const { items } = newChecklist();
    expect(new Set(items.map(item => item.id)).size).toBe(42);
    expect(summarize(items).counts.Pending).toBe(42);
    expect(categories).toHaveLength(6);
    for (const category of categories) expect(items.filter(item => item.category === category)).toHaveLength(7);
    const measurements = items.filter(item => item.kind === 'numeric');
    expect(measurements).toHaveLength(15);
    for (const item of measurements) expect(item.measurement).toMatchObject({ min: null, max: null, value: null, uncertainty: 0 });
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

  it('adds only new prompts to an existing review and keeps earlier changes', () => {
    const legacy = { board: 'IO board', revision: 'A', items: [{ ...manual('Pass'), id: 'starter-0', note: 'Checked on bench' }, manual('Fail')] };
    expect(readChecklist(JSON.stringify(legacy))).toEqual(legacy);
    expect(checklistHtml(legacy, true, 'today')).not.toContain('PCB Planner class');
    const upgraded = expandChecklist(legacy);
    expect(upgraded.items).toHaveLength(38);
    expect(upgraded.items.slice(0, 2)).toEqual(legacy.items);
    expect(upgraded.items.some(item => item.id === 'starter-1')).toBe(false);
    expect(expandChecklist(upgraded)).toBe(upgraded);
    expect(readChecklist(JSON.stringify(upgraded))).toEqual(upgraded);
  });

  it('saves and exports partial checks and supports excluding a measurement', () => {
    for (const [value, max] of [[null, 50], [48, null], [null, null]] as const) {
      const item: CheckItem = { ...numeric, kind: 'numeric', measurement: { min: null, max, value, uncertainty: 3, unit: 'mV' } };
      const board = { ...newChecklist(), items: [item] };
      expect(outcome(item)).toBe('Pending');
      expect(readChecklist(JSON.stringify(board))).toEqual(board);
      const html = checklistHtml(board, false, 'today');
      expect(html).toContain(max === null ? 'Project limits needed' : '≤ 50 mV');
      expect(html).toContain(value === null ? 'Awaiting measurement (± 3 mV)' : '48 ± 3 mV');
      expect(outcome({ ...item, excluded: true })).toBe('N/A');
    }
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
