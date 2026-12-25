// The weather of a round: a wind that turns every 20 s, and a tide that rises from 2:00 until
// there is nothing left to stand on.
import { between } from '../rng.js';

export const TIDE_START = 120; // s into the round
const TIDE_SPEED = 10; // px/s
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

// The surface only depends on the clock. A finished round leaves its winner standing.
export function stepTide(world) {
  const { live, level } = world;
  if (live.time <= TIDE_START || live.phase === 'over') return;
  if (world.liquidY === level.liquid.y) world.events.push({ type: 'tide' });
  world.liquidY = level.liquid.y - TIDE_SPEED * (live.time - TIDE_START);
}
