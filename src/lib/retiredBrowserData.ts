/** Remove records belonging to a retired feature without clearing unrelated work. */
export function clearRetiredBrowserData(local: Pick<Storage, 'removeItem' | 'getItem' | 'setItem'>, session: Pick<Storage, 'getItem' | 'setItem'>) {
  for (const key of ['pcbtk-projects', 'pcbtk-project-active']) {
    try { local.removeItem(key); } catch { /* Storage may be blocked. */ }
  }
  for (const [storage, key] of [[local, 'pcbtk-favorites'], [session, 'pcbtk-tabs']] as const) {
    try {
      const entries: unknown = JSON.parse(storage.getItem(key) ?? 'null');
      if (!Array.isArray(entries)) continue;
      const gone=new Set(['/projects','/kicad-project','/kicad-impedance','/stackup-advisor','/creepage-clearance','/conductor-spacing','/bga-land','/padstack','/pcb-materials','/interface-rules',"/planar-inductor","/resistor-color-code","/smd-resistor-code","/capacitor-code"]);
      const next = entries.filter(entry => typeof entry !== 'string' || !gone.has(entry.split('?')[0]));
      if (next.length !== entries.length) storage.setItem(key, JSON.stringify(next));
    } catch { /* Missing, malformed or blocked storage must not prevent startup. */ }
  }
}
