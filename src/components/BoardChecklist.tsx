import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Panel } from './ui';
import { categories, checklistHtml, expandChecklist, validMeasurement, measurementText, moveToProduction, newChecklist, outcome, outcomes, readChecklist, reviewClasses, summarize, type BoardChecklist as Board, type CheckItem, type Measurement, type Outcome, type ReviewClass } from '../lib/boardChecklist';
import { parseNumericInput } from '../lib/numericInput';
import { downloadBlob } from '../lib/resultImage';

const key = 'pcbplanner-board-checklist-v1';
const field = 'rounded border border-line bg-sheet px-2 py-1 text-ink min-w-0';
const blankMeasurement = { value: '', uncertainty: '', min: '', max: '', unit: '' };

function loadBoard() {
  try {
    const raw = localStorage.getItem(key);
    return { board: readChecklist(raw), saved: true, started: raw !== null };
  } catch {
    return { board: newChecklist(), saved: false, started: false };
  }
}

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

export function BoardChecklist({ current }: { current: Measurement | null }) {
  const [state, setState] = useState(loadBoard);
  const latest = useRef(state);
  const [editor, setEditor] = useState<{ item?: CheckItem; numeric: boolean; seed?: Measurement } | null>(null);
  const [embed, setEmbed] = useState(false);
  const [filter, setFilter] = useState('');
  const [choosingClass, setChoosingClass] = useState(false);
  const [notice, setNotice] = useState('');
  const board = state.board;
  const { status, counts } = summarize(board.items);
  const groups = [...new Set(board.items.map(item => item.category))];
  const activeCategory = groups.includes(filter) ? filter : '';
  const date = () => new Date().toISOString().slice(0, 10) + ' UTC';
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.storageArea !== localStorage || (event.key !== key && event.key !== null)) return;
      const next = loadBoard(); latest.current = next; setState(next);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function change(update: (previous: Board) => Board) {
    let previous = latest.current.board;
    let saved = true;
    try {
      if (latest.current.saved) previous = readChecklist(localStorage.getItem(key));
    } catch { saved = false; }
    const next = update(previous);
    try { if (saved) localStorage.setItem(key, JSON.stringify(next)); } catch { saved = false; }
    latest.current = { board: next, saved, started: true }; setState(latest.current); setNotice('');
  }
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
    if (activeCategory) setFilter(item.category);
    setEditor(null);
  }
  function download() {
    const name = [board.board, board.revision].filter(Boolean).join('-').replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(0, 100) || 'board';
    downloadBlob(new Blob([checklistHtml(board, true, date())], { type: 'text/html;charset=utf-8' }), name + '-checklist.html');
  }

  function startReview(reviewClass: ReviewClass) {
    if (latest.current.started && !window.confirm('Replace the current checklist with a new ' + reviewClass + ' review? Cancel to keep or export the current review.')) return;
    change(() => newChecklist(reviewClass));
    setChoosingClass(false); setEditor(null); setEmbed(false); setFilter('');
  }

  if (!state.started || choosingClass) return <Panel title="Board checklist" allowInvalid>
    <div className="board-checklist">
      <h3 className="font-semibold">Choose a review class</h3>
      <p className="text-muted">Start with the checks for your board’s stage. You can edit the checklist and set your own limits.</p>
      <div className="grid gap-3 sm:grid-cols-2">{reviewClasses.map(name =>
        <div key={name} className="grid content-start gap-1">
          <button type="button" className="btn justify-self-start" onClick={() => startReview(name)}>Start {name.toLowerCase()} review</button>
          <p>{name === 'Prototype' ? '18 checks for bench bring-up, first measurements and artwork review.' : '42 checks covering bring-up, assembly variants, thermal testing and release files.'}</p>
        </div>)}</div>
      {state.started && <div><button className="btn" onClick={() => setChoosingClass(false)}>Back to current review</button></div>}
    </div>
  </Panel>;

  return <Panel title="Board checklist" allowInvalid>
    <div className="board-checklist">
      <div className="board-check-head">
        <label>Board name<input className={field} value={board.board} maxLength={160} placeholder="Board name" onChange={e => change(b => ({ ...b, board: e.target.value }))} /></label>
        <label>Revision<input className={field} value={board.revision} maxLength={60} placeholder="e.g. Rev B" onChange={e => change(b => ({ ...b, revision: e.target.value }))} /></label>
        <div className="board-check-summary" role="status"><strong>{status}</strong><span>{counts.Pass} passed · {counts.Fail} failed · {counts.Pending} pending · {counts['N/A']} N/A</span></div>
      </div>
      <p className="text-muted">{state.saved ? 'Your checklist is saved in this browser as you edit.' : 'Browser storage is unavailable or unreadable. Export this checklist before leaving.'} Choose a result for each review item or add a measurement with its limits.</p>
      <div className="flex flex-wrap gap-2">
        {board.reviewClass && <span className="self-center font-semibold">{board.reviewClass} review</span>}
        {board.reviewClass === 'Prototype' && <button className="btn" onClick={() => change(moveToProduction)}>Move to Production</button>}
        <button className="btn" onClick={() => setChoosingClass(true)}>New checklist</button>
        <button className="btn" onClick={() => setEditor({ numeric: false })}>Add checklist item</button>
        <button className="btn" onClick={() => setEditor({ numeric: true, seed: current ?? undefined })}>{current ? 'Add current numeric result' : 'Add numeric check'}</button>
      </div>
      {board.templateVersion !== 2 && <div><button className="btn" onClick={() => change(expandChecklist)}>Add expanded review checks</button></div>}
      {groups.length > 1 && <label className="max-w-xs">Show category<select className={field} value={activeCategory} onChange={e => setFilter(e.target.value)}>
        <option value="">All categories</option>{groups.map(c => <option key={c}>{c}</option>)}
      </select></label>}
      {groups.filter(c => !activeCategory || c === activeCategory).map(category => {
        const items = board.items.filter(item => item.category === category);
        const pending = summarize(items).counts.Pending;
        return <section key={category} aria-label={category} className="board-check-group">
        <h3>{category} <small className="font-normal text-muted">· {items.length - pending} of {items.length} reviewed</small></h3>
        {items.map(item => <div key={item.id} className="board-check-row">
          <div className="min-w-0"><strong>{item.title}</strong>
            {item.kind === 'numeric' && <p>{measurementText(item.measurement)}</p>}
            {item.note && <p className="whitespace-pre-wrap">{item.note}</p>}
          </div>
          <div className="board-check-actions">
            {item.kind === 'manual' ? <select className={field} aria-label={'Result for ' + item.title} value={item.status}
              onChange={e => change(b => ({ ...b, items: b.items.map(old => old.id === item.id && old.kind === 'manual' ? { ...old, status: e.target.value as Outcome } : old) }))}>
              {outcomes.map(value => <option key={value}>{value}</option>)}</select> : <strong className="board-check-result" data-result={outcome(item)}>{outcome(item)}</strong>}
            <button type="button" className="btn" aria-label={'Edit ' + item.title} onClick={() => setEditor({ item, numeric: item.kind === 'numeric' })}>Edit</button>
            <button type="button" className="btn" aria-label={'Remove ' + item.title} onClick={() => {
              if (window.confirm('Remove this requirement from the board checklist?')) change(b => ({ ...b, items: b.items.filter(old => old.id !== item.id) }));
            }}>Remove</button>
          </div>
        </div>)}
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
    {editor && <CheckEditor initial={editor.item} numeric={editor.numeric} seed={editor.seed} choices={[...new Set([...categories, ...groups])]} onClose={() => setEditor(null)} onSave={saveItem} />}
  </Panel>;
}
