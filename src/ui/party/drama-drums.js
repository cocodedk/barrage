// The drums under a round: bars of eight steps, fuller and louder the higher the tension is.
const STEP_TIME = 0.2; // s
const BARS = ['X.......', 'X...x...', 'X.x.X.x.', 'X.x.X.xx', 'XxxxXxxx']; // calm to last stand; X is an accent
const SOFT = 0.55; // of an accent
const CALM = 0.35; // loudness without any tension

// How hard the drum is hit between two times of the round's clock: 0 (not at all) to 1.
export function drumHit(before, now, tension) {
  const step = Math.floor(now / STEP_TIME);
  if (step === Math.floor(before / STEP_TIME)) return 0;
  const bar = BARS[Math.min(BARS.length - 1, Math.floor(tension * BARS.length))];
  const hit = bar[step % bar.length];
  if (hit === '.') return 0;
  return (CALM + (1 - CALM) * tension) * (hit === 'X' ? 1 : SOFT);
}
