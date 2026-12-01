import { useEffect, useState } from 'react';
import { readChecklist, type BoardChecklist } from '../lib/boardChecklist';

// Keep the original single review at its existing key. Each additional review has its own record.
const legacyKey = 'pcbplanner-board-checklist-v1';
const prefix = legacyKey + '/';
const selectionKey = 'pcbplanner-selected-board-review';
type Entry = { id: string; board: BoardChecklist; saved: boolean };
const isReview = (id: string) => id === legacyKey || id.startsWith(prefix);

function readEntry(id: string): Entry | undefined {
  const raw = localStorage.getItem(id);
  return raw === null ? undefined : { id, board: readChecklist(raw), saved: true };
}

function loadEntries() {
  const entries: Entry[] = [];
  try {
    for (const id of Object.keys(localStorage).filter(isReview).sort()) {
      try {
        const entry = readEntry(id);
        if (entry) entries.push(entry);
      } catch { /* Leave an unreadable record intact and open the other reviews. */ }
    }
  } catch { /* Browser storage can be disabled. */ }
  return entries;
}

function put(entries: Entry[], entry: Entry) {
  return entries.some(row => row.id === entry.id)
    ? entries.map(row => row.id === entry.id ? entry : row)
    : [...entries, entry].sort((a, b) => a.id.localeCompare(b.id));
}

export function useBoardReviews() {
  const [entries, setEntries] = useState(loadEntries);
  const [selected, setSelected] = useState(() => {
    let id: string | null = null;
    try { id = sessionStorage.getItem(selectionKey); } catch { /* Storage is optional. */ }
    return entries.find(entry => entry.id === id)?.id ?? entries.at(-1)?.id;
  });
  const active = entries.find(entry => entry.id === selected) ?? entries.at(-1);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.storageArea !== localStorage || (event.key !== null && !isReview(event.key))) return;
      const disk = loadEntries();
      setEntries(current => current.filter(entry => !entry.saved).reduce(put, disk));
      setSelected(id => id ?? disk.at(-1)?.id);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function select(id: string) {
    setSelected(id);
    try { sessionStorage.setItem(selectionKey, id); } catch { /* The tab still tracks its selection. */ }
  }
  function persist(id: string, board: BoardChecklist) {
    let saved = true;
    try { localStorage.setItem(id, JSON.stringify(board)); } catch { saved = false; }
    setEntries(current => put(current, { id, board, saved }));
  }
  function create(board: BoardChecklist) {
    const id = prefix + Date.now().toString(36) + '-' + crypto.getRandomValues(new Uint32Array(2)).join('-');
    persist(id, board);
    select(id);
  }
  function currentBoard() {
    if (active?.saved) {
      try { return readEntry(active.id)?.board ?? active.board; } catch { /* Use the open copy. */ }
    }
    return active?.board;
  }
  function change(update: (previous: BoardChecklist) => BoardChecklist) {
    const previous = currentBoard();
    if (active && previous) persist(active.id, update(previous));
  }
  return { entries, active, select, create, currentBoard, change };
}
