// Party mode: one world for everybody at once, in real time. There are no turns (no world.turn);
// its own state is in world.live.
import { generateTerrain, spawnPoints } from '../terrain-gen.js';
import { createUnit, stepUnit } from '../units.js';
import { stepProjectiles } from '../projectiles.js';
import { resolveDeaths } from '../explode.js';
import { TEAM_COLORS } from '../world.js';
import { newHands, stepHands } from './hands.js';

const TEAM_NAMES = ['Blue', 'Red'];

const createSoldier = ({ id, name, team, color }, x, y) => ({
  ...createUnit(id, team, x, y, 1), name, color, hands: newHands(),
});

// players: [{ id, name, team, color }], one soldier each; a soldier's id is his player's.
export function createLive(level, players, rng) {
  const terrain = generateTerrain(level.terrain, rng);
  const spots = spawnPoints(terrain, players.length, rng, level.liquid.y);
  const units = players.map((p, i) => createSoldier(p, spots[i].x, spots[i].y));
  const teams = TEAM_NAMES.map((name, id) => ({
    id, name, color: TEAM_COLORS[id], units: units.filter((u) => u.team === id),
  }));
  return {
    level, terrain, gravity: level.gravity, wind: 0, liquidY: level.liquid.y,
    teams, projectiles: [], events: [], winner: null,
    live: { phase: 'fight', time: 0, crates: [], stats: {} },
  };
}

const NO_INPUT = {};

// One fixed tick. inputs: Map(unit id -> { dir, jump, weapon, aim, fire }), what each phone wants
// on this very tick: `aim` for as long as the pull lasts, `fire` and `jump` once. A soldier without
// input stands still.
export function stepLive(world, dt, inputs, rng) {
  world.live.time += dt;
  const inputOf = (u) => inputs.get(u.id) ?? NO_INPUT;
  const units = world.teams.flatMap((t) => t.units);
  for (const u of units) {
    const { dir, jump } = inputOf(u);
    stepUnit(world, u, dt, { dir: Math.sign(dir) || 0, jump: !!jump });
  }
  resolveDeaths(world);
  for (const u of units) stepHands(world, u, inputOf(u), dt);
  stepProjectiles(world, dt, rng);
}
