export function checkRequirement(
  value: number,
  uncertainty: number,
  minimum: number | null,
  maximum: number | null,
) {
  const provided = [value, uncertainty, minimum, maximum].filter((n): n is number => n !== null);
  if (!provided.every(Number.isFinite) || uncertainty < 0 ||
      (minimum === null && maximum === null) ||
      (minimum !== null && maximum !== null && minimum > maximum)) return null;

  const low = value - uncertainty;
  const high = value + uncertainty;
  const marginTo = (limit: number, difference: number) => {
    const roundoff = 2 * Number.EPSILON * Math.max(Math.abs(limit), Math.abs(value), uncertainty);
    return Math.abs(difference) <= roundoff ? 0 : difference;
  };
  const lowerMargin = minimum === null ? null : marginTo(minimum, low - minimum);
  const upperMargin = maximum === null ? null : marginTo(maximum, maximum - high);
  const margin = Math.min(lowerMargin ?? Infinity, upperMargin ?? Infinity);
  if (![low, high, lowerMargin ?? 0, upperMargin ?? 0].every(Number.isFinite)) return null;

  return { low, high, lowerMargin, upperMargin, margin, meets: margin >= 0 };
}
