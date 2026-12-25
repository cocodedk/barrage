// The moments that pass: the shot leaving the band, the strike coming down, the charge set, the lock opening.
// Each painter gets k, 0..1 through the burst's life, and the burst b as it was fired.
import { TAU, WHITE, at, disc, light, neon, ring, unit } from './ink.js';
import { missile, missiles } from './paint-strike.js';

const SPARKS = 14;
const fadeOut = (k) => 1 - (1 - k) ** 3;

function shot(ctx, v, b, k) {
  const d = unit(b.a);
  const head = at(b.from, d, -60 + k * (2 - k) * (450 + 500 * b.p));
  const tail = at(head, d, -(60 + 190 * b.p));
  light(ctx, v.me, b.from, 200 + 300 * b.p, (0.5 + 0.5 * b.p) * (1 - k));
  ring(ctx, v.hot, b.from, 40 + 150 * fadeOut(k), 7 * (1 - k), 1 - k);
  light(ctx, v.me, head, 130, 1 - k);
  ctx.beginPath();
  ctx.moveTo(tail.x, tail.y);
  ctx.lineTo(head.x, head.y);
  neon(ctx, v.me, WHITE, 14 * (1 - k) + 3, 1 - k * k);
}

function strike(ctx, v, b, k) {
  missiles(v, b.x).forEach((p, i) => {
    const own = Math.min(1, Math.max(0, k * 2.2 - i * 0.2)); // one after the other
    if (own < 1) return missile(ctx, v, { x: p.x, y: p.y * own }, 1);
    const after = Math.min(1, (k * 2.2 - i * 0.2 - 1) * 1.2);
    light(ctx, v.me, p, 120, 1 - after);
    ring(ctx, v.hot, p, 8 + 46 * fadeOut(after), 5 * (1 - after), 1 - after);
  });
}

function plant(ctx, v, b, k) {
  light(ctx, v.me, v.home, 380, 1 - k);
  for (const lag of [0, 0.25]) {
    const own = Math.max(0, k - lag) / (1 - lag);
    ring(ctx, v.hot, v.home, 84 + 170 * fadeOut(own), 8 * (1 - own), 1 - own);
  }
}

function open(ctx, v, b, k) {
  const out = fadeOut(k);
  light(ctx, v.me, v.home, 150 + 330 * out, 0.9 * (1 - k));
  ctx.beginPath();
  ctx.arc(v.home.x, v.home.y, 46 + 210 * out, 0, TAU);
  neon(ctx, v.me, WHITE, 11 * (1 - k) + 1, 1 - k);
  for (let i = 0; i < SPARKS; i++) {
    const p = at(v.home, unit((i * TAU) / SPARKS + 0.2), 46 + (i % 2 ? 150 : 240) * out);
    disc(ctx, v.hot, p, 5 * (1 - k), 1 - k);
  }
}

// kind -> [seconds, painter]
export const BURSTS = { pull: [0.42, shot], place: [0.8, strike], tap: [0.6, plant], open: [0.55, open] };
