// What only a party soldier wears, sized for a TV across the room: in his team's colour the name tag
// that is also his health bar, in his own shade the parachute, the pull of his slingshot and the ring of a drop.
import { INK, INK_SOFT, shade, roundRect } from './sprites.js';
import { DROP_RING, TAG_H, ageDrops, placeTags, soldierColor } from './party-look.js';
import { bodyCentre } from '../core/explode.js';
import { aimDir } from '../core/weapons.js';
import { MAX_HP } from '../core/units.js';

const TAG_FONT = '800 26px system-ui, sans-serif';
const TAG_PAD = 11;

export function drawNameTags(ctx, living) {
  ctx.font = TAG_FONT;
  const spots = placeTags(living.map((u) => ({ x: u.x, y: u.y, w: ctx.measureText(u.name).width + 2 * TAG_PAD })));
  ctx.lineWidth = 3;
  living.forEach((u, i) => {
    const { x, y, w } = spots[i];
    const left = x - w / 2;
    const top = y - TAG_H / 2;
    ctx.fillStyle = '#0a0c14';
    roundRect(ctx, left, top, w, TAG_H, 9);
    ctx.fill();
    ctx.save();
    ctx.clip();
    const color = soldierColor(u.team, 0);
    ctx.fillStyle = shade(color, -0.2);
    ctx.fillRect(left, top, (w * u.hp) / MAX_HP, TAG_H);
    ctx.restore();
    ctx.strokeStyle = shade(color, 0.3);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(u.name, x, y + 1);
  });
}

// A canopy of three panels, swaying a little, with its lines down to the shoulders.
export function drawChute(ctx, u, t) {
  ctx.save();
  ctx.translate(u.x, u.y - 18);
  ctx.rotate(Math.sin(t * 2 + u.id) * 0.08);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK_SOFT;
  ctx.beginPath();
  for (const x of [-36, -12, 12, 36]) {
    ctx.moveTo(0, 0);
    ctx.lineTo(x, -44);
  }
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (const [x, k] of [[-24, 0], [0, 0.55], [24, 0]]) {
    ctx.beginPath();
    ctx.moveTo(x - 12, -44);
    ctx.quadraticCurveTo(x * 1.2 - 12, -72, 0, -80);
    ctx.quadraticCurveTo(x * 1.2 + 12, -72, x + 12, -44);
    ctx.quadraticCurveTo(x, -52, x - 12, -44);
    ctx.fillStyle = shade(u.color, k);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Where he aims: three dots while he only looks, an arrow that grows with the power while he pulls.
export function drawPull(ctx, { unit: u, power, charging }) {
  const c = bodyCentre(u);
  const d = aimDir(u);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(Math.atan2(d.y, d.x));
  ctx.beginPath();
  if (charging) {
    const tip = 60 + power * 100;
    ctx.moveTo(26, -2);
    ctx.lineTo(tip - 18, -6);
    ctx.lineTo(tip - 18, -13);
    ctx.lineTo(tip, 0);
    ctx.lineTo(tip - 18, 13);
    ctx.lineTo(tip - 18, 6);
    ctx.lineTo(26, 2);
    ctx.closePath();
  } else {
    for (const x of [30, 42, 54]) {
      ctx.moveTo(x + 3, 0);
      ctx.arc(x, 0, 3, 0, Math.PI * 2);
    }
  }
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = shade(u.color, 0.25);
  ctx.fill();
  ctx.restore();
}

// Two seconds of ring around everybody who drops in: it closes in on him, so the eye follows.
export function drawDropRings(ctx, living, drops, dt) {
  ageDrops(drops, dt);
  for (const u of living) {
    if (!drops.has(u.id)) continue;
    const k = 1 - drops.get(u.id) / DROP_RING;
    const c = bodyCentre(u);
    ctx.beginPath();
    ctx.arc(c.x, c.y, 62 + 90 * k * k, 0, Math.PI * 2);
    for (const [w, color] of [[11, INK_SOFT], [6, u.color]]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  }
}
