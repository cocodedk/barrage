// The dark that closes in as a round gets tense: from the edges, and most of all from the sky.
import { W, H, makeCanvas } from '../sprites.js';

const SCALE = 1 / 8; // of the world: it is nothing but soft gradients
const DARK = '2,3,14';
const DARKEST = 0.9; // alpha at full gloom
let shroud = null;

function bake() {
  const c = makeCanvas(W * SCALE, H * SCALE);
  const g = c.getContext('2d');
  g.scale(SCALE, SCALE);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, `rgba(${DARK},0.75)`);
  sky.addColorStop(0.7, `rgba(${DARK},0.25)`);
  sky.addColorStop(1, `rgba(${DARK},0.35)`);
  const edges = g.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, W * 0.6);
  edges.addColorStop(0, `rgba(${DARK},0)`);
  edges.addColorStop(1, `rgba(${DARK},1)`);
  for (const fill of [sky, edges]) {
    g.fillStyle = fill;
    g.fillRect(0, 0, W, H);
  }
  return c;
}

// gloom: 0 to 1.
export function drawGloom(ctx, gloom) {
  shroud ??= bake();
  ctx.globalAlpha = gloom * DARKEST;
  ctx.drawImage(shroud, 0, 0, W, H);
  ctx.globalAlpha = 1;
}
