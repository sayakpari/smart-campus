/** Normalizes any date input to 00:00:00.000 UTC of that calendar day. */
export function toUtcDay(input) {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function todayUtc() {
  return toUtcDay(new Date());
}
