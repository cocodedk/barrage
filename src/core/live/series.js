// A match: best of three rounds, each on a level of its own. A drawn round does not count and is
// played again.
import { pick } from '../rng.js';
import { newTally } from './stats.js';

export const WINS_NEEDED = 2;
const AWARDS = ['kills', 'longest', 'self']; // the tallies' fields that win one, in this order

// round: the one being played; wins: per team; levels: played so far; tallies: soldier id -> what
// he did in all rounds, with his name, team and colour, since he may be gone by the end.
export const newSeries = () => ({ round: 0, wins: [0, 0], levels: [], tallies: new Map() });

// Starts the next round and returns its level. `last` is not picked either: a new match opens
// somewhere else than the old one ended.
export function nextRound(series, levels, last, rng) {
  const level = pick(rng, levels.filter((l) => l !== last && !series.levels.includes(l)));
  series.levels.push(level);
  series.round = series.wins[0] + series.wins[1] + 1;
  return level;
}

// Books the finished round of `world`.
export function bookRound({ wins, tallies }, { winner, teams, live }) {
  if (winner !== 'draw') wins[winner] += 1;
  for (const { id, name, team, color } of teams.flatMap((t) => t.units)) {
    const sum = tallies.get(id) ?? newTally();
    const round = live.stats.get(id) ?? newTally();
    tallies.set(id, {
      name, team, color,
      kills: sum.kills + round.kills,
      deaths: sum.deaths + round.deaths,
      longest: Math.max(sum.longest, round.longest),
      self: sum.self + round.self,
    });
  }
}

export const isDecided = ({ wins }) => wins.includes(WINS_NEEDED);

// [{ kind, value, winners: [tally] }]: equals share an award, and one nobody earned is left out.
export function awards({ tallies }) {
  const all = [...tallies.values()];
  return AWARDS
    .map((kind) => ({ kind, value: Math.max(...all.map((t) => t[kind])) }))
    .filter(({ value }) => value > 0)
    .map(({ kind, value }) => ({ kind, value, winners: all.filter((t) => t[kind] === value) }));
}
