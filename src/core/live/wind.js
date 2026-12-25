// The wind of a round, which turns every 20 s.
import { between } from '../rng.js';

const WIND_EVERY = 20; // s
const WIND_NOTICE = 2; // s from the announcement to the change

// Seconds until the wind changes, and to what (null until it is announced).
export const calmWind = () => ({ left: WIND_EVERY, wind: null });

export function stepWind(world, dt, rng) {
  const { nextWind } = world.live;
  nextWind.left -= dt;
  if (nextWind.wind === null && nextWind.left <= WIND_NOTICE) {
    nextWind.wind = between(rng, -1, 1) * world.level.windMax;
    world.events.push({ type: 'wind', soon: true, wind: nextWind.wind });
  }
  if (nextWind.left > 0) return;
  world.wind = nextWind.wind;
  world.events.push({ type: 'wind', soon: false, wind: world.wind });
  world.live.nextWind = calmWind();
}
