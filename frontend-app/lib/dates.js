// The API sends timestamps without a zone ("2026-12-07T16:14:06.69"); they are UTC (the backend
// pins its clock to UTC). Without this, the browser would read them as already being local time.
const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

export function parseTimestamp(value) {
  if (!value) return null;
  const date = new Date(typeof value === 'string' && !HAS_ZONE.test(value) ? `${value}Z` : value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Date and time in the viewer's own time zone and locale, e.g. "12/7/2026, 11:14:06 AM". */
export function formatDateTime(value, fallback = '-') {
  const date = parseTimestamp(value);
  return date ? date.toLocaleString() : fallback;
}

/** Date only, in the viewer's own time zone and locale. */
export function formatDate(value, fallback = '-') {
  const date = parseTimestamp(value);
  return date ? date.toLocaleDateString() : fallback;
}
