export const TRACKS = {
  0: "kafka",
  1: "spring-boot",
  2: "data-structures",
  3: "algorithms",
  4: "system-design",
  5: "design-patterns",
  6: "microservices",
};

export function tunisDate(now) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(now);
}

export function trackFor(isoDate) {
  return TRACKS[new Date(`${isoDate}T00:00:00Z`).getUTCDay()];
}

export function nextSubtopic(topics, history, track) {
  const subtopics = topics[track];
  const entries = history.filter((entry) => entry.track === track);
  const used = (entry) => entry.status === "passed" || entry.status === "skipped";
  const currentRound = Math.max(1, ...entries.map((entry) => entry.round));
  const usedNames = new Set(
    entries.filter((entry) => entry.round === currentRound && used(entry)).map((entry) => entry.subtopic),
  );
  const next = subtopics.find((subtopic) => !usedNames.has(subtopic));
  return next ? { subtopic: next, round: currentRound } : { subtopic: subtopics[0], round: currentRound + 1 };
}

export function nextDayNumber(history) {
  return Math.max(0, ...history.map((entry) => entry.day)) + 1;
}
