import { describe, expect, it } from 'vitest';
import { addDesignChecks, checklistHtml, expandChecklist, groupedChecks, moveToProduction, newChecklist, newRevision, outcome, readChecklist, summarize, templateCategories, topicTitle, type CheckItem, type Outcome } from './boardChecklist';

const manual = (status: Outcome): CheckItem => ({ id: 'm', category: 'Power', title: 'Rail check', note: '', kind: 'manual', status });
const numeric: CheckItem = {
  id: 'n', category: 'Power', title: 'Rail voltage', note: 'Under load', kind: 'numeric',
  measurement: { min: 3.135, max: 3.465, value: 3.44, uncertainty: 0.04, unit: 'V' },
};

describe('board design review', () => {
  it('starts fresh results for the same checks and limits while preserving the original revision', () => {
    const original = { ...newChecklist('Prototype'), board: 'IO board', revision: 'A', items: [
      { ...manual('N/A'), note: 'Verified in Rev A' }, { ...numeric, kind: 'numeric' as const, excluded: true },
    ] };
    const snapshot = JSON.stringify(original);
    const next = newRevision(original, ' B ');
    expect(next).toMatchObject({ board: 'IO board', revision: 'B', reviewClass: 'Prototype' });
    expect(next.items.map(item => [item.id, item.category, item.title])).toEqual(original.items.map(item => [item.id, item.category, item.title]));
    expect(next.items.every(item => outcome(item) === 'Pending' && item.note === '')).toBe(true);
    expect(next.items[1]).toMatchObject({ excluded: false, measurement: { min: 3.135, max: 3.465, unit: 'V', value: null, uncertainty: 0 } });
    expect(JSON.stringify(original)).toBe(snapshot);
  });

  it('moves a customized prototype to production once, preserving the board and its recorded work', () => {
    const original = newChecklist('Prototype');
    const board = {
      ...original, board: 'Sensor', revision: 'B',
      items: [
        ...original.items.filter(item => item.id !== 'bench-voltage' && item.id !== 'sch-pinmap'),
        { ...numeric, id: 'bench-voltage', title: 'Analog rail at J1', note: 'Scope capture 7' },
        { ...manual('N/A'), id: 'custom-case-fit' },
      ],
    };
    const production = moveToProduction(board);
    expect(production).toMatchObject({ board: 'Sensor', revision: 'B', reviewClass: 'Production' });
    expect(production.items.slice(0, board.items.length)).toEqual(board.items);
    expect(production.items.some(item => item.id === 'sch-pinmap')).toBe(false);
    const additions = production.items.slice(board.items.length);
    const prototypeIds = new Set(original.items.map(item => item.id));
    expect(additions).toEqual(newChecklist('Production').items.filter(item => !prototypeIds.has(item.id)));
    expect(summarize(additions).counts.Pending).toBe(138);
    expect(summarize(production.items).counts).toMatchObject({ Fail: 1, 'N/A': 1 });
    expect(readChecklist(JSON.stringify(production))).toEqual(production);
    expect(moveToProduction(production)).toBe(production);
    const partial = { ...board, items: [...board.items, { ...manual('Pass'), id: 'sch-current' }] };
    expect(moveToProduction(partial).items.filter(item => item.id === 'sch-current')).toEqual([partial.items.at(-1)]);
  });

  it('starts each review class with fresh pending checks and exports the selected class', () => {
    const prototype = newChecklist('Prototype');
    const production = newChecklist('Production');
    expect(prototype.items).toHaveLength(84);
    expect(production.items).toHaveLength(222);
    for (const stage of ['Schematic', 'PCB layout']) {
      const subset = production.items.filter(item => item.category === stage);
      expect(subset).toHaveLength(100);
      expect(new Set(subset.map(topicTitle)).size).toBe(10);
      expect(subset.every(item => topicTitle(item))).toBe(true);
      expect(prototype.items.filter(item => item.category === stage)).toHaveLength(36);
    }
    const stages = ['Schematic', 'PCB layout', 'Fabrication files', 'Bare-board inspection', 'Assembled-board bring-up'];
    expect([...groupedChecks(prototype).keys()]).toEqual(stages);
    expect([...groupedChecks(production).keys()]).toEqual(stages);
    const promotedHtml = checklistHtml(moveToProduction(prototype), false, 'today');
    expect(promotedHtml.lastIndexOf('<td>Schematic</td>')).toBeLessThan(promotedHtml.indexOf('<td>PCB layout</td>'));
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
        expect(html).toContain('>Fail</td>');
      }
    }
  });

  it('starts with an unreviewed board and never passes an empty or excluded review', () => {
    const { items } = newChecklist();
    expect(new Set(items.map(item => item.id)).size).toBe(222);
    expect(summarize(items).counts.Pending).toBe(222);
    expect(templateCategories(newChecklist())).toHaveLength(5);
    const measurements = items.filter(item => item.kind === 'numeric');
    expect(measurements).toHaveLength(26);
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

  it('continues earlier saved prototypes using their original production additions', () => {
    const board = { ...newChecklist('Prototype'), templateVersion: 2 as const, items: [manual('Pass'), numeric] };
    expect(newRevision(board, '2').templateVersion).toBe(2);
    const production = moveToProduction(readChecklist(JSON.stringify(board)));
    expect(production.items).toHaveLength(26);
    expect(production.items.slice(0, 2)).toEqual(board.items);
    expect(production.items.some(item => item.id === 'power-inrush')).toBe(true);
    expect(production.items.some(item => item.id === 'sch-current')).toBe(false);
    expect(expandChecklist(production)).toBe(production);
  });

  it('lets a staged prototype adopt the expanded design questions without restoring deleted checks', () => {
    const saved = { ...newChecklist('Prototype'), detailedDesign: undefined, items: [manual('Pass'), numeric] };
    expect(moveToProduction(saved).items).toHaveLength(20);
    const expanded = addDesignChecks(saved);
    expect(expanded.items).toHaveLength(62);
    expect(expanded.items.slice(0, 2)).toEqual(saved.items);
    expect(expanded.items.some(item => item.id === 'sch-pinmap')).toBe(false);
    expect(addDesignChecks(expanded)).toBe(expanded);
    expect(newRevision(expanded, 'B').detailedDesign).toBe(true);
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
    expect(snippet).toContain('>Fail</td>'); expect(snippet).toContain('3.44 ± 0.04 V');
    expect(checklistHtml(board, true, '2026-12-01 UTC')).toContain(snippet);
  });
});
