import { TRACKS } from "./schedule.mjs";

const DAY_MS = 86_400_000;

export const pad3 = (n) => String(n).padStart(3, "0");

const slugify = (text) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/^-+|-+$/g, "");

export const lessonPath = (track, day, subtopic) =>
  `lessons/${track}/day-${pad3(day)}-${slugify(subtopic)}.md`;

export const pendingDir = (day) => `.daily/pending/day-${pad3(day)}`;

export const answerPath = (date, day, track) => {
  const [year, month] = date.split("-");
  return `answers/${year}/${month}/day-${pad3(day)}-${track}.md`;
};

export const javaPackage = (day) => `daily.day${pad3(day)}`;

const shiftDate = (isoDate, days) =>
  new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

export function computeStreak(history, today) {
  const passedDates = new Set(
    history.filter((entry) => entry.status === "passed" && entry.passedOn === entry.date).map((entry) => entry.date),
  );
  let date = passedDates.has(today) ? today : shiftDate(today, -1);
  let streak = 0;
  while (passedDates.has(date)) {
    streak += 1;
    date = shiftDate(date, -1);
  }
  return streak;
}

export function renderStats(history, today) {
  const passed = history.filter((entry) => entry.status === "passed");
  const perTrack = Object.values(TRACKS).map(
    (track) => `- ${track}: ${passed.filter((entry) => entry.track === track).length}`,
  );
  return [`Streak: ${computeStreak(history, today)}`, "", `Days passed: ${passed.length}`, "", ...perTrack].join("\n");
}

export function replaceStats(readme, stats) {
  return readme.replace(
    /(<!-- stats:start -->\n)[\s\S]*?(\n<!-- stats:end -->)/,
    (_, start, end) => `${start}${stats}${end}`,
  );
}
