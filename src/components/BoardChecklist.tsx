import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Panel } from './ui';
import { addDesignChecks, checklistHtml, expandChecklist, groupedChecks, validMeasurement, measurementText, moveToProduction, newChecklist, newRevision, outcome, outcomes, reviewClasses, summarize, templateCategories, topicTitle, type CheckItem, type Measurement, type Outcome } from '../lib/boardChecklist';
import { useBoardReviews } from '../state/useBoardReviews';
import { parseNumericInput } from '../lib/numericInput';
import { downloadBlob } from '../lib/resultImage';

const checkCalculators = new Map<string, [string, string]>([
  ['lay-review-hole-edge', ['/annular-ring', 'Open annular ring calculator']],
  ['sch-logic', ['/logic-levels', 'Check logic-level compatibility']],
  ['sch-feedback', ['/feedback-divider', 'Calculate the feedback divider']],
  ['sch-review-crystal-load', ['/crystal', 'Calculate crystal load capacitance']],
  ['sch-review-settling', ['/adc-input', 'Check ADC input settling']],
  ['layout-skew', ['/timing', 'Check delay and length matching']],
]);

const field = 'rounded border border-line bg-sheet px-2 py-1 text-ink min-w-0';
const blankMeasurement = { value: '', uncertainty: '', min: '', max: '', unit: '' };

function CheckEditor({ initial, numeric, seed, choices, onSave, onClose }: {
  initial?: CheckItem; numeric: boolean; seed?: Measurement; choices: string[];
  onSave: (item: CheckItem) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [excluded, setExcluded] = useState(initial?.kind === 'numeric' && !!initial.excluded);
  const measurement = initial?.kind === 'numeric' ? initial.measurement : seed;
  const [inputs, setInputs] = useState(measurement ? {
    value: String(measurement.value ?? ''), uncertainty: String(measurement.uncertainty),
    min: String(measurement.min ?? ''), max: String(measurement.max ?? ''), unit: measurement.unit,
  } : blankMeasurement);
  const [error, setError] = useState('');
  useEffect(() => { const el = dialog.current; el?.showModal(); return () => { el?.close(); }; }, []);
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !category.trim()) { setError('Enter a requirement and a category.'); return; }
    const base = { id: initial?.id ?? crypto.getRandomValues(new Uint32Array(4)).join('-'), title: title.trim(), category: category.trim(), note: note.trim() };
    if (numeric) {
      const value = parseNumericInput(inputs.value), uncertainty = inputs.uncertainty.trim() ? parseNumericInput(inputs.uncertainty) : 0;
      const min = parseNumericInput(inputs.min), max = parseNumericInput(inputs.max);
      if ((!!inputs.value.trim() && value === null) || uncertainty === null || (!!inputs.min.trim() && min === null) || (!!inputs.max.trim() && max === null)) {
        setError('Enter valid numbers for the measurement and each filled limit.'); return;
      }
      const m = { value, uncertainty, min, max, unit: inputs.unit.trim() };
      if (!validMeasurement(m)) { setError('Check that the minimum is at most the maximum, uncertainty is nonnegative, and values are within the numeric range.'); return; }
      onSave({ ...base, kind: 'numeric', measurement: m, excluded });
    } else {
      onSave({ ...base, kind: 'manual', status: 'Pending' });
    }
  };
  return <dialog ref={dialog} onCancel={onClose} aria-labelledby="check-editor-title" className="board-check-dialog">
    <form onSubmit={save} className="grid gap-3">
      <h2 id="check-editor-title" className="font-semibold">{initial ? 'Edit requirement' : numeric ? 'Add numeric check' : 'Add checklist item'}</h2>
      <label>Requirement<input className={field} value={title} onChange={e => setTitle(e.target.value)} required maxLength={240} placeholder="What must this board meet?" /></label>
      <label>Category<input className={field} value={category} onChange={e => setCategory(e.target.value)} list="board-review-categories" required maxLength={80} placeholder="Choose or type a category" /></label>
      <datalist id="board-review-categories">{choices.map(c => <option key={c} value={c} />)}</datalist>
      {numeric && <div className="grid grid-cols-2 gap-2">
        {([['value','Measured value'],['uncertainty','Uncertainty ±'],['min','Minimum allowed'],['max','Maximum allowed'],['unit','Unit']] as const).map(([k,label]) =>
          <label key={k}>{label}<input className={field} value={inputs[k]} maxLength={k === 'unit' ? 20 : 60}
            onChange={e => setInputs({ ...inputs, [k]: e.target.value })} /></label>)}
      </div>}
      {numeric && <>
        <p className="text-muted">Enter the limits for this board. You can save them before measuring. A result needs a reading and at least one limit.</p>
        <label className="board-check-exclude"><input type="checkbox" checked={excluded} onChange={e => setExcluded(e.target.checked)} /> Not applicable to this board</label>
      </>}
      <label>Evidence or note<textarea className={field} rows={2} maxLength={4000} value={note} onChange={e => setNote(e.target.value)} placeholder="Measurement, test conditions or drawing reference" /></label>
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2"><button className="btn" type="submit">Save check</button><button className="btn" type="button" onClick={onClose}>Cancel</button></div>
    </form>
  </dialog>;
}

type CalculatorResult = { current: Measurement | null; checkId: string };

export function BoardChecklist({ current, checkId }: CalculatorResult) {
  const library = useBoardReviews();
  const [choosingClass, setChoosingClass] = useState(false);
  if (!library.active || choosingClass) return <Panel title="Board checklist" allowInvalid>
    <div className="board-checklist">
      <h3 className="font-semibold">Choose a review class</h3>
      <p className="text-muted">Start with the checks for your board’s stage. You can edit the checklist and set your own limits.</p>
      <div className="grid gap-3 sm:grid-cols-2">{reviewClasses.map(name =>
        <div key={name} className="grid content-start gap-1">
          <button type="button" className="btn justify-self-start" onClick={() => { library.create(newChecklist(name)); setChoosingClass(false); }}>Start {name.toLowerCase()} review</button>
          <p>{name === 'Prototype' ? '36 schematic and 36 layout checks, plus 12 checks for fabrication and first boards.' : '100 schematic and 100 layout checks, plus 22 checks for fabrication, inspection and bring-up.'}</p>
        </div>)}</div>
      {library.active && <div><button className="btn" onClick={() => setChoosingClass(false)}>Back to current review</button></div>}
    </div>
  </Panel>;
  return <ActiveChecklist key={library.active.id} current={current} checkId={checkId} library={library} onNewBoard={() => setChoosingClass(true)} />;
}

function ActiveChecklist({ current, checkId, library, onNewBoard }: CalculatorResult & {
  library: ReturnType<typeof useBoardReviews>; onNewBoard: () => void;
}) {
  const state = library.active!;
  const { change } = library;
  const [editor, setEditor] = useState<{ item?: CheckItem; numeric: boolean; seed?: Measurement } | null>(null);
  const [embed, setEmbed] = useState(false);
  const [filter, setFilter] = useState(state.board.detailedDesign ? 'Schematic' : '');
  const [topicFilter, setTopicFilter] = useState('');
  const [revisionName, setRevisionName] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const board = state.board;
  const matchingCheck = checkId ? board.items.find(item => item.id === checkId && item.kind === 'numeric') : undefined;
  const { status, counts } = summarize(board.items);
  const byCategory = groupedChecks(board);
  const groups = [...byCategory.keys()];
  const activeCategory = groups.includes(filter) ? filter : '';
  const selectedItems = byCategory.get(activeCategory) ?? [];
  const topics = board.detailedDesign && selectedItems.some(item => topicTitle(item))
    ? [...new Set(selectedItems.map(item => topicTitle(item) || 'Other checks'))] : [];
  const activeTopic = topics.includes(topicFilter) ? topicFilter : '';
  const date = () => new Date().toISOString().slice(0, 10) + ' UTC';
  function saveItem(item: CheckItem) {
    change(b => {
      if (!editor?.item) return { ...b, items: [...b.items, item] };
      const items = b.items.map(old => {
        if (old.id !== item.id) return old;
        // An evidence edit preserves even a decision made in another tab while the editor was open.
        if (old.kind === 'manual' && item.kind === 'manual' && old.title === item.title) return { ...item, status: old.status };
        return item;
      });
      return { ...b, items };
    });
    if (activeCategory && item.category !== activeCategory) { setFilter(item.category); setTopicFilter(''); }
    else if (activeTopic && (topicTitle(item) || 'Other checks') !== activeTopic) setTopicFilter('');
    setEditor(null);
  }
  function download() {
    const name = [board.board, board.revision].filter(Boolean).join('-').replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(0, 100) || 'board';
    downloadBlob(new Blob([checklistHtml(board, true, date())], { type: 'text/html;charset=utf-8' }), name + '-checklist.html');
  }

  return <Panel title="Board checklist" allowInvalid>
    <div className="board-checklist">
      <div className="flex flex-wrap items-end gap-2">
        <label className="max-w-full">Saved reviews<select className={field} value={state.id} onChange={e => library.select(e.target.value)}>
          {library.entries.map(({ id, board: b }, i) => <option key={id} value={id}>{i + 1}. {b.board.trim() || 'Untitled board'}{b.revision.trim() && ' · ' + b.revision.trim()}</option>)}
        </select></label>
        <button className="btn" onClick={onNewBoard}>New board</button>
        <button className="btn" aria-expanded={revisionName !== null} onClick={() => setRevisionName('')}>New revision</button>
      </div>
      {revisionName !== null && <form className="grid gap-2" onSubmit={e => {
        e.preventDefault();
        const source = library.currentBoard();
        if (source && revisionName.trim() && revisionName.trim() !== source.revision.trim()) library.create(newRevision(source, revisionName));
      }}>
        <label className="max-w-xs">New revision name<input autoFocus required maxLength={60} className={field} value={revisionName} onChange={e => setRevisionName(e.target.value)} /></label>
        <p className="text-muted">Copy this board’s checks, units and limits. Measurements, evidence notes and decisions start fresh.</p>
        <div className="flex gap-2"><button className="btn" disabled={!revisionName.trim() || revisionName.trim() === board.revision.trim()}>Create revision</button>
          <button type="button" className="btn" onClick={() => setRevisionName(null)}>Cancel</button></div>
      </form>}
      <div className="board-check-head">
        <label>Board name<input className={field} value={board.board} maxLength={160} placeholder="Board name" onChange={e => change(b => ({ ...b, board: e.target.value }))} /></label>
        <label>Revision<input className={field} value={board.revision} maxLength={60} placeholder="e.g. Rev B" onChange={e => change(b => ({ ...b, revision: e.target.value }))} /></label>
        <div className="board-check-summary" role="status"><strong>{status}</strong><div><span data-result="Pass">{counts.Pass} passed</span> · <span data-result="Fail">{counts.Fail} failed</span> · <span data-result="Pending">{counts.Pending} pending</span> · <span data-result="N/A">{counts['N/A']} N/A</span></div></div>
      </div>
      <p className="text-muted">{state.saved ? 'Your checklist is saved in this browser as you edit.' : 'Browser storage is unavailable or unreadable. Export this checklist before leaving.'} Choose a result for each review item or add a measurement with its limits.</p>
      <div className="flex flex-wrap gap-2">
        {board.reviewClass && <span className="self-center font-semibold">{board.reviewClass} review</span>}
        {board.reviewClass === 'Prototype' && <button className="btn" onClick={() => change(moveToProduction)}>Move to Production</button>}
        <button className="btn" onClick={() => setEditor({ numeric: false })}>Add checklist item</button>
        <button className="btn" onClick={() => setEditor({ numeric: true, seed: current ?? undefined })}>{current ? 'Add current numeric result' : 'Add numeric check'}</button>
        {current && matchingCheck?.kind === 'numeric' && <button className="btn" onClick={() => {
          setFilter(matchingCheck.category); setTopicFilter(topicTitle(matchingCheck));
          setEditor({ numeric: true, item: { ...matchingCheck, measurement: current } });
        }}>Review result for existing check</button>}
      </div>
      {board.templateVersion === undefined && <div><button className="btn" onClick={() => change(expandChecklist)}>Add expanded review checks</button></div>}
      {board.templateVersion === 3 && !board.detailedDesign && <div><button className="btn" onClick={() => { change(addDesignChecks); setFilter('Schematic'); }}>Add detailed design checks</button></div>}
      {groups.length > 1 && <label className="max-w-xs">{board.templateVersion === 3 ? 'Show stage' : 'Show category'}<select className={field} value={activeCategory} onChange={e => { setFilter(e.target.value); setTopicFilter(''); }}>
        <option value="">{board.templateVersion === 3 ? 'All stages' : 'All categories'}</option>{groups.map(c => <option key={c}>{c}</option>)}
      </select></label>}
      {topics.length > 0 && <label className="max-w-xs">Review topic<select className={field} value={activeTopic} onChange={e => setTopicFilter(e.target.value)}>
        <option value="">All topics</option>{topics.map(topic => <option key={topic}>{topic}</option>)}
      </select></label>}
      {groups.filter(c => !activeCategory || c === activeCategory).map(category => {
        const items = byCategory.get(category)!;
        const stage = summarize(items);
        return <section key={category} aria-label={category} className="board-check-group">
        <h3>{category} <small className="font-normal text-muted">· {items.length - stage.counts.Pending} of {items.length} reviewed{board.templateVersion === 3 && ' · ' + stage.status}</small></h3>
        {items.filter(item => !activeTopic || (topicTitle(item) || 'Other checks') === activeTopic).map((item, index, visible) => {
          const topic = board.detailedDesign ? topicTitle(item) : '';
          const startTopic = index === 0 || topicTitle(visible[index - 1]) !== topic;
          const result = outcome(item);
          const calculator = checkCalculators.get(item.id);
          return <Fragment key={item.id}>
          {board.detailedDesign && startTopic && (topic || index > 0) && <h4 className="px-2 pt-3 pb-1 font-semibold">{topic || 'Other checks'}</h4>}
          <div className="board-check-row" data-result={result}>
          <div className="min-w-0"><strong>{item.title}</strong>
            {calculator && <p><Link to={calculator[0]}>{calculator[1]}</Link></p>}
            {item.kind === 'numeric' && <p>{measurementText(item.measurement)}</p>}
            {item.note && <p className="whitespace-pre-wrap">{item.note}</p>}
          </div>
          <div className="board-check-actions">
            {item.kind === 'manual' ? <select className={field} aria-label={'Result for ' + item.title} value={item.status}
              onChange={e => change(b => ({ ...b, items: b.items.map(old => old.id === item.id && old.kind === 'manual' ? { ...old, status: e.target.value as Outcome } : old) }))}>
              {outcomes.map(value => <option data-result={value} key={value}>{value}</option>)}</select> : <strong className="board-check-result">{result}</strong>}
            <button type="button" className="btn" aria-label={'Edit ' + item.title} onClick={() => setEditor({ item, numeric: item.kind === 'numeric' })}>Edit</button>
            <button type="button" className="btn" aria-label={'Remove ' + item.title} onClick={() => {
              if (window.confirm('Remove this requirement from the board checklist?')) change(b => ({ ...b, items: b.items.filter(old => old.id !== item.id) }));
            }}>Remove</button>
          </div>
        </div></Fragment>;
        })}
      </section>;
      })}
      {!groups.length && <p>No requirements yet. Add the first check for this board.</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={download}>Download HTML report</button>
        <button className="btn" aria-expanded={embed} onClick={() => setEmbed(!embed)}>Embed on a website</button>
      </div>
      {embed && <div className="grid gap-2"><label>HTML snapshot<textarea className={field} rows={4} readOnly value={checklistHtml(board, false, date())} onFocus={e => e.target.select()} /></label>
        <p>This snapshot includes all categories. Paste the HTML into your site and export again after changing the review.</p>
        <div><button className="btn" onClick={async () => {
          try { await navigator.clipboard.writeText(checklistHtml(board, false, date())); setNotice('HTML copied.'); }
          catch { setNotice('Select the HTML snapshot and copy it manually.'); }
        }}>Copy HTML</button></div></div>}
      {notice && <p role="status">{notice}</p>}
    </div>
    {editor && <CheckEditor initial={editor.item} numeric={editor.numeric} seed={editor.seed} choices={[...new Set([...templateCategories(board), ...groups])]} onClose={() => setEditor(null)} onSave={saveItem} />}
  </Panel>;
}
