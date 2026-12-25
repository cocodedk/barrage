// Shared lives: every drop costs the team one, a dead soldier waits for the next, and the round
// ends when a team has nobody standing and no lives left.
import { dropIn } from './drop.js';

const LIVES_PER_SOLDIER = 3;
export const DROP_WAIT = 3; // s

// Both teams get what the larger one needs, so 1 against 3 is fair.
export function startingLives(teams) {
  const lives = LIVES_PER_SOLDIER * Math.max(...teams.map((t) => t.units.length));
  return teams.map(() => lives);
}

// A late player's lives join his team's, but the first drop is his own, not a teammate's who is out.
export function reinforce({ live }, { id, team }) {
  live.lives[team] += LIVES_PER_SOLDIER;
  live.waiting.push({ unit: id, left: DROP_WAIT });
}

// team: given at the start of a round, when everybody drops in on his team's own half.
export function enter(world, u, rng, team) {
  world.live.lives[u.team] -= 1;
  dropIn(world, u, rng, team);
}

// Every dead soldier waits for a life of his own; when none is left over, he is out.
function queueDead({ live, teams }) {
  const waits = (u) => live.waiting.some((w) => w.unit === u.id);
  for (const { id, units } of teams) {
    let free = live.lives[id] - units.filter(waits).length;
    for (const u of units) {
      if (u.alive || waits(u) || free <= 0) continue;
      live.waiting.push({ unit: u.id, left: DROP_WAIT });
      free -= 1;
    }
  }
}

function settleRound(world) {
  const { live, teams } = world;
  const gone = teams.map((t) => live.lives[t.id] === 0 && !t.units.some((u) => u.alive));
  if (!gone[0] && !gone[1]) return;
  live.phase = 'over';
  world.winner = gone[0] && gone[1] ? 'draw' : gone[0] ? 1 : 0;
  world.events.push({ type: 'win', winner: world.winner });
}

// Run once per tick, after everything that can kill.
export function stepLives(world, dt, rng) {
  const { live, teams } = world;
  if (live.phase === 'over') return;
  for (const w of live.waiting) w.left -= dt;
  const due = live.waiting.filter((w) => w.left <= 0).map((w) => w.unit);
  live.waiting = live.waiting.filter((w) => w.left > 0);
  for (const u of teams.flatMap((t) => t.units)) if (due.includes(u.id)) enter(world, u, rng);
  queueDead(world);
  settleRound(world);
}
