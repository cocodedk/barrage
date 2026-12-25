// The moments that fill the whole phone with one colour.
const DEATH_RED = '#ff1f2d';

const HERE = ['alive', 'paused', 'lost']; // states a soldier in the fight can come back from

// The colour between two "you" messages: red for a hit that kills, the soldier's own when he comes into the fight.
export function flashFor(was, now) {
  if (was?.hp > 0 && now.hp <= 0) return DEATH_RED;
  const waited = was && !HERE.includes(was.state);
  return waited && now.state === 'alive' ? now.color : null;
}
