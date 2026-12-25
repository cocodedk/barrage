// Brushes shared by the phone's painters: neon strokes, glow, and weapon icons with a light rim. Light covers
// instead of adding up ('lighter'): a soldier's colour laid over itself would drift to another hue.
import { glow, makeCanvas } from '../sprites.js';
import { drawIcon } from '../hud-icons.js';

export const TAU = Math.PI * 2;
export const WHITE = '#ffffff';
// The unit vector on the screen (y down) for an aim of `a` radians (up positive).
export const unit = (a) => ({ x: Math.cos(a), y: -Math.sin(a) });
export const at = (p, d, r) => ({ x: p.x + d.x * r, y: p.y + d.y * r });

export function light(ctx, color, p, r, alpha) {
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(glow(color), p.x - r, p.y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

export function disc(ctx, color, p, r, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function ring(ctx, color, p, r, width, alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

const HALO = 9; // strokes that make up a tube's halo
const HALO_WIDTH = 5.6; // times the tube's own width
const HALO_ALPHA = 0.055; // of each
// Stroke the current path as a lit tube: a wide soft halo, the colour, then a hot core.
export function neon(ctx, color, core, width, alpha) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const tube = (k, a, c) => {
    ctx.globalAlpha = a * alpha;
    ctx.lineWidth = width * k;
    ctx.strokeStyle = c;
    ctx.stroke();
  };
  for (let i = HALO; i > 0; i--) tube(1 + ((HALO_WIDTH - 1) * i) / HALO, HALO_ALPHA, color);
  tube(1, 1, color);
  tube(0.4, 0.9, core);
  ctx.globalAlpha = 1;
}

const RIM = 2.2; // px of light around an icon, so its dark parts stay legible on the dark pad
const RIM_STEPS = 16;
const stickers = new Map();

// Weapon `id`'s icon as a canvas `size` CSS px across, drawn for a screen of `dpr`.
export function sticker(id, size, dpr) {
  const key = `${id} ${size} ${dpr}`;
  let c = stickers.get(key);
  if (c) return c;
  const px = size * dpr;
  const icon = makeCanvas(px, px);
  drawIcon(icon.getContext('2d'), id, px / 2, px / 2, px * 0.88);
  const rim = makeCanvas(px, px);
  const r = rim.getContext('2d');
  r.drawImage(icon, 0, 0);
  r.globalCompositeOperation = 'source-in';
  r.fillStyle = '#eef2ff';
  r.fillRect(0, 0, px, px);
  c = makeCanvas(px, px);
  const g = c.getContext('2d');
  for (let i = 0; i < RIM_STEPS; i++) {
    const d = unit((i * TAU) / RIM_STEPS);
    g.drawImage(rim, d.x * RIM * dpr, d.y * RIM * dpr);
  }
  g.drawImage(icon, 0, 0);
  stickers.set(key, c);
  return c;
}

export function drawSticker(ctx, id, p, size, alpha, dpr) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(sticker(id, size, dpr), p.x - size / 2, p.y - size / 2, size, size);
  ctx.globalAlpha = 1;
}
