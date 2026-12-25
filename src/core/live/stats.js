// What every soldier did, read off the events of a tick: for the awards at the end of a match, and
// for the numbers on his player's phone.
import { bodyCentre } from '../explode.js';

const SOLDIER_LENGTH = 20; // px, the measure of a long shot

// longest: soldier lengths from where he fired to the farthest enemy he hit; self: hp his own
// blasts cost him; from: where he last fired. The lock gives him one shot at a time, so that is
// where every hit of his comes from.
export const newTally = () => ({ kills: 0, deaths: 0, longest: 0, self: 0, from: null });

// Run at the end of every tick of a round, the deciding one included; `events` are that tick's.
export function stepStats({ teams, live: { stats } }, events) {
  const units = teams.flatMap((t) => t.units);
  const unitOf = (id) => units.find((u) => u.id === id);
  const enemies = (a, b) => unitOf(a).team !== unitOf(b).team;
  function tallyOf(id) {
    if (!stats.has(id)) stats.set(id, newTally());
    return stats.get(id);
  }
  for (const e of events) {
    if (e.type === 'fire') tallyOf(e.by).from = bodyCentre(unitOf(e.by));
    if (e.type === 'damage' && e.by !== null) {
      const t = tallyOf(e.by);
      if (e.by === e.unit) t.self += e.amount;
      else if (enemies(e.by, e.unit)) {
        const length = Math.hypot(e.x - t.from.x, e.y - t.from.y) / SOLDIER_LENGTH;
        t.longest = Math.max(t.longest, Math.round(length));
      }
    }
    if (e.type === 'death') {
      tallyOf(e.unit).deaths += 1;
      if (e.by !== null && enemies(e.by, e.unit)) tallyOf(e.by).kills += 1;
    }
  }
}
