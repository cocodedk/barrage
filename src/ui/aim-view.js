// The aim line with its reticle and angle, the airstrike's target, and the small dark tag.
import { INK_SOFT, POWER_COLORS, rgba, shade, glow, roundRect } from './sprites.js';
import { aimDir, aimDegrees, MISSILE_OFFSETS } from '../core/weapons.js';

const RETICLE = 92;

// A dark rounded tag centred on (x, y): the HP labels and the aim angle.
export function tag(ctx, x, y, text, rim, ink) {
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 12;
  roundRect(ctx, x - w / 2, y - 10, w, 19, 9);
  ctx.fillStyle = 'rgba(10,12,20,0.66)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rim;
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.fillText(text, x, y + 0.5);
}

// The aim angle: a horizon tick, an arc from it to the aim line, and the degrees past the reticle.
function angle(ctx, u, cx, cy, dx, dy) {
  const from = u.facing > 0 ? 0 : Math.PI;
  const side = Math.cos(from);
  for (const [w, s] of [[3.5, 'rgba(10,12,20,0.45)'], [1.5, 'rgba(255,255,255,0.7)']]) {
    ctx.lineWidth = w;
    ctx.strokeStyle = s;
    ctx.beginPath();
    ctx.moveTo(cx + side * 54, cy);
    ctx.arc(cx, cy, 44, from, from - u.facing * u.aim, u.facing * u.aim > 0);
    ctx.stroke();
  }
  const d = RETICLE + 38;
  tag(ctx, cx + dx * d, cy + dy * d, `${aimDegrees(u)}°`, 'rgba(255,255,255,0.9)', '#ffffff');
}

// The active soldier's aim: a dotted line that fills with the power, a spinning reticle, the angle.
export function drawAim(ctx, { unit: u, power, charging }, t) {
  const { x: dx, y: dy } = aimDir(u);
  const cx = u.x;
  const cy = u.y - 12;
  angle(ctx, u, cx, cy, dx, dy);
  for (let d = 26; d < RETICLE - 10; d += 9) {
    const f = (d - 26) / (RETICLE - 36);
    const lit = charging && f <= power;
    ctx.fillStyle = lit ? POWER_COLORS[f < 0.45 ? 0 : f < 0.8 ? 1 : 2] : `rgba(255,255,255,${0.85 - f * 0.4})`;
    const r = lit ? 3.4 : 2;
    ctx.beginPath();
    ctx.arc(cx + dx * d, cy + dy * d, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const rx = cx + dx * RETICLE;
  const ry = cy + dy * RETICLE;
  const spin = t * 1.5;
  for (const [w, c] of [[4.5, INK_SOFT], [2, '#ffffff']]) {
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.arc(rx, ry, 10, 0, Math.PI * 2);
    for (let k = 0; k < 4; k++) {
      const a = spin + (k * Math.PI) / 2;
      ctx.moveTo(rx + Math.cos(a) * 6, ry + Math.sin(a) * 6);
      ctx.lineTo(rx + Math.cos(a) * 15, ry + Math.sin(a) * 15);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#ff4a4a';
  ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
}

// Airstrike target: a dashed drop line from the sky, the five drop points, a glowing ring.
export function drawTarget(ctx, c, color, t) {
  ctx.setLineDash([12, 9]);
  ctx.lineDashOffset = -t * 40;
  for (const [w, s] of [[5, 'rgba(10,12,20,0.45)'], [2.5, rgba(shade(color, 0.3), 0.95)]]) {
    ctx.lineWidth = w;
    ctx.strokeStyle = s;
    ctx.beginPath();
    ctx.moveTo(c.x, 0);
    ctx.lineTo(c.x, c.y - 22);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const o of MISSILE_OFFSETS) {
    const x = c.x + o;
    ctx.fillStyle = INK_SOFT;
    ctx.fillRect(x - 4, c.y - 4, 8, 8);
    ctx.fillStyle = shade(color, 0.5);
    ctx.fillRect(x - 2.5, c.y - 2.5, 5, 5);
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 6);
  ctx.drawImage(glow(color), c.x - 34, c.y - 34, 68, 68);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const r = 18 + Math.sin(t * 6) * 2;
  for (const [w, s] of [[5.5, INK_SOFT], [3, shade(color, 0.3)]]) {
    ctx.lineWidth = w;
    ctx.strokeStyle = s;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.moveTo(c.x - r - 7, c.y);
    ctx.lineTo(c.x - r + 5, c.y);
    ctx.moveTo(c.x + r - 5, c.y);
    ctx.lineTo(c.x + r + 7, c.y);
    ctx.stroke();
  }
}
