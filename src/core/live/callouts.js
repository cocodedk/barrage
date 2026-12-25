// The moments worth shouting about, read off the deaths of one tick. One death can be several of
// them at once, a kill and a revenge and a swim; which one is shown first is up to the screen.
const DOUBLE_TIME = 5; // s between two kills that make a double

// killTime: killer -> when he last killed; killer: victim -> who killed him last, until he has had
// his revenge; stood: the teams whose last stand has been called.
export const newRecord = () => ({ killTime: new Map(), killer: new Map(), stood: new Set() });

function callDeath(world, { unit: victim, by, y }) {
  if (by === null) return;
  const { time, record: { killTime, killer } } = world.live;
  const call = (kind) => world.events.push({ type: 'callout', kind, unit: by, victim });
  if (by === victim) {
    call('own-goal');
    return;
  }
  call('kill');
  if (!killer.size) call('first-blood');
  if (time - killTime.get(by) < DOUBLE_TIME) {
    call('double');
    killTime.delete(by); // the next kill starts a new pair
  } else killTime.set(by, time);
  if (killer.get(by) === victim) {
    call('revenge');
    killer.delete(by);
  }
  killer.set(victim, by);
  if (y >= world.liquidY) call('swim');
}

// One soldier left and no lives, so nobody waits either. Every team starts with at least three
// lives, so he has always outlived a comrade or a life of his own.
function callLastStand({ live, events }, team) {
  const standing = team.units.filter((u) => u.alive);
  if (standing.length !== 1 || live.lives[team.id] > 0 || live.record.stood.has(team.id)) return;
  live.record.stood.add(team.id);
  events.push({ type: 'callout', kind: 'last-stand', unit: standing[0].id, victim: null });
}

// Run at the end of every tick of a round, the deciding one included; `events` are that tick's.
export function stepCallouts(world, events) {
  for (const e of events) if (e.type === 'death') callDeath(world, e);
  if (world.live.phase === 'over') return;
  for (const team of world.teams) callLastStand(world, team);
}
