// Crates: every 20 s one parachutes in, with an airstrike, a dynamite or some health. Whoever
// touches it has it; the liquid takes the rest.
import { MAX_HP } from '../units.js';
import { pick } from '../rng.js';
import { DROP_Y, FALL_SPEED, dropColumn } from './drop.js';

const CRATE_EVERY = 20; // s
const HEALTH = 'health';
const KINDS = ['airstrike', 'dynamite', HEALTH];
const HEALTH_HP = 50;
const REACH = 20; // px between his feet and the foot of the crate

// Seconds until the next crate, and its id.
export const firstCrate = () => ({ left: CRATE_EVERY, id: 1 });

function sendCrate(world, dt, rng) {
  const { crates, nextCrate, phase } = world.live;
  nextCrate.left -= dt;
  if (nextCrate.left > 0 || phase === 'over') return;
  const crate = { id: nextCrate.id, x: dropColumn(world, rng), y: DROP_Y, kind: pick(rng, KINDS), landed: false };
  crates.push(crate);
  world.events.push({ type: 'crate', id: crate.id, x: crate.x, kind: crate.kind });
  Object.assign(nextCrate, { left: CRATE_EVERY, id: crate.id + 1 });
}

// Down 1 px at a time until the ground holds it; a crater under it sends it on its way again.
function fall({ terrain }, c, dt) {
  const held = () => terrain.solid(c.x, c.y + 1);
  for (let rem = FALL_SPEED * dt; rem > 0 && !held(); rem -= 1) c.y += Math.min(rem, 1);
  c.landed = held();
}

function take(world, u, { kind, x, y }) {
  if (kind === HEALTH) u.hp = Math.min(MAX_HP, u.hp + HEALTH_HP);
  else u.hands.stock[kind] += 1;
  world.events.push({ type: 'pickup', unit: u.id, kind, x, y });
}

// Run after everything that can kill or dig.
export function stepCrates(world, dt, rng) {
  sendCrate(world, dt, rng);
  const living = world.teams.flatMap((t) => t.units).filter((u) => u.alive);
  world.live.crates = world.live.crates.filter((c) => {
    fall(world, c, dt);
    if (c.y >= world.liquidY) return false;
    const near = living.filter((u) => Math.hypot(u.x - c.x, u.y - c.y) < REACH);
    if (near.length) take(world, pick(rng, near), c);
    return !near.length;
  });
}
