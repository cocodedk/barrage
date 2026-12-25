// The slingshot under the right thumb. Power is told by shape and light, never by a number: the circle closes
// from the aim round to the thumb, and is whole at full power.
// v: { me, hot, dpr, t, lit 0..1, c (its middle), weapon, thumb, aim, a (last aim), snap 0..1 }
import { DEAD_ZONE, FULL_PULL } from './slingshot.js';
import { TAU, WHITE, at, disc, drawSticker, light, neon, ring, unit } from './ink.js';

const POST = 66; // px from the middle to each fork post
const SAG = 18; // px the slack band hangs
const POUCH = 40; // radius of the ring around the thumb: wider than the thumb
const ICON = 54;
const DOTS = 4; // light dots between the middle and the circle

function band(ctx, v, posts, end, stretch) {
  const width = 9 - 4 * stretch; // a stretched band is a thin one
  ctx.beginPath();
  ctx.moveTo(posts[0].x, posts[0].y);
  ctx.lineTo(end.x, end.y);
  ctx.lineTo(posts[1].x, posts[1].y);
  neon(ctx, v.me, v.hot, width, (0.45 + 0.55 * stretch) * v.lit);
  for (const p of posts) {
    light(ctx, v.me, p, 26, 0.7 * v.lit);
    disc(ctx, v.hot, p, 6.5, v.lit);
  }
}

function power(ctx, v, d, p) {
  const a = -v.aim.a;
  ctx.beginPath();
  ctx.arc(v.c.x, v.c.y, FULL_PULL, a - Math.PI * p, a + Math.PI * p);
  neon(ctx, v.me, p === 1 ? WHITE : v.hot, 6 + 5 * p, 1);
  for (let i = 1; i <= DOTS; i++) {
    const f = i / (DOTS + 1);
    disc(ctx, v.hot, at(v.c, d, FULL_PULL * f), 2.5 + 3.5 * p * f, 0.3 + 0.7 * f);
  }
  // the dart: where the shot goes
  const tip = at(v.c, d, FULL_PULL + 38 + 14 * p);
  const n = { x: -d.y, y: d.x };
  const back = at(tip, d, -24 - 8 * p);
  const wing = 15 + 5 * p;
  light(ctx, v.me, back, 60, 0.9);
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  for (const q of [at(back, n, wing), at(back, d, 6), at(back, n, -wing)]) ctx.lineTo(q.x, q.y);
  ctx.closePath();
  ctx.fillStyle = WHITE;
  ctx.fill();
}

export function paintSling(ctx, v) {
  const { me, hot, c, aim, thumb, lit } = v;
  const p = aim ? aim.p : 0;
  const d = unit(v.a);
  const n = { x: -d.y, y: d.x };
  const breath = 0.5 + 0.5 * Math.sin(v.t * 2.2);
  light(ctx, me, c, 210 + 260 * p, (0.2 + 0.05 * breath + 0.5 * p) * lit);
  ring(ctx, me, c, FULL_PULL, 1.5, 0.26 * lit);
  ring(ctx, hot, c, DEAD_ZONE, 1.5, (thumb ? 0.3 : 0) * lit);
  if (aim) power(ctx, v, d, p);

  let end = at(c, { x: 0, y: 1 }, SAG + 3 * breath);
  if (thumb) end = thumb.at;
  else if (v.snap) end = at(c, d, v.snap * POST); // the band swings through after the shot
  if (p === 1) end = at(end, n, Math.sin(v.t * 95) * 1.6); // taut: it trembles
  light(ctx, me, end, 90 + 30 * p, (0.35 + 0.5 * p) * lit);
  band(ctx, v, [at(c, n, POST), at(c, n, -POST)], end, p);
  if (thumb) {
    disc(ctx, me, end, POUCH, 0.22);
    ring(ctx, aim ? hot : me, end, POUCH, 3, aim ? 0.95 : 0.5);
  } else if (!v.snap) {
    disc(ctx, '#0b0e18', end, POUCH, 0.85 * lit);
    disc(ctx, me, end, POUCH, 0.2 * lit);
    ring(ctx, me, end, POUCH, 3, 0.9 * lit);
    drawSticker(ctx, v.weapon, end, ICON, lit, v.dpr);
  }
}

// The shot is still in the air: everything is dim and one ring beats.
const BEAT = 1.1; // s
export function paintLocked(ctx, v) {
  const alpha = 1 - v.lit;
  const k = (v.t % BEAT) / BEAT;
  const ease = 1 - (1 - k) ** 3;
  const beat = Math.exp(-5 * k);
  ring(ctx, v.me, v.home, 46 + 5 * beat, 5, (0.4 + 0.5 * beat) * alpha);
  ring(ctx, v.me, v.home, 46 + (FULL_PULL - 46) * ease, 3 * (1 - k) + 0.5, 0.55 * (1 - k) * alpha);
  drawSticker(ctx, v.weapon, v.home, ICON, 0.28 * alpha, v.dpr);
}

export function paintPlant(ctx, v) {
  const down = v.thumb ? 1 : 0;
  const breath = 0.5 + 0.5 * Math.sin(v.t * 2.2);
  const r = 92 - 8 * down;
  light(ctx, v.me, v.home, 230 + 40 * breath, (0.25 + 0.45 * down) * v.lit);
  disc(ctx, v.me, v.home, r, (0.16 + 0.3 * down) * v.lit);
  ctx.beginPath();
  ctx.arc(v.home.x, v.home.y, r, 0, TAU);
  neon(ctx, v.me, v.hot, 5 + 3 * down, v.lit);
  drawSticker(ctx, v.weapon, v.home, 112 - 10 * down, v.lit, v.dpr);
}
