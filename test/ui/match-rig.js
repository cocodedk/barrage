// A party without its pictures and without a server: messages go in, what the phones would get is written down.
import { TICK } from '../../src/core/world.js';
import { makeRng } from '../../src/core/rng.js';
import { createMatch } from '../../src/ui/party/match.js';

export const join = (id, team, more) => ({ type: 'joined', id, name: `P${id}`, team, back: false, ...more });

// A match that has heard `messages`; m.heard() gives what went out since it was last called.
export function match(...messages) {
  const sent = [];
  const m = createMatch((msg) => sent.push(msg), makeRng(3));
  m.heard = () => sent.splice(0);
  m.last = (id) => m.heard().filter((msg) => msg.id === id).at(-1);
  messages.forEach(m.receive);
  return m;
}
export const BOTH = [join(1, 0), join(2, 1)];

// From a level being loaded to the fight.
export function begin(m) {
  m.enter();
  m.countDown();
  while (m.phase === 'countdown') run(m, 1);
}

// The round ends on the next tick: for `winner`, a team, or in a draw.
export function end(m, winner) {
  for (const { id, units } of m.world.teams) {
    if (id === winner) continue;
    m.world.live.lives[id] = 0;
    for (const u of units) Object.assign(u, { chute: false, hp: 0 });
  }
  run(m, 1);
}

// Two players in a round, both on the ground.
export function fighting() {
  const m = match(...BOTH, { type: 'start' });
  begin(m);
  for (const u of soldiers(m)) {
    const x = u.id * 600;
    const y = m.world.terrain.surfaceY(x) - 1;
    Object.assign(u, { chute: false, x, y, peakY: y });
  }
  run(m, 5);
  m.heard();
  return m;
}
export const soldiers = (m) => m.world.teams.flatMap((t) => t.units);
export const soldier = (m, id) => soldiers(m).find((u) => u.id === id);
export const run = (m, ticks) => { for (let i = 0; i < ticks; i++) m.tick(TICK); };
