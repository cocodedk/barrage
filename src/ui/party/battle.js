// One round on the screen: match.js moves the world, this draws it, with its effects and sounds.
import { createFx } from '../../fx/fx.js';
import { createCamera } from '../../fx/camera.js';
import { clamp } from '../../core/math.js';
import { locked } from '../../core/live/hands.js';
import { createView, drawFrame, warmFrame } from '../view.js';
import { play, soundForEvent } from '../audio.js';
import { fxRng, newSeed, runTicks, showEvent } from '../run.js';
import { CRATES } from '../crates-view.js';
import { W } from '../sprites.js';
import { drawPartyHud } from './hud.js';

const PICKUP_TIME = 1.8; // s a pickup's name floats up
const PICKUP_EDGE = 100; // px from the world's sides that keep the whole name in sight

export function createBattle(canvas, world) {
  const b = {
    world, fx: createFx(), fxRng: fxRng(newSeed()), acc: 0, overTime: 0,
    cam: createCamera(), // never moves: eight players need to see eight soldiers
  };
  b.view = createView(canvas, world.level, world, false, { hud: drawPartyHud, locked });
  drain(b); // everybody's first drop
  warmFrame(b.view, world, b.fx, b.cam);
  return b;
}

const SHOW = {
  drop(b, ev) { b.view.onDrop(ev.unit); },
  wind(b, ev) { b.view.hud.nextWind = ev.soon ? ev.wind : null; },
  pickup({ fx }, { kind, x, y }) {
    const { label, color } = CRATES[kind];
    const inside = clamp(x, PICKUP_EDGE, W - PICKUP_EDGE);
    fx.floaters.push({ x: inside, y: y - 60, vy: -40, text: label, color, life: PICKUP_TIME, max: PICKUP_TIME });
  },
  win() { play('win'); },
};

function drain(b) {
  for (const ev of b.world.events) {
    showEvent(b, ev);
    soundForEvent(ev);
    SHOW[ev.type]?.(b, ev);
  }
  b.world.events.length = 0;
}

// Advance by one real frame; tick(dt) steps the world.
export function stepBattle(b, realDt, tick) {
  runTicks(b, realDt, (dt) => {
    tick(dt);
    drain(b);
  });
  if (b.world.winner != null) b.overTime += realDt;
}

export const drawBattle = (b, t) => drawFrame(b.view, b.world, b.fx, b.cam, t);
