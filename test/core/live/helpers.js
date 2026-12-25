// A party on flat ground with known soldiers, and a stepping loop.
import { LEVELS } from '../../../src/core/levels.js';
import { makeRng } from '../../../src/core/rng.js';
import { createLive, stepLive } from '../../../src/core/live/live.js';
import { DT, GROUND, setFloor } from '../helpers.js';

const LEVEL = { ...LEVELS[0], drag: 0 };

// `sizes` players per team, ids counting up from 1, Blue first.
export function party(sizes = [1, 1]) {
  const teams = sizes.flatMap((n, team) => Array(n).fill(team));
  const players = teams.map((team, i) => ({ id: i + 1, name: `P${i + 1}`, team, color: `#00000${i}` }));
  return createLive(LEVEL, players, makeRng(1));
}

export const everyone = (world) => world.teams.flatMap((t) => t.units);

// Everybody standing on flat ground at GROUND, 200 px apart from x = 400, in id order.
export function standing(sizes) {
  const world = party(sizes);
  setFloor(world, GROUND);
  everyone(world).forEach((u, i) => {
    Object.assign(u, { x: 400 + 200 * i, y: GROUND - 1, peakY: GROUND - 1, onGround: true, chute: false });
  });
  world.events.length = 0;
  return world;
}

// Step with the same `inputs`, { unit id: input }, on every tick.
export function runLive(world, seconds, inputs = {}, rng = makeRng(7)) {
  const map = new Map(Object.entries(inputs).map(([id, input]) => [Number(id), input]));
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) stepLive(world, DT, map, rng);
}
