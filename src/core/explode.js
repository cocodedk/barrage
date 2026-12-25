// Explosions, damage and death. Knows nothing about turns or movement.
export const REACH = 8; // a body this far beyond the blast radius still feels it
const DEATH_BLAST = { r: 25, damage: 15 };
const KNOCKBACK = 6; // px/s of push per point of damage at the centre
const MIN_KICK = 40; // pushes weaker than this leave a grounded soldier standing
const LIFT = 0.45; // upward bias of every push

// Centre of a soldier's body, where blasts measure their distance to.
export const bodyCentre = (unit) => ({ x: unit.x, y: unit.y - 10 });

// Damage left at distance d from the centre of a blast of radius r.
export const blastDamage = (damage, r, d) => Math.max(0, Math.round(damage * (1 - d / r)));

// Take hp off a living soldier and report it, with whose blast it was (null for a fall). Death
// itself is settled by resolveDeaths.
export function hurt(world, unit, amount, by = null) {
  if (!unit.alive || amount <= 0) return;
  unit.hp = Math.max(0, unit.hp - amount);
  world.events.push({ type: 'damage', unit: unit.id, amount, by, ...bodyCentre(unit) });
}

function push(unit, dx, dy, d, strength) {
  let nx = d ? dx / d : 0;
  let ny = (d ? dy / d : -1) - LIFT;
  const norm = Math.hypot(nx, ny);
  nx /= norm;
  ny /= norm;
  unit.vx += nx * strength;
  if (unit.onGround && strength < MIN_KICK && ny * strength >= 0) return; // pressed into the ground
  if (unit.onGround) unit.peakY = unit.y; // a fall is measured from where he left the ground
  unit.onGround = false;
  unit.vy += ny * strength;
}

// The death event for `u` (already marked dead). decisive: it left his team with nobody
// standing (in party mode also without lives, in a round still undecided), so it is the kill that
// decides the match (the fx slow motion keys off it). by: the soldier who gets the credit, null if
// nobody ever hit him.
export function deathEvent(world, u, y = u.y) {
  const { live } = world;
  const open = !live || (live.phase === 'fight' && live.lives[u.team] === 0);
  const decisive = open && !world.teams[u.team].units.some((v) => v.alive);
  return { type: 'death', unit: u.id, x: u.x, y, decisive, by: u.lastHitBy };
}

// Soldiers at 0 hp die: a death event, then a small blast of their own, which counts for
// whoever killed them.
export function resolveDeaths(world) {
  const dying = [];
  for (const team of world.teams) {
    for (const u of team.units) if (u.alive && u.hp <= 0) dying.push(u);
  }
  for (const u of dying) u.alive = false;
  for (const u of dying) world.events.push(deathEvent(world, u));
  for (const u of dying) explode(world, u.x, u.y - 8, DEATH_BLAST.r, DEATH_BLAST.damage, u.lastHitBy);
}

// Carve a crater, hurt and shove every living soldier within r + 8 of (x, y), except those still
// under a parachute.
// Damage falls off linearly: damage * (1 - d / r). `by` is the id of the soldier whose blast it
// is. `direct` (a unit id) takes full damage, for hitscan hits that land on the body edge.
export function explode(world, x, y, r, damage, by = null, direct = null) {
  world.terrain.carve(x, y, r);
  world.events.push({ type: 'explosion', x, y, r });
  world.events.push({ type: 'crater', x, y, r });
  for (const team of world.teams) {
    for (const u of team.units) {
      if (!u.alive || u.chute) continue;
      const c = bodyCentre(u);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d >= r + REACH && u.id !== direct) continue;
      const amount = u.id === direct ? damage : blastDamage(damage, r, d);
      u.lastHitBy = by; // for the damage and the push, and whatever they lead to
      hurt(world, u, amount, by);
      const fall = Math.max(0, 1 - d / (r + REACH));
      push(u, c.x - x, c.y - y, d, fall * Math.max(amount, damage * 0.3) * KNOCKBACK);
    }
  }
  resolveDeaths(world);
}
