/** Days until this person is due for a call. Zero or less means call today. */
export function dueIn(p: { lastCalled?: number; every?: number }, now = Date.now()) {
  if (!p.lastCalled) return 0;
  return Math.ceil((p.lastCalled + (p.every || 7) * 864e5 - now) / 864e5);
}
export function birthdayIn(date: string, now = new Date()) {
  if (!date) return null;
  const [, m, d] = date.split('-').map(Number);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), m - 1, d);
  if (next < today) next = new Date(now.getFullYear() + 1, m - 1, d);
  return Math.round((next.getTime() - today.getTime()) / 864e5);
}
export function streak(times: number[], now = new Date()) {
  const set = new Set(times.map(t => new Date(t).toDateString()));
  const d = new Date(now);
  if (!set.has(d.toDateString())) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
