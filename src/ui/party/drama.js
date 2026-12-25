// The drama of one round: what the announcer says, how the drums go, how dark it gets, where the camera looks on the
// deciding kill, and which phone buzzes how. No DOM; battle.js draws what stands here.
import { bodyCentre } from '../../core/explode.js';
import { tension } from '../../core/live/tension.js';
import { announce, createAnnouncer, stepAnnouncer } from '../../fx/announcer.js';
import { linesFor } from './announce-text.js';
import { drumHit } from './drama-drums.js';

const BUZZ = { // ms on, off, on ...
  kill: [45, 70, 45], death: [600], landing: [30], crate: [90], tide: [250, 120, 250], heart: [55, 120, 85],
  finale: [800],
};
const HEART_TIME = 0.9; // s from one heartbeat to the next
const TENSE_GLOOM = 0.6; // how dark tension alone makes it, 0 to 1; the tide brings the rest
const GLOOM_RATE = 1.2; // exp ease rate per second

// send(message) reaches the phones through the server; play(name, options) makes a sound.
export function createDrama(world, { send, play, rng }) {
  const { live, teams, level } = world;
  const falling = new Set(); // the ids of everybody under a parachute
  let { time } = live; // as of the last tick
  let over = false;
  const d = {
    news: createAnnouncer(),
    gloom: 0, // 0 to 1
    focus: null, // the deciding kill, while the camera looks at it

    // Run after every tick, with that tick's events.
    tick(events) {
      if (over) return;
      const last = events.find((e) => e.type === 'death' && e.decisive);
      if (last) { // it interrupts the announcer, and the drums and the phones hold their breath
        over = true;
        Object.assign(d, { focus: bodyCentre(last), news: createAnnouncer() });
      } else {
        buzzAll(events);
        const power = drumHit(time, live.time, tension(world));
        if (power) play('drum', { power });
        ({ time } = live);
      }
      for (const line of linesFor(world, events, rng)) announce(d.news, line);
    },

    // Run on every frame, in real time. slow: is the deciding kill's slow motion still on?
    frame(dt, slow) {
      const line = stepAnnouncer(d.news, dt);
      if (line) play(line.kind);
      if (d.focus && !slow) {
        d.focus = null;
        play('win');
        buzz(BUZZ.finale);
      }
      d.gloom += (gloomNow() - d.gloom) * (1 - Math.exp(-GLOOM_RATE * dt));
    },
  };

  function gloomNow() {
    if (over && !d.focus) return 0;
    return tension(world) * TENSE_GLOOM + (world.liquidY < level.liquid.y ? 1 - TENSE_GLOOM : 0);
  }

  function buzz(pattern, ids) { // without ids, everybody
    if (ids?.length !== 0) send({ type: 'buzz', ids, pattern });
  }

  // A phone only feels the last one it gets, so the most personal comes last.
  function buzzAll(events) {
    const dead = events.filter((e) => e.type === 'death');
    const victims = dead.map((e) => e.unit);
    const killers = [...new Set(dead.map((e) => e.by))].filter((id) => id !== null && !victims.includes(id));
    for (const kind of ['crate', 'tide']) if (events.some((e) => e.type === kind)) buzz(BUZZ[kind]);
    // both by the round's own clock, so they rest whenever the round does
    if (Math.floor(live.time / HEART_TIME) !== Math.floor(time / HEART_TIME)) buzz(BUZZ.heart, teams.flatMap(alone));
    buzz(BUZZ.landing, landed(events));
    buzz(BUZZ.kill, killers);
    buzz(BUZZ.death, victims);
  }

  // The last soldier of a team without lives, as a list of one or none.
  function alone({ id, units }) {
    const standing = units.filter((u) => u.alive);
    return standing.length === 1 && live.lives[id] === 0 ? [standing[0].id] : [];
  }

  function landed(events) {
    for (const e of events) if (e.type === 'drop') falling.add(e.unit);
    const down = teams.flatMap((t) => t.units).filter((u) => falling.has(u.id) && !u.chute);
    for (const u of down) falling.delete(u.id);
    return down.filter((u) => u.alive).map((u) => u.id);
  }

  return d;
}
