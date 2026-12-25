// Party mode's crates: a wooden box under a parachute, in a beam of light that shows from across the room where
// it comes down, with a label that says what is inside. A crate's (x, y) is the middle of its underside.
import { W, INK, INK_SOFT, glow, lighter, makeCanvas, normal, rgba, roundRect } from './sprites.js';
import { clamp } from '../core/math.js';
import { drawIcon } from './hud-icons.js';
import { drawChute } from './party-view.js';

export const CRATES = {
  airstrike: { label: 'AIRSTRIKE', color: '#ffb347' },
  dynamite: { label: 'DYNAMITE', color: '#ff6a5a' },
  health: { label: 'HEALTH', color: '#6dff8a' },
};
const SIZE = 48;
const CHUTE_COLOR = '#f4f6ff';
const CHUTE_HOLD = 18; // px above its feet that a parachute holds a soldier
const BEAM_W = 110;
const LABEL_H = 32;
const beams = new Map();

// A soft shaft, brightest in the middle and at its foot; stretched over the height it needs.
function beam(color) {
  if (!beams.has(color)) {
    const c = makeCanvas(64, 64);
    const g = c.getContext('2d');
    const across = g.createLinearGradient(0, 0, 64, 0);
    for (const [stop, a] of [[0, 0], [0.35, 0.3], [0.5, 0.75], [0.65, 0.3], [1, 0]]) across.addColorStop(stop, rgba(color, a));
    g.fillStyle = across;
    g.fillRect(0, 0, 64, 64);
    g.globalCompositeOperation = 'destination-in';
    const down = g.createLinearGradient(0, 0, 0, 64);
    down.addColorStop(0, 'rgba(0,0,0,0.15)');
    down.addColorStop(1, '#000');
    g.fillStyle = down;
    g.fillRect(0, 0, 64, 64);
    beams.set(color, c);
  }
  return beams.get(color);
}

function cross(ctx, x, y) {
  ctx.beginPath();
  for (const [w, h] of [[9, 28], [28, 9]]) ctx.rect(x - w / 2, y - h / 2, w, h);
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = CRATES.health.color;
  ctx.fill();
}

function box(ctx, { x, y, kind }) {
  const left = x - SIZE / 2;
  const top = y - SIZE;
  roundRect(ctx, left, top, SIZE, SIZE, 6);
  ctx.fillStyle = '#b87a3d';
  ctx.fill();
  ctx.fillStyle = '#8f5a29';
  for (const k of [0.32, 0.65]) ctx.fillRect(left, top + SIZE * k, SIZE, 2); // planks
  roundRect(ctx, left + 6, top + 6, SIZE - 12, SIZE - 12, 5);
  ctx.fillStyle = 'rgba(255,240,205,0.92)';
  ctx.fill();
  roundRect(ctx, left, top, SIZE, SIZE, 6);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  if (kind === 'health') cross(ctx, x, y - SIZE / 2);
  else drawIcon(ctx, kind, x, y - SIZE / 2, SIZE * 0.68);
}

// It stays inside the world, also for a crate at the very edge.
function label(ctx, crateX, y, { label: text, color }) {
  ctx.font = '900 23px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 24;
  const x = clamp(crateX, w / 2, W - w / 2);
  roundRect(ctx, x - w / 2, y - LABEL_H / 2, w, LABEL_H, LABEL_H / 2);
  ctx.fillStyle = INK_SOFT;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1);
}

export function drawCrates(ctx, crates, t) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of crates) {
    const look = CRATES[c.kind];
    ctx.globalAlpha = 0.8 + 0.15 * Math.sin(t * 4 + c.id);
    ctx.drawImage(beam(look.color), c.x - BEAM_W / 2, 0, BEAM_W, c.y); // not 'lighter': a bright sky would wash it out
    lighter(ctx);
    ctx.drawImage(glow(look.color), c.x - 80, c.y - SIZE / 2 - 80, 160, 160);
    normal(ctx);
    if (!c.landed) drawChute(ctx, { id: c.id, x: c.x, y: c.y - SIZE + CHUTE_HOLD, color: CHUTE_COLOR }, t);
    box(ctx, c);
    label(ctx, c.x, c.landed ? c.y - SIZE - 24 : c.y + 24, look); // on the ground there are name tags below
  }
}
