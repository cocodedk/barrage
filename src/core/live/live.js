// Party mode: one world for everybody at once, in real time. There are no turns (no world.turn);
// its own state is in world.live.
import { generateTerrain } from '../terrain-gen.js';
import { createUnit, stepUnit } from '../units.js';
import { stepProjectiles } from '../projectiles.js';
import { resolveDeaths } from '../explode.js';
import { TEAM_COLORS } from '../world.js';
import { newHands, stepHands } from './hands.js';
import { stepDrop } from './drop.js';
import { startingLives, enter, reinforce, stepLives } from './lives.js';
import { firstCrate, stepCrates } from './crates.js';
import { stepCredit } from './credit.js';
import { newRecord, stepCallouts } from './callouts.js';
import { stepStats } from './stats.js';
import { calmWind, stepWind, stepTide } from './tide.js';

export const TEAM_NAMES = ['Blue', 'Red'];

// Not in the world until a drop brings him in.
const createSoldier = ({ id, name, team, color }) => ({
  ...createUnit(id, team, 0, 0, 1), alive: false, name, color, chute: false, creditLeft: 0,
  hands: newHands(),
});

// players: [{ id, name, team, color }], one soldier each; a soldier's id is his player's.
export function createLive(level, players, rng) {
  const soldiers = players.map(createSoldier);
  const teams = TEAM_NAMES.map((name, id) => ({
    id, name, color: TEAM_COLORS[id], units: soldiers.filter((u) => u.team === id),
  }));
  const world = {
    level, terrain: generateTerrain(level.terrain, rng), gravity: level.gravity, wind: 0,
    liquidY: level.liquid.y, teams, projectiles: [], events: [], winner: null,
    live: {
      phase: 'fight', time: 0, lives: startingLives(teams), waiting: [], crates: [], stats: new Map(),
      nextWind: calmWind(), nextCrate: firstCrate(), record: newRecord(),
    },
  };
  for (const u of soldiers) enter(world, u, rng, u.team);
  return world;
}

// A player who comes during the round brings his own lives and enters by the next drop.
export function joinLive(world, player) {
  world.teams[player.team].units.push(createSoldier(player));
  reinforce(world, player);
}

const NO_INPUT = {};

// One fixed tick. inputs: Map(unit id -> { dir, jump, weapon, aim, fire }), what each phone wants
// on this very tick: `aim` for as long as the pull lasts, `fire` and `jump` once. A soldier without
// input stands still.
export function stepLive(world, dt, inputs, rng) {
  const before = world.events.length;
  const fighting = world.live.phase === 'fight';
  world.live.time += dt;
  stepWind(world, dt, rng);
  stepTide(world);
  const inputOf = (u) => inputs.get(u.id) ?? NO_INPUT;
  const units = world.teams.flatMap((t) => t.units);
  for (const u of units.filter((v) => v.alive)) {
    const input = inputOf(u);
    const dir = Math.sign(input.dir) || 0;
    if (u.chute) stepDrop(world, u, dt, dir);
    else stepUnit(world, u, dt, { dir, jump: !!input.jump });
  }
  resolveDeaths(world);
  for (const u of units) stepHands(world, u, inputOf(u), dt);
  stepProjectiles(world, dt, rng);
  stepCrates(world, dt, rng);
  stepLives(world, dt, rng);
  const events = world.events.slice(before);
  stepCredit(world, events, dt);
  if (!fighting) return;
  stepCallouts(world, events);
  stepStats(world, events);
}
