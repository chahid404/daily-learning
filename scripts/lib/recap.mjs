const DAY_MS = 86_400_000;
const WEEK_DAYS = 6;

const toTime = (isoDate) => Date.parse(`${isoDate}T00:00:00Z`);
const toIso = (time) => new Date(time).toISOString().slice(0, 10);

export function weekEntries(history, today) {
  const from = toIso(toTime(today) - WEEK_DAYS * DAY_MS);
  return history.filter((entry) => entry.date >= from && entry.date < today);
}

export function weekStats(entries) {
  const missesByTrack = new Map();
  for (const entry of entries) missesByTrack.set(entry.track, (missesByTrack.get(entry.track) ?? 0) + (entry.misses ?? 0));
  let weakestTrack = null;
  for (const [track, misses] of missesByTrack) if (misses > (missesByTrack.get(weakestTrack) ?? 0)) weakestTrack = track;
  return {
    passed: entries.filter((e) => e.status === "passed").length,
    skipped: entries.filter((e) => e.status === "skipped").length,
    misses: [...missesByTrack.values()].reduce((a, b) => a + b, 0),
    weakestTrack,
  };
}

export function isoWeek(isoDate) {
  const date = new Date(toTime(isoDate));
  const thursday = new Date(date.getTime() + (4 - (date.getUTCDay() || 7)) * DAY_MS);
  const firstDay = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  return Math.ceil(((thursday - firstDay) / DAY_MS + 1) / 7);
}
