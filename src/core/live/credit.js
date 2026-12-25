// How long a hit counts: whoever dies much later did it to himself, so the name of the last to
// hit him is forgotten.
import { bodyCentre, REACH } from '../explode.js';

const CREDIT_TIME = 5; // s

// Run at the end of a tick; `events` are that tick's. Every blast that reached a soldier, by
// explode's own measure, starts his clock again.
export function stepCredit({ teams }, events, dt) {
  const blasts = events.filter((e) => e.type === 'explosion');
  for (const u of teams.flatMap((t) => t.units)) {
    const c = bodyCentre(u);
    const hit = blasts.some((b) => Math.hypot(c.x - b.x, c.y - b.y) < b.r + REACH);
    u.creditLeft = hit ? CREDIT_TIME : u.creditLeft - dt;
    if (u.creditLeft <= 0) u.lastHitBy = null;
  }
}
