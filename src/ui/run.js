// What the turn game and the party share around a match: fixed-step logic, an event's effects, a level baked
// behind its card, and the frame loop.
import { TICK } from '../core/world.js';
import { makeRng } from '../core/rng.js';
import { stepFx } from '../fx/fx.js';
import { applyEvent } from '../fx/react.js';

const MAX_STEPS = 6; // per frame; beyond this the game slows instead of spiralling
const MIN_LOADING = 0.7; // s the level card stays up, so it reads as a moment, not a flicker
const MAX_FRAME = 0.1; // s; a tab switch is not a 10 s step
export const ROUND_END_DELAY = 2.2; // s after the deciding blast before the round-end card

export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
export const fxRng = (seed) => makeRng(seed ^ 0x9e3779b9); // effects draw from their own stream

// Advance m = { acc, fx, world } by one real frame. Logic runs in 1/60 s ticks from an accumulator;
// each tick's dt is scaled by fx.timeScale (slow motion).
export function runTicks(m, realDt, tick) {
  m.acc += realDt;
  let n = 0;
  while (m.acc >= TICK && n < MAX_STEPS) {
    tick(TICK * m.fx.timeScale);
    m.acc -= TICK;
    n++;
  }
  if (n === MAX_STEPS) m.acc = 0;
  stepFx(m.fx, realDt, m.world.terrain);
}

export function showEvent(m, ev) {
  applyEvent(m.fx, ev, m.fxRng, m.world.level, m.world);
  if (ev.type === 'crater') m.view.onCrater(ev.x, ev.y, ev.r);
}

export const afterPaint = (fn) => requestAnimationFrame(() => requestAnimationFrame(fn));

// Baking a level stalls the page, so it waits until the loading card just shown is on the screen. Then
// done(make()), unless wanted() no longer holds.
export function behindCard(wanted, make, done) {
  const t0 = performance.now();
  afterPaint(() => {
    if (!wanted()) return;
    const made = make();
    const wait = Math.max(0, MIN_LOADING * 1000 - (performance.now() - t0));
    setTimeout(() => wanted() && done(made), wait);
  });
}

// frame(dt, t) on every animation frame, in seconds.
export function startLoop(frame) {
  let last = null;
  requestAnimationFrame(function loop(now) {
    const t = now / 1000;
    const dt = last == null ? 0 : Math.min(MAX_FRAME, t - last);
    last = t;
    frame(dt, t);
    requestAnimationFrame(loop);
  });
}
