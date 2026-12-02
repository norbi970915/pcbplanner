/** All lengths refer to the same layer and use the same unit. */
export function annularRing(pad: number, hole: number, offset: number, minimum: number | null) {
  if (![pad, hole, offset].every(Number.isFinite) || pad <= 0 || hole <= 0 || offset < 0 ||
      (minimum !== null && (!Number.isFinite(minimum) || minimum < 0))) return null;

  const concentric = (pad - hole) / 2;
  const rawRing = concentric - offset;
  if (!Number.isFinite(rawRing)) return null;
  const tolerance = 2 * Number.EPSILON * Math.max(pad, hole, offset);
  const ring = Math.abs(rawRing) <= tolerance ? 0 : rawRing;
  if (minimum === null) return { ring, concentric, target: null };

  const minimumPad = hole + 2 * (offset + minimum);
  if (!Number.isFinite(minimumPad)) return null;
  const delta = ring - minimum;
  if (!Number.isFinite(delta)) return null;
  const margin = ring > 0 && Math.abs(delta) <= tolerance ? 0 : delta;
  return { ring: margin === 0 ? minimum : ring, concentric, target: { minimumPad, margin, meets: margin >= 0 } };
}
