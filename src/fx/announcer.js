// The big screen's announcer: one line at a time, the biggest first. What waits too long is old news and is never
// shown, so a wild second does not talk over the next one. Pure; a line is anything with a `rank`.
const SHOW_TIME = 2.2; // s a line stays up
const READ_TIME = 1.3; // s it stays at least, when another one waits
const STALE_TIME = 2; // s a line may wait

// left: seconds until the line on the screen has had its time.
export const createAnnouncer = () => ({ line: null, age: 0, left: 0, waiting: [] });

export function announce(a, line) {
  a.waiting.push({ line, age: 0 });
}

// Advance by real time. Returns the line that has just come up, else null.
export function stepAnnouncer(a, dt) {
  a.age += dt;
  a.left -= dt;
  for (const w of a.waiting) w.age += dt;
  a.waiting = a.waiting.filter((w) => w.age <= STALE_TIME);
  if (a.waiting.length) a.left = Math.min(a.left, READ_TIME - a.age);
  if (a.left > 0) return null;
  a.waiting.sort((p, q) => q.line.rank - p.line.rank);
  const line = a.waiting.shift()?.line ?? null;
  Object.assign(a, { line, age: 0, left: line ? SHOW_TIME : 0 });
  return line;
}
