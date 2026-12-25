// How close the round is to its end, 0 to 1: the weaker team's soldiers and lives set it, 1 for the
// very last one.
export function tension({ live, teams }) {
  const left = teams.map((t) => live.lives[t.id] + t.units.filter((u) => u.alive).length);
  return 1 / Math.max(1, Math.min(...left));
}
