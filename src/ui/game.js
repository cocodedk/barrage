// One match: the world, its renderer and effects, and the fixed-step logic that drives it.
// Events drain every tick into fx, audio and the terrain canvas.
import { createWorld, stepWorld } from '../core/world.js';
import { endMatch } from '../core/turns.js';
import { aiTick, createAi } from '../core/ai.js';
import { inFlight } from '../core/weapons.js';
import { makeRng } from '../core/rng.js';
import { createFx } from '../fx/fx.js';
import { createCamera, stepCamera } from '../fx/camera.js';
import { createView, drawFrame, replayTerrain, warmFrame } from './view.js';
import { play, soundForEvent } from './audio.js';
import { createControls, humanIntents, resetControls } from './controls.js';
import { endTick } from './input.js';
import { fxRng, runTicks, showEvent } from './run.js';
import { unlockLevel } from './storage.js';

const ATTRACT_SKILL = 0.75;
const ATTRACT_REST = 3; // s the title battle stands still once it is over

// opts.attract: AI vs AI with no HUD and no sound (the title screen's backdrop).
// m.pilot (set by the demo) supplies every tick's intents in place of the AI or the player.
export function createMatch(canvas, level, mode, seed, opts = {}) {
  const m = {
    level, mode, seed, attract: !!opts.attract, rng: makeRng(seed),
    fxRng: fxRng(seed),
    controls: createControls(), pilot: null, replays: 0,
  };
  freshRun(m, m.rng);
  m.view = createView(canvas, level, m.world, m.attract);
  m.view.showHud = !m.attract;
  drain(m); // createWorld already announced the first turn
  warmFrame(m.view, m.world, m.fx, m.cam);
  return m;
}

// A new battle on the match's level: world (the computer on both sides of an attract match),
// effects, camera and the AI's plan, all fresh.
function freshRun(m, worldRng) {
  m.world = createWorld(m.level, m.mode, worldRng);
  if (m.attract) for (const t of m.world.teams) t.ai = { skill: ATTRACT_SKILL };
  Object.assign(m, { fx: createFx(), cam: createCamera(), ai: createAi(), acc: 0, overTime: 0 });
}

// Once the title battle is over, fight it again on the same battlefield. The same seed grows the
// same ground, so the view restores its kept bake rather than baking again; a fresh rng makes
// it a new battle.
export function replayAttract(m) {
  if (m.world.winner == null || m.overTime <= ATTRACT_REST) return;
  freshRun(m, makeRng(m.seed));
  m.rng = makeRng(m.seed + ++m.replays);
  replayTerrain(m.view);
  drain(m);
}

function drain(m) {
  const { world } = m;
  for (const ev of world.events) {
    showEvent(m, ev);
    if (ev.type === 'turn') resetControls(m.controls); // the next airstrike marker starts at the new soldier
    if (m.attract) continue;
    if (ev.type === 'win' && m.mode === 'campaign' && ev.winner === 0) unlockLevel(m.level.id + 1); // saved now, not when the card shows
    if (ev.type === 'win') play(m.mode === 'campaign' && ev.winner !== 0 ? 'lose' : 'win'); // computer won: no fanfare
    else soundForEvent(ev);
  }
  world.events.length = 0;
}

function tick(m, input, dt) {
  const { world } = m;
  let intents = {};
  if (world.winner == null) {
    if (m.pilot) intents = m.pilot.intents(m, input, dt); // the demo: its script, or the player
    else if (world.teams[world.turn.team].ai) intents = aiTick(m.ai, world, dt, m.rng);
    else if (input) intents = humanIntents(m.controls, input, world, m.view, m.cam, dt);
  }
  m.view.cursor = intents.marker ?? null; // the airstrike target, while one is being aimed
  if (input) endTick(input);
  stepWorld(world, dt, intents, m.rng);
  m.pilot?.after(m, dt); // sees this tick's events before they drain
  drain(m);
}

// Advance by one real frame. input is null when nobody may play (attract mode, pause).
export function stepMatch(m, realDt, input) {
  runTicks(m, realDt, (dt) => tick(m, input, dt));
  if (m.world.winner != null) m.overTime += realDt;
}

export function drawMatch(m, realDt, t) {
  stepCamera(m.cam, m.world.projectiles.find(inFlight) || null, realDt); // not planted dynamite
  drawFrame(m.view, m.world, m.fx, m.cam, t);
}

// Debug: end the round now with `team` as the winner.
export function forceWin(m, team) {
  const { world } = m;
  if (world.winner != null) return;
  for (const u of world.teams[1 - team].units) {
    u.hp = 0;
    u.alive = false;
  }
  world.projectiles.length = 0;
  endMatch(world, team);
  drain(m);
}
