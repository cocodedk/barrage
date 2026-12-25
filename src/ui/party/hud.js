// The party's heads-up display, sized for a sofa three metres away: each team's shared lives and its players, the
// clock, and the wind. The weapons are on the phones.
import { W, INK, rgba, shade } from '../sprites.js';
import { panel, text, wind } from '../hud.js';
import { DROP_WAIT } from '../../core/live/lives.js';
import { WINS_NEEDED } from '../../core/live/series.js';

const TOP = 20;
const TEAM_W = 500;
const TEAM_H = 116;
const CHIP = 19; // radius of a player's mark
const CHIP_STEP = 52;
const STAR = 15; // radius of the mark of a round won
const STAR_STEP = 38;
const GOLD = '#ffd24a';
const WIND_SCALE = 1.4;

const minutes = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function heart(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.bezierCurveTo(x - r * 1.9, y - r * 0.2, x - r * 0.9, y - r * 1.5, x, y - r * 0.45);
  ctx.bezierCurveTo(x + r * 0.9, y - r * 1.5, x + r * 1.9, y - r * 0.2, x, y + r);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

// One player: lit while he stands, filling up again while he waits for his drop, crossed out for good.
function chip(ctx, u, x, y, wait) {
  const out = !u.alive && !wait;
  ctx.beginPath();
  ctx.arc(x, y, CHIP, 0, Math.PI * 2);
  ctx.fillStyle = u.alive ? u.color : 'rgba(255,255,255,0.1)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = u.alive ? shade(u.color, 0.55) : 'rgba(255,255,255,0.25)';
  ctx.stroke();
  if (wait) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, CHIP, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - wait.left / DROP_WAIT));
    ctx.fillStyle = rgba(u.color, 0.6);
    ctx.fill();
  }
  if (!out) return;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(x - 8, y - 8 * s);
    ctx.lineTo(x + 8, y + 8 * s);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.stroke();
}

// A round won, or the place of one still to win.
function star(ctx, x, y, won) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? STAR * 0.45 : STAR;
    ctx.lineTo(x + r * Math.sin((i * Math.PI) / 5), y - r * Math.cos((i * Math.PI) / 5));
  }
  ctx.closePath();
  ctx.lineWidth = 3;
  ctx.strokeStyle = won ? INK : 'rgba(255,255,255,0.4)';
  ctx.stroke();
  if (!won) return;
  ctx.fillStyle = GOLD;
  ctx.fill();
}

// Mirrored for the team on the right, lives always on the outside.
function teamPanel(ctx, team, { lives, waiting, wins }, right) {
  const left = right ? W - TOP - TEAM_W : TOP;
  const at = (dx) => (right ? left + TEAM_W - dx : left + dx);
  const align = right ? 'right' : 'left';
  panel(ctx, left, TOP, TEAM_W, TEAM_H, rgba(team.color, 0.9), 22);
  heart(ctx, at(56), TOP + 60, 30, lives[team.id] ? team.color : 'rgba(255,255,255,0.18)');
  text(ctx, String(lives[team.id]), at(104), TOP + 62, 84, '#ffffff', align, 900);
  text(ctx, team.name.toUpperCase(), at(226), TOP + 34, 36, shade(team.color, 0.45), align, 900);
  const stars = 226 + ctx.measureText(team.name.toUpperCase()).width + 36;
  for (let i = 0; i < WINS_NEEDED; i++) star(ctx, at(stars + i * STAR_STEP), TOP + 33, i < wins[team.id]);
  team.units.forEach((u, i) => {
    chip(ctx, u, at(226 + CHIP + i * CHIP_STEP), TOP + 80, waiting.find((w) => w.unit === u.id));
  });
}

function windGauge(ctx, world, next, t) {
  const soon = next != null;
  ctx.save();
  ctx.translate(W / 2, TOP + 104);
  ctx.scale(WIND_SCALE, WIND_SCALE);
  ctx.translate(-W / 2, -124); // where the turn game has its gauge
  if (soon) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 14); // it blinks with the wind to come
  wind(ctx, soon ? { wind: next } : world);
  ctx.restore();
}

// hud.nextWind: the wind to come while it is announced, else null.
export function drawPartyHud(ctx, world, hud, t) {
  ctx.textBaseline = 'middle';
  world.teams.forEach((team) => teamPanel(ctx, team, world.live, team.id === 1));
  panel(ctx, W / 2 - 112, TOP, 224, 94, undefined, 22);
  text(ctx, minutes(world.live.time), W / 2, TOP + 50, 72, '#ffffff', 'center', 900);
  windGauge(ctx, world, hud.nextWind, t);
}
