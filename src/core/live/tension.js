// How close the round is to its end, 0 to 1. It never falls: a drop only turns a life into a
// soldier, and the tide only rises.

// The weaker team's soldiers and lives set it, 1 for the very last one; the share of the world the
// tide has taken adds to that.
export function tension({ live, teams, level, liquidY }) {
  const left = teams.map((t) => live.lives[t.id] + t.units.filter((u) => u.alive).length);
  const strain = 1 / Math.max(1, Math.min(...left));
  const flood = Math.min(1, 1 - liquidY / level.liquid.y);
  return 1 - (1 - strain) * (1 - flood);
}
