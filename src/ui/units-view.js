// Soldiers and gravestones, with what belongs to them: HP labels and the active soldier's marker in
// a turn game, name tags, parachutes and drop rings in a party, aim lines in both. Squash and
// flinch come from a small visual state per unit id, fed by what changed since the last frame
// (landing, losing hp).
import { rgba, shade, glow } from './sprites.js';
import { drawSoldier, drawGrave } from './soldier.js';
import { aimers } from './aiming.js';
import { tag, drawAim, drawTarget } from './aim-view.js';
import { drawNameTags, drawChute, drawPull, drawDropRings } from './party-view.js';
import { weaponById } from '../core/weapons.js';
import { activeUnit } from '../core/turns.js';

function visual(v, u, dt) {
  let s = v.unitFx.get(u.id);
  if (!s) {
    s = { vy: 0, ground: u.onGround, hp: u.hp, squash: 0, flinch: 0, walk: 0, walking: false, sx: 1, sy: 1 };
    v.unitFx.set(u.id, s);
  }
  if (!s.ground && u.onGround) s.squash = Math.min(1, 0.3 + Math.abs(s.vy) / 450);
  if (u.hp < s.hp) s.flinch = 1;
  s.vy = u.vy;
  s.ground = u.onGround;
  s.hp = u.hp;
  s.squash = Math.max(0, s.squash - dt * 4);
  s.flinch = Math.max(0, s.flinch - dt * 3.5);
  s.walking = u.onGround && Math.abs(u.vx) > 5;
  if (s.walking) s.walk += dt * 16;
  const q = s.squash * Math.cos((1 - s.squash) * Math.PI * 1.5);
  const stretch = !u.onGround && u.vy < -80 ? 0.1 : 0;
  s.sy = 1 - 0.32 * q + stretch;
  s.sx = 1 + 0.26 * q - stretch * 0.8;
  return s;
}

function label(ctx, u, color) {
  tag(ctx, u.x, u.y - 46, String(Math.ceil(u.hp)), rgba(color, 0.9), shade(color, 0.45));
}

// A bobbing arrow over the soldier whose turn it is, while he aims or retreats.
function turnMarker(ctx, world, t) {
  const u = activeUnit(world);
  const { phase } = world.turn;
  if (!u.alive || (phase !== 'aim' && phase !== 'retreat')) return;
  const color = shade(world.teams[u.team].color, 0.1);
  const y = u.y - 72 + Math.sin(t * 5) * 5;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.6;
  ctx.drawImage(glow(color), u.x - 22, y - 22, 44, 44);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.moveTo(u.x - 10, y - 8);
  ctx.lineTo(u.x + 10, y - 8);
  ctx.lineTo(u.x, y + 6);
  ctx.closePath();
  ctx.fillStyle = shade(color, 0.2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

export function drawUnits(ctx, v, world, fx, t, dt) {
  for (const g of fx.graves) if (g.y < world.liquidY) drawGrave(ctx, g.x, g.y); // a tide covers them
  const units = world.teams.flatMap((team) => team.units);
  const living = units.filter((u) => u.alive);
  const color = (u) => u.color ?? world.teams[u.team].color; // a party soldier has his own shade
  const aims = aimers(world, v.cursor, v.locked);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (world.live) { // behind the soldiers, so neither hides anybody
    drawDropRings(ctx, living, v.drops, dt);
    drawNameTags(ctx, living.filter((u) => u.y > 0)); // a name falls in with its soldier, not before him
  }
  for (const u of units) {
    const s = visual(v, u, dt);
    if (!u.alive) continue;
    if (u.chute) drawChute(ctx, u, t);
    drawSoldier(ctx, u, color(u), s, aims.find((a) => a.unit === u)?.weapon ?? null);
  }
  if (world.turn) for (const u of living) label(ctx, u, color(u));
  for (const a of aims) {
    if (!weaponById(a.weapon).target) (world.live ? drawPull : drawAim)(ctx, a, t);
    else if (a.spot) drawTarget(ctx, a.spot, color(a.unit), t);
  }
  if (world.turn) turnMarker(ctx, world, t);
}
