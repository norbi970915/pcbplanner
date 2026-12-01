import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { stackupGroup } from '../components/StackupPicker';
import { LAYER_COLOR } from '../components/layerColors';
import { StackPreview } from '../components/StackPreview';
import { ToolPage } from '../components/ToolPage';
import { Check, Notes, NumField, Panel, Section, Segmented } from '../components/ui';
import type { DesignResult } from '../lib/design';
import { runPooled } from '../lib/solverClient';
import { toAltium, toEagleDru, toKicad, zip } from '../lib/stackupExport';
import { addRegion, constructionOf, impedanceQuery, insertRegionLayer, layerRegionNames, regionStackup, removeRegionLayer, setRegionLayer, stackupIssues, stackupRegions, updateStackupLayer } from '../lib/stackupRegions';
import { isStackup, parseStackupFile, serialiseStackup } from '../lib/stackupFile';
import { kicadStackup } from '../lib/kicadImport';
import { readKicadFile, saveImportedStackup } from '../lib/kicadImportClient';
import { boardThickness, copperCount, DEFAULT_DF, shortName, geometryForLayer, MASK_DF, newId, createStackup, totalThickness, type Layer, type LayerKind, type Stackup } from '../lib/stackups';
import { fmt, fromMm, MM_PER_OZ, plain, toMm } from '../lib/units';
import { useSettings } from '../state/settings';
import { useFieldInteraction } from '../state/fieldInteraction';
import { useTrackedState } from '../state/useTrackedState';
import { useSyncedText } from '../state/useNumericText';
import { parseNumericInput } from '../lib/numericInput';
import { stackupStore, useStackups } from '../state/stackupStore';

const TYPE_LABEL: Record<LayerKind, string> = { mask: 'Solder Mask', copper: 'Signal', dielectric: 'Dielectric', coverlay: 'Coverlay film', adhesive: 'Adhesive' };
const COLOR = LAYER_COLOR;
const SESSION = 'pcbplanner:stackup-manager:';
const readSession = (key: string) => {
  try { return sessionStorage.getItem(SESSION + key); } catch { return null; }
};
const writeSession = (key: string, value: string) => {
  try { sessionStorage.setItem(SESSION + key, value); } catch { /* storage unavailable */ }
};
const clearSession = (key: string) => {
  try { sessionStorage.removeItem(SESSION + key); } catch { /* storage unavailable */ }
};
function readDraft(current: Stackup): Stackup {
  try {
    const saved = JSON.parse(readSession(`draft:${current.id}`) || 'null');
    return saved?.id === current.id && isStackup(saved) ? saved as Stackup : current;
  } catch { return current; }
}
/** Altium's default layer colours for the outer copper; inner layers use the copper colour. */
const layerSwatch = (l: Layer, i: number, all: Layer[]) => {
  if (l.kind !== 'copper') return COLOR[l.kind];
  const coppers = all.filter((x) => x.kind === 'copper');
  if (coppers[0] === l) return '#ff0000';
  if (coppers[coppers.length - 1] === l) return '#0000ff';
  return i % 2 ? '#bcbc4e' : '#6e9a3c';
};

/** Numeric cell; only values above `min` (or at least `min` when `inclusive`) are accepted. */
function Num({ value, onChange, width = 70, disabled, min = 0, inclusive = false, label, digits = 5 }: { value: number; onChange: (v: number) => void; width?: number; disabled?: boolean; min?: number; inclusive?: boolean; label?: string; digits?: number }) {
  const { text, setText, emit } = useSyncedText(value, v => Number.isFinite(v) ? plain(v, digits) : '');
  const n = parseNumericInput(text);
  const valid = (v: number | null): v is number => v !== null && Number.isFinite(v) && (inclusive ? v >= min : v > min) && v < 1000;
  return (
    <input
      className="fld text-right"
      style={{ width }}
      inputMode="decimal"
      value={text}
      disabled={disabled}
      aria-label={label}
      aria-invalid={!valid(n)}
      data-uncommitted-input={!valid(n) || undefined}
      onChange={(e) => {
        setText(e.target.value);
        const v = parseNumericInput(e.target.value);
        if (valid(v)) { emit(v); onChange(v); }
      }}
    />
  );
}
function download(name: string, data: string | Uint8Array, type: string) {
  const blob = new Blob([typeof data === 'string' ? data : (data as BlobPart)], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function StackupTool() {
  const stackups = useStackups();
  const [params] = useSearchParams();
  const selected = readSession('selected');
  const id = params.get('id') ?? (stackups.some(s=>s.id===selected)?selected:stackups[0]?.id);
  const current = params.has('new') ? undefined : stackups.find(s=>s.id===id);
  return current ? <StackupEditor current={current} stackups={stackups} /> : <NewStackup missing={!!id && !params.has('new')} />;
}
function NewStackup({ missing }: { missing: boolean }) {
  return <ToolPage title="Layer Stack Manager" description="Create or import your own physical layer stack. Enter the materials and pressed thicknesses for your board." status="Your stackup, your inputs">
    <NewStackupForm missing={missing} />
  </ToolPage>;
}

function NewStackupForm({ missing }: { missing: boolean }) {
  const [, setParams] = useSearchParams();
  const [n, setN] = useState(4);
  const [thickness, setThickness] = useState(1.6);
  const [er, setEr] = useState(4);
  const [error, setError] = useState('');
  const { issues } = useFieldInteraction();
  const fileRef = useRef<HTMLInputElement>(null);
  const open = (stack: Stackup) => {
    stackupStore.save(stack);
    setParams({ id: stack.id }, { replace: true });
  };
  return <Panel title="Create or import a stackup" allowInvalid>
    <div className="prose-doc px-4 py-3 space-y-3">
      {missing && <p role="status">This stackup is unavailable. Removed built-in constructions cannot be restored. Import your own file or create a new stackup.</p>}
      <p>Enter the board geometry you want to model. New stacks divide the dielectric spacing equally; edit every layer to match your actual construction before using impedance results.</p>
      <NumField label="Copper layers" value={n} onChange={setN} min={2} max={32} integer allowZero />
      <NumField label="Board thickness" value={thickness} onChange={setThickness} unit="mm" />
      <NumField label="Initial dielectric Dk" value={er} onChange={setEr} min={1} allowZero />
      <button className="btn btn-primary" disabled={issues.length > 0} onClick={() => {
        try {
          open(createStackup(n, thickness, er));
          setError('');
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Check the construction.');
        }
      }}>Create my stackup</button>{' '}
      <button className="btn" onClick={()=>fileRef.current?.click()}>Import stackup</button>
      <input ref={fileRef} type="file" className="hidden" aria-label="Import stackup" accept=".json,.kicad_pcb,.stackupx,.dru" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{const {importStackupFile}=await import('../lib/stackupImport');open(await importStackupFile(file));setError('');}catch(e){setError(e instanceof Error?e.message:'Could not read this stackup.');}}}/>
      <p>Supported: KiCad physical stackup (.kicad_pcb), Altium layer stack (.stackupx), Fusion/EAGLE layer rules (.dru) and PCBPlanner JSON. DRU files omit Dk/Df; enter those values after import.</p>
      {error&&<p role="alert">{error}</p>}
    </div>
  </Panel>;
}

function StackupEditor({ current, stackups }: { current: Stackup; stackups: Stackup[] }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { unit } = useSettings();
  const [draft, setDraft, replaceDraft] = useTrackedState<Stackup>('stackup-draft', () => readDraft(current));
  useEffect(() => {
    replaceDraft(readDraft(current));
  }, [current, replaceDraft]);
  useEffect(() => { writeSession('selected', current.id); }, [current.id]);
  useEffect(() => {
    if (draft.id !== current.id) return;
    const key = `draft:${current.id}`;
    if (JSON.stringify(draft) === JSON.stringify(current)) clearSession(key);
    else writeSession(key, JSON.stringify(draft));
  }, [current, draft]);
  const queryRegion = params.get('region');
  const [rawRegionId, setRawRegionId] = useState(queryRegion ?? readSession('region:'+current.id) ?? '');
  useEffect(()=>setRawRegionId(queryRegion ?? readSession('region:'+current.id) ?? ''),[current.id,queryRegion]);
  const regionId = draft.regions?.find(r=>r.id===rawRegionId)?.id ?? draft.regions?.[0]?.id;
  const active = useMemo(()=>regionStackup(draft,regionId),[draft,regionId]);
  const region = draft.regions?.find(r=>r.id===regionId);
  const issues = useMemo(()=>[...stackupIssues(draft),...draft.layers.filter(l=>l.kind!=='copper'&&(!Number.isFinite(l.er)||(l.er??0)<1)).map(l=>l.name+': enter Dk before calculations or export.')],[draft]);
  const fileRef = useRef<HTMLInputElement>(null);
  const selectRegion = (id:string) => {setRawRegionId(id);setSel(null);writeSession('region:'+draft.id,id);setParams({id:draft.id,region:id},{replace:true});};
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(current), [draft, current]);
  const [tab, setTab] = useState<'stackup' | 'impedance'>(() => readSession('tab') === 'impedance' ? 'impedance' : 'stackup');
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { writeSession('tab', tab); }, [tab]);
  const setId = (v: string, region?: string) => {setSel(null);setParams({id:v,...(region?{region}:{})},{replace:true});};

  const update = (i:number,patch:Partial<Layer>) => setDraft(d=>updateStackupLayer(d,active.layers[i].id,patch));
  const selIdx = active.layers.findIndex(l=>l.id===sel);
  const move = (dir:-1|1) => setDraft(d=> {
    const neighbor=active.layers[selIdx+dir];
    if(!sel || !neighbor)return d;
    const layers=[...d.layers], i=layers.findIndex(l=>l.id===sel), j=layers.findIndex(l=>l.id===neighbor.id);
    [layers[i],layers[j]]=[layers[j],layers[i]];
    return {...d,layers};
  });
  const insert = (kind:LayerKind) => setDraft(d=> {
    const l:Layer = kind==='copper' ? {id:newId(),kind,name:'Copper layer',t:0.018,role:'signal'}
      : kind==='coverlay' ? {id:newId(),kind,name:'Coverlay film',t:0.025,er:4,df:DEFAULT_DF}
      : kind==='adhesive' ? {id:newId(),kind,name:'Adhesive',t:0.025,er:4,df:DEFAULT_DF}
      : kind==='mask' ? {id:newId(),kind,name:'Solder mask',t:0.0305,er:3.8,df:MASK_DF}
      : constructionOf(active)==='flex' ? {id:newId(),kind,name:'Flex dielectric',t:0.05,er:4,df:DEFAULT_DF}
      : {id:newId(),kind,name:'Prepreg',t:0.1,er:4.2,df:DEFAULT_DF,material:'FR-4'};
    return insertRegionLayer(d,regionId,sel,l);
  });
  const remove = () => {if(sel)setDraft(d=>removeRegionLayer(d,regionId,sel));setSel(null);};
  const addLinkedRegion = () => {
    const id=newId();
    setDraft(d=>addRegion(d,{id,name:'New flex region',kind:'flex'},regionId));
    selectRegion(id);
  };

  const saveCopy = () => {
    const copy: Stackup = { ...draft, id: `custom-${Date.now().toString(36)}`, name: `${draft.name} (copy)`, label: undefined, builtin: false };
    stackupStore.save(copy);
    setId(copy.id,regionId);
  };

  const openInImpedance = (layerId: string) => {
    const g = geometryForLayer(active, layerId);
    if (!g) return;
    const q = impedanceQuery(g);
    navigate(`/impedance?${q.toString()}`);
  };

  // ---- impedance tab: widths for common targets on every signal layer ----
  const [targets, setTargets] = useTrackedState('stackup-targets', () => {
    try {
      const saved = JSON.parse(readSession('targets') || 'null');
      if (saved && [saved.se, saved.diff, saved.s].every((v) => typeof v === 'number' && Number.isFinite(v))) return saved as { se: number; diff: number; s: number };
    } catch { /* use defaults */ }
    return { se: 50, diff: 100, s: 0.127 };
  });
  useEffect(() => { writeSession('targets', JSON.stringify(targets)); }, [targets]);
  const [imp, setImp] = useState<Record<string, { se?: DesignResult | string; diff?: DesignResult | string }>>({});
  const impKey = JSON.stringify([active.layers,regionId,targets]);
  useEffect(() => {
    if (tab !== 'impedance') return;
    let alive = true;
    setImp({});
    const sig = active.layers.filter((l) => l.kind === 'copper' && l.role !== 'plane');
    for (const l of sig) {
      const sg = geometryForLayer(active, l.id);
      if (!sg) continue;
      const base = { sg, etch: 0.0127, accuracy: 'normal' as const };
      runPooled({ type: 'design', req: { ...base, kind: 'se', target: targets.se } }).then(
        (r) => alive && setImp((m) => ({ ...m, [l.id]: { ...m[l.id], se: r.ok && r.design ? r.design : r.ok ? '—' : r.error } })),
      );
      runPooled({ type: 'design', req: { ...base, kind: 'diff', target: targets.diff, rule: { mode: 'fixed', s: targets.s, ratio: 1, minS: 0 } } }).then(
        (r) => alive && setImp((m) => ({ ...m, [l.id]: { ...m[l.id], diff: r.ok && r.design ? r.design : r.ok ? '—' : r.error } })),
      );
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, impKey]);

  // ---- export ----
  const [exportMsg, setExportMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const runExport = (kind: 'kicad' | 'altium' | 'fusion' | 'json') => {
    try {
      if (kind === 'json') {
        const name = draft.name.replace(/[^A-Za-z0-9._-]+/g,'_')+'.stackup.json';
        download(name,serialiseStackup(draft),'application/json');
        setExportMsg({text:'Saved the complete construction, shared layers and all regions.'});
      } else if (kind === 'kicad') {
        const files = toKicad(active);
        const base = files[0].name.replace(/\.kicad_pcb$/, '');
        download(`${base}_kicad_stackup.zip`, zip(files), 'application/zip');
        setExportMsg({ text: `Saved ${base}_kicad_stackup.zip: unzip it, then in your board use Board Setup → Import Settings from Another Board → select ${base}.kicad_pcb → tick “Board layers and physical stackup”.` });
      } else if (kind === 'altium') {
        const f = toAltium(active);
        download(f.name, f.content, 'application/xml');
        setExportMsg({ text: `Saved ${f.name}: in Altium open the Layer Stack Manager → File → Load Stackup from File.` });
      } else {
        const f = toEagleDru(active);
        download(f.name, f.content, 'text/plain');
        setExportMsg({ text: `Saved ${f.name}: in Fusion open Design Rules → File → Load. Then enter Dk/Df in the Layer Stack Manager (DRU files carry thicknesses only).` });
      }
    } catch (e) {
      setExportMsg({ text: e instanceof Error ? e.message : String(e), error: true });
    }
  };

  const importFile = async (file:File) => {
    try {
      if(file.size>1000000)throw new Error('Stackup file is too large (maximum 1 MB).');
      const imported=parseStackupFile(await file.text());
      const copy={...imported,id:'custom-'+newId(),construction:constructionOf(imported)};
      stackupStore.save(copy);setId(copy.id);
      setExportMsg({text:'Imported the complete construction and its linked regions as a new stackup.'});
    } catch(error) {setExportMsg({text:error instanceof Error?error.message:'Could not import this stackup.',error:true});}
  };
  const kicadRef = useRef<HTMLInputElement>(null);
  const [kicadBusy, setKicadBusy] = useState(false);
  const importKicad = async (file: File) => {
    setKicadBusy(true);
    try {
      const board = await readKicadFile(file);
      const r = kicadStackup(board, { name: file.name.replace(/\.kicad_pcb$/i, '') + ' (KiCad)' });
      if (!r) throw new Error(`${file.name} has no physical stackup (KiCad ${board.kicad} file). Open it in KiCad 6 or later, check Board Setup → Physical Stackup and save, or enter the layers here by hand.`);
      setId(saveImportedStackup(r.stackup));
      const planes = r.stackup.layers.filter(l => l.kind === 'copper' && l.role === 'plane').map(l => l.name);
      setExportMsg({ text: `Imported ${copperCount(r.stackup)} copper layers from ${file.name} as a new stackup. ${planes.length ? `Planes found from the zones: ${planes.join(', ')}.` : 'No plane layers were found: set the copper roles.'} Check the roles and materials.${r.notes.length ? ' ' + r.notes.map(n => n.text).join(' ') : ''}` });
    } catch (error) { setExportMsg({ text: error instanceof Error ? error.message : 'Could not read this KiCad board.', error: true }); }
    finally { setKicadBusy(false); }
  };
  const cadUnsupported = active.layers.some(l=>l.kind==='coverlay'||l.kind==='adhesive');
  const L = (mm: number) => fmt(fromMm(mm, unit), 4);
  const total = totalThickness(active);
  const board = boardThickness(active);
  const groups = [...new Set(stackups.map(stackupGroup))];
  const readOnly = !!draft.builtin;

  const properties = (
    <>
      <Section title="Stackup"><button className="btn mb-2" onClick={()=>setParams({new:"1"})}>New / Import stackup</button>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <label className="text-muted" htmlFor="lsm-s">
            My stackups
          </label>
          <select id="lsm-s" className="fld w-[176px]" value={draft.id} onChange={(e) => setId(e.target.value)}>
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {stackups
                  .filter((s) => stackupGroup(s) === g)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {shortName(s)}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <label className="text-muted" htmlFor="lsm-n">
            Name
          </label>
          <input id="lsm-n" className="fld w-[176px]" value={draft.name} disabled={readOnly} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </div>
        <div className="flex flex-wrap justify-end gap-1 pt-0.5">
          <button className="btn" onClick={saveCopy} disabled={issues.length>0}>
            Save as Copy
          </button>
          {!readOnly && (
            <>
              <button className="btn btn-primary" disabled={!dirty || issues.length>0} onClick={() => stackupStore.save(draft)}>
                Save
              </button>
              <button
                className="btn"
                onClick={() => {
                  stackupStore.remove(draft.id);
                  setParams({new:'1'},{replace:true});
                }}
              >
                Delete
              </button>
            </>
          )}
        </div>
        {readOnly && <p className="text-faint">Library stackup: edits are temporary until you save a copy. {draft.note}</p>}
      </Section>
      <Section title="Regions">
        {draft.regions?.length ? <>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><label htmlFor="lsm-region" className="text-muted">Active region</label>
            <select id="lsm-region" className="fld w-[176px]" value={regionId} onChange={e=>selectRegion(e.target.value)}>{draft.regions.map(r=><option key={r.id} value={r.id}>{r.name} ({r.kind})</option>)}</select></div>
          {region && <>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><label htmlFor="lsm-region-name" className="text-muted">Region name</label><input id="lsm-region-name" className="fld w-[176px]" value={region.name} onChange={e=>setDraft({...draft,regions:draft.regions?.map(r=>r.id===regionId?{...r,name:e.target.value}:r)})} /></div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><label htmlFor="lsm-region-kind" className="text-muted">Region type</label><select id="lsm-region-kind" className="fld w-[176px]" value={region.kind} onChange={e=>setDraft({...draft,regions:draft.regions?.map(r=>r.id===regionId?{...r,kind:e.target.value as 'rigid'|'flex'}:r)})}><option value="rigid">Rigid</option><option value="flex">Flex</option></select></div>
          </>}
          <details className="mt-2"><summary className="cursor-pointer text-muted">Region layer membership</summary>
            <div className="space-y-1 pt-2">{draft.layers.map(l=><Check key={l.id} label={l.name+' ('+TYPE_LABEL[l.kind]+')'} checked={!!region?.layerIds.includes(l.id)} onChange={included=>setDraft(d=>setRegionLayer(d,regionId!,l.id,included))} />)}</div>
          </details>
        </> : <p className="text-faint">Single rigid stack. Add a linked region to reuse copper and dielectric layers.</p>}
        <div className="flex flex-wrap justify-end gap-1 pt-2"><button className="btn" onClick={addLinkedRegion}>+ Linked region</button>
          {(draft.regions?.length ?? 0)>1 && <button className="btn" onClick={()=>{
            const regions=draft.regions!.filter(r=>r.id!==regionId),used=new Set(regions.flatMap(r=>r.layerIds));
            setDraft({...draft,regions,layers:draft.layers.filter(l=>used.has(l.id))});selectRegion(regions[0].id);
          }}>Remove region</button>}
        </div>
        {draft.regions?.length && <p className="text-faint">Shared copper/core edits apply to every region that includes that layer. Added layers belong to the active region; Delete Layer removes it from this region. Reordering changes the shared layer order.</p>}
      </Section>
      <Section title="Board Information">
        <table className="w-full">
          <tbody className="[&_td]:py-[3px]">
            <tr>
              <td className="text-muted">Copper layers</td>
              <td className="tnum text-right">{copperCount(active)}</td>
            </tr>
            <tr>
              <td className="text-muted">Board thickness</td>
              <td className="tnum text-right">
                {L(board)} {unit}
              </td>
            </tr>
            <tr>
              <td className="text-muted">Incl. all coatings</td>
              <td className="tnum text-right">
                {L(total)} {unit}
              </td>
            </tr>
            <tr>
              <td className="text-muted">Nominal (fab)</td>
              <td className="tnum text-right">{active.nominal ? `${active.nominal} mm` : '—'}</td>
            </tr>
          </tbody>
        </table>
      </Section>
      <Section title="Export">
        <div className="flex flex-wrap gap-1">
          <button className="btn" onClick={() => runExport('kicad')} disabled={cadUnsupported || issues.length>0}>
            KiCad
          </button>
          <button className="btn" onClick={() => runExport('altium')} disabled={cadUnsupported || issues.length>0}>
            Altium
          </button>
          <button className="btn" onClick={() => runExport('fusion')} disabled={cadUnsupported || issues.length>0}>
            Fusion 360 / EAGLE
          </button>
        </div>
        <div className="flex flex-wrap gap-1 pt-2"><button className="btn btn-primary" disabled={issues.length>0} onClick={()=>runExport('json')}>PCBPlanner JSON</button><button className="btn" onClick={()=>fileRef.current?.click()}>Import JSON</button><button className="btn" disabled={kicadBusy} onClick={()=>kicadRef.current?.click()} title="Read the physical stackup of a KiCad 6 to 10 board file as a new stackup">{kicadBusy?'Reading…':'Import from KiCad'}</button></div>
        <input ref={fileRef} type="file" accept=".json,application/json" aria-label="Import stackup file" className="hidden" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void importFile(file);}} />
        <input ref={kicadRef} type="file" accept=".kicad_pcb" aria-label="Import a KiCad board file" className="hidden" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void importKicad(file);}} />
        <p className="text-faint">JSON preserves the complete construction and all region links. CAD templates export only the active region and do not create board regions or bends. {cadUnsupported?'Coverlay/adhesive CAD export is unavailable; use JSON.':''}</p>
        {exportMsg && <p className={exportMsg.error ? 'text-[var(--err-line)]' : 'text-faint'}>{exportMsg.text}</p>}
        {!exportMsg && <p className="text-faint">Downloads the stackup shown, including unsaved edits. See “Importing the stackup” below the stack preview.</p>}
      </Section>
      {tab === 'impedance' && (
        <Section title="Impedance Profiles">
          <NumField label="Single-ended target" value={targets.se} onChange={(v) => setTargets((t) => ({ ...t, se: v }))} unit="Ω" />
          <NumField label="Differential target" value={targets.diff} onChange={(v) => setTargets((t) => ({ ...t, diff: v }))} unit="Ω" />
          <NumField label="Pair spacing" value={fromMm(targets.s, unit)} onChange={(v) => setTargets((t) => ({ ...t, s: toMm(v, unit) }))} unit={unit} />
        </Section>
      )}
    </>
  );

  return (
    <ToolPage
      title="Layer Stack Manager"
      description="Edit your own materials, thicknesses and reference-plane roles, and calculate trace geometry for each impedance target."
      properties={properties}
      reportBusy={kicadBusy || (tab === 'impedance' && active.layers.some(l => l.kind === 'copper' && l.role !== 'plane' && geometryForLayer(active, l.id) && (!imp[l.id]?.se || !imp[l.id]?.diff)))}
      status={`${active.name} · ${copperCount(active)} layers · ${L(board)} ${unit}${dirty ? ' · modified' : ''}`}
    >
      <Notes kind="error" items={issues} />
      {draft.regions?.length && <Panel title="Construction regions"><div className="grid gap-2 p-3 sm:grid-cols-2">
        {stackupRegions(draft).map(r=><button key={r.regionId} className={'rounded border p-3 text-left '+(r.regionId===regionId?'border-accent bg-hover':'border-line')} onClick={()=>selectRegion(r.regionId!)}>
          <span className="block font-semibold">{r.regionName} <span className="text-muted">({r.construction})</span></span>
          <span className="block text-muted">{copperCount(r)} copper layers / {L(boardThickness(r))} {unit}</span>
          <span className="block text-faint">{r.layers.filter(l=>l.kind==='copper' && layerRegionNames(draft,l.id).length>1).length} shared copper layers</span>
        </button>)}
      </div></Panel>}
      <Panel
        title={active.name}
        right={
          <Segmented
            label="Stack manager view"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'stackup', label: 'Stackup' },
              { value: 'impedance', label: 'Impedance' },
            ]}
          />
        }
      >
        {tab === 'stackup' ? (
          <>
            <div className="flex flex-wrap items-center gap-1 border-b border-line px-2 py-1">
              <button className="btn" onClick={() => insert('dielectric')} disabled={!sel}>
                + Dielectric
              </button>
              <button className="btn" onClick={() => insert('copper')} disabled={!sel}>
                + Copper
              </button>
              <button className="btn" onClick={() => insert('mask')} disabled={!sel}>
                + Mask
              </button>
              <button className="btn" onClick={()=>insert('coverlay')} disabled={!sel}>+ Coverlay</button>
              <button className="btn" onClick={()=>insert('adhesive')} disabled={!sel}>+ Adhesive</button>
              <button className="btn" onClick={() => move(-1)} disabled={selIdx <= 0}>
                Move Up
              </button>
              <button className="btn" onClick={() => move(1)} disabled={selIdx < 0 || selIdx >= active.layers.length - 1}>
                Move Down
              </button>
              <button className="btn" onClick={remove} disabled={!sel}>
                Delete Layer
              </button>
              <span className="ml-auto text-faint">{sel ? 'Layer selected' : 'Click a row to select it'}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th className="w-[30px]">#</th>
                    <th className="w-[20px]"><span className="sr-only">Colour</span></th>
                    <th>Name</th>
                    <th>Material</th>
                    <th>Type</th>
                    <th className="v">Thickness ({unit})</th>
                    <th className="v">Weight</th>
                    <th className="v">Dk</th>
                    <th className="v">Df</th>
                    <th>Role</th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {active.layers.map((l, i) => {
                    const copperNo = active.layers.slice(0, i + 1).filter((x) => x.kind === 'copper').length;
                    return (
                      <tr key={l.id} className={sel === l.id ? 'sel' : ''} onClick={() => setSel(l.id)}>
                        <td className="tnum text-muted">{l.kind === 'copper' ? copperNo : ''}</td>
                        <td>
                          <span className="inline-block h-[12px] w-[12px] border border-black/40 align-middle" style={{ background: layerSwatch(l, copperNo, active.layers) }} />
                        </td>
                        <td>
                          <input className="fld w-[150px]" value={l.name} aria-label="Layer name" onChange={(e) => update(i, { name: e.target.value })} />
                        </td>
                        <td>{l.kind==='copper'?'Copper':<div className="space-y-1">
                          <input className="fld w-[150px]" aria-label="Layer material" value={l.material ?? (l.kind==='mask'?'Solder resist':'FR-4')} onChange={e=>update(i,{material:e.target.value})} />
                          <div className="flex items-center gap-1 text-faint">{l.fGHz === undefined ? <button className="btn" onClick={() => update(i, { fGHz: 1 })}>Set ref. frequency</button> : <><label>Ref GHz <Num label={l.name + " reference frequency (GHz)"} value={l.fGHz} onChange={fGHz=>update(i,{fGHz})} width={74} digits={6} /></label><button className="btn" aria-label={"Clear " + l.name + " reference frequency"} onClick={() => update(i, { fGHz: undefined })}>×</button></>}</div>
                        </div>}{layerRegionNames(draft,l.id).length>1 && <span className="block text-faint" title={layerRegionNames(draft,l.id).join(', ')}>Shared across regions</span>}</td>
                        <td>{l.kind==='copper'?(l.role==='plane'?'Plane':'Signal'):<select className="fld" aria-label="Dielectric layer type" value={l.kind} onChange={e=>update(i,{kind:e.target.value as LayerKind})}>{(['dielectric','coverlay','adhesive','mask'] as const).map(k=><option key={k} value={k}>{TYPE_LABEL[k]}</option>)}</select>}</td>
                        <td className="v">
                          <Num label={l.name + " thickness (" + unit + ")"} value={fromMm(l.t, unit)} onChange={(v) => update(i, { t: toMm(v, unit) })} />
                        </td>
                        <td className="v text-muted">{l.kind === 'copper' ? `${fmt(l.t / MM_PER_OZ, 2)} oz` : ''}</td>
                        <td className="v">{l.kind === 'copper' ? <span className="text-faint">—</span> : <Num label={l.name + " Dk"} value={l.er ?? NaN} onChange={(v) => update(i, { er: v })} width={52} min={1} inclusive />}</td>
                        <td className="v">{l.kind === 'copper' ? <span className="text-faint">—</span> : <Num label={l.name + " Df"} value={l.df ?? (l.kind === 'mask' ? MASK_DF : DEFAULT_DF)} onChange={(v) => update(i, { df: v })} width={60} min={0} inclusive />}</td>
                        <td>
                          {l.kind === 'copper' && (
                            <select className="fld" aria-label="Copper role" value={l.role ?? 'signal'} onChange={(e) => update(i, { role: e.target.value as 'signal' | 'plane' })}>
                              <option value="signal">Signal</option>
                              <option value="plane">Plane</option>
                            </select>
                          )}
                        </td>
                        <td className="text-right">
                          {l.kind === 'copper' && l.role !== 'plane' && (
                            <button className="btn" onClick={() => openInImpedance(l.id)} title="Open this layer in the impedance calculator">
                              Impedance →
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Layer</th>
                  <th>Structure</th>
                  <th className="v">H / H2 ({unit})</th>
                  <th className="v">εr</th>
                  <th className="v">
                    W for {fmt(targets.se, 3)} Ω SE ({unit})
                  </th>
                  <th className="v">
                    W for {fmt(targets.diff, 3)} Ω diff @ S {L(targets.s)} ({unit})
                  </th>
                  <th><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {active.layers
                  .filter((l) => l.kind === 'copper' && l.role !== 'plane')
                  .map((l) => {
                    const g = geometryForLayer(active, l.id);
                    const r = imp[l.id] ?? {};
                    const cell = (v: DesignResult | string | undefined) =>
                      v === undefined ? <span className="text-faint">solving…</span> : typeof v === 'string' ? <span className="text-[var(--err-line)]">{v}</span> : L(v.w);
                    return (
                      <tr key={l.id}>
                        <td>{l.name}</td>
                        <td className="text-muted">{g ? (g.type === 'microstrip' ? `Microstrip${g.mask ? ' + mask' : ''}` : g.type === 'stripline' ? 'Stripline' : 'Embedded microstrip') : 'no reference plane'}</td>
                        <td className="v">{g ? `${L(g.h)}${g.h2 !== undefined ? ` / ${L(g.h2)}` : ''}` : '—'}</td>
                        <td className="v">{g ? `${fmt(g.er, 3)}${g.er2 !== undefined ? ` / ${fmt(g.er2, 3)}` : ''}` : '—'}</td>
                        <td className="v">{g ? cell(r.se) : '—'}</td>
                        <td className="v">{g ? cell(r.diff) : '—'}</td>
                        <td className="text-right">
                          {g && (
                            <button className="btn" onClick={() => openInImpedance(l.id)}>
                              Open →
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
            <p className="px-2.5 py-1.5 text-faint">Widths from the field solver (normal accuracy) with 0.5 mil etch. Change the targets in the Properties panel.</p>
          </div>
        )}
      </Panel>

      <Panel title="Stack Preview">
        <StackPreview layers={active.layers} length={(mm) => `${L(mm)} ${unit}`} selected={sel} onSelect={setSel} />
      </Panel>
      <Notes items={active.layers.some((l) => l.kind === 'copper' && l.role === 'plane') ? [] : ['Mark at least one copper layer as a plane so signal layers have a reference.']} />
      <Method />
    </ToolPage>
  );
}

/** Naming and import help: shown below the stack, and rendered into the static page for search engines. */
export function Method(){return <div className="prose-doc px-4 py-3"><h2>Your physical stackup</h2><p>Create a stack from your dimensions, or import your own CAD layer stack. Enter the pressed dielectric thickness, Dk/Df at your signal frequency, copper thickness and reference-plane roles. No fabricator catalogue or automatic recommendation is included.</p><p>Impedance is calculated for the selected uniform cross-section. A layer marked as a plane is assumed to be a continuous reference plane. Real voids, launches, bends and rigid-flex transitions require separate analysis.</p><p>Export KiCad, Altium, Fusion/EAGLE or PCBPlanner JSON. CAD imports and exports use the supported physical layer formats; review the results in the destination application. Fusion/EAGLE DRU files do not carry Dk or Df.</p></div>;}
