// The airstrike: the area is a strip as wide as the world, and the marker stands where the thumb is.
// v is the sling painter's, plus { w, mark (0..1 across the world) }.
import { MISSILE_OFFSETS } from '../../core/weapons.js';
import { WORLD_W } from '../../core/terrain-gen.js';
import { STRIP_INSET } from './slingshot.js';
import { rgba } from '../sprites.js';
import { WHITE, at, disc, light, neon, unit } from './ink.js';

const SPREAD = 1.6; // the missiles stand wider apart than to scale, so five can be told apart
const DROP = 0.9; // s one missile takes down the beam
const GROUND = 60; // px from the area's middle down to the strip's ground

const SOIL = 84; // px the ground's light reaches down
const HILL_STEP = 6; // px

const hill = (x) => 6 + 4 * Math.sin(x * 0.021) + 3 * Math.sin(x * 0.047 + 1);
const groundY = (v) => v.home.y + GROUND;
const markX = (v, x) => STRIP_INSET + x * (v.w - 2 * STRIP_INSET);

export function missiles(v, x) {
  const scale = ((v.w - 2 * STRIP_INSET) / WORLD_W) * SPREAD;
  return MISSILE_OFFSETS.map((o) => ({ x: markX(v, x) + o * scale, y: groundY(v) }));
}

export function missile(ctx, v, p, alpha) {
  const tail = at(p, unit(Math.PI / 2), 22);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(tail.x, tail.y);
  neon(ctx, v.me, WHITE, 4, alpha);
}

export function paintStrip(ctx, v) {
  const { me, hot, lit } = v;
  const y = groundY(v);
  const x = markX(v, v.mark);
  const grip = y - hill(x);
  const down = v.thumb ? 1 : 0;
  // the beam, from the sky down to the marker
  const half = 34 + 6 * down;
  const beam = ctx.createLinearGradient(0, 0, 0, grip);
  beam.addColorStop(0, rgba(me, 0));
  beam.addColorStop(1, me);
  ctx.globalAlpha = (0.3 + 0.35 * down) * lit;
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - half * 0.7, 0);
  ctx.lineTo(x + half * 0.7, 0);
  ctx.lineTo(x + half, grip);
  ctx.lineTo(x - half, grip);
  ctx.fill();
  ctx.globalAlpha = 1;
  light(ctx, me, { x, y: grip }, 130 + 40 * down, (0.6 + 0.4 * down) * lit);

  // the world from end to end: a stretch of gentle hills
  const end = v.w - STRIP_INSET;
  ctx.beginPath();
  for (let hx = STRIP_INSET; hx < end; hx += HILL_STEP) ctx.lineTo(hx, y - hill(hx));
  ctx.lineTo(end, y - hill(end));
  neon(ctx, me, hot, 4, 0.8 * lit);
  ctx.lineTo(end, y + SOIL);
  ctx.lineTo(STRIP_INSET, y + SOIL);
  const soil = ctx.createLinearGradient(0, y - 12, 0, y + SOIL);
  soil.addColorStop(0, me);
  soil.addColorStop(1, rgba(me, 0));
  ctx.globalAlpha = 0.4 * lit;
  ctx.fillStyle = soil;
  ctx.fill();
  ctx.globalAlpha = 1;
  missiles(v, v.mark).forEach((p, i) => {
    const k = ((v.t + i * 0.13) % DROP) / DROP;
    missile(ctx, v, { x: p.x, y: y * (0.1 + 0.75 * k) }, Math.sin(Math.PI * k) * (0.5 + 0.5 * down) * lit);
  });

  // the marker: a handle that asks to be slid
  disc(ctx, WHITE, { x, y: grip }, 11 + 3 * down, lit);
  if (v.thumb) return;
  const nudge = 4 * Math.sin(v.t * 3);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + s * (54 + nudge), grip - 12);
    ctx.lineTo(x + s * (66 + nudge), grip);
    ctx.lineTo(x + s * (54 + nudge), grip + 12);
    neon(ctx, me, hot, 5, 0.9 * lit);
  }
}
