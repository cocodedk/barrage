// The drama of a round without its pictures: which phone buzzes, what sounds, and what the deciding kill does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import { stepLive } from '../../src/core/live/live.js';
import { TIDE_START } from '../../src/core/live/tide.js';
import { createDrama } from '../../src/ui/party/drama.js';
import { DT } from '../core/helpers.js';
import { everyone, party, standing } from '../core/live/helpers.js';

// `world` with its drama; r.run() plays on, r.buzzes() and r.sounds() give what came since they were last called.
function rig(world) {
  const sent = [];
  const played = [];
  const rng = makeRng(5);
  const d = createDrama(world, { send: (m) => sent.push(m), play: (name) => played.push(name), rng });
  return {
    d,
    unit: (id) => everyone(world).find((u) => u.id === id),
    run(secs = DT, slow = false) {
      for (let i = 0; i < Math.round(secs / DT); i++) {
        stepLive(world, DT, new Map(), rng);
        d.tick(world.events.splice(0));
        d.frame(DT, slow);
      }
    },
    buzzes: () => sent.splice(0).map((m) => [m.ids ?? 'all', m.pattern]),
    sounds: () => played.splice(0),
  };
}
const kill = (r, by, victim) => Object.assign(r.unit(victim), { hp: 0, lastHitBy: by });
const idsOf = (buzzes) => buzzes.map(([ids]) => ids);

test('a kill buzzes the killer twice and his victim long, and nobody else', () => {
  const r = rig(standing([2, 2]));
  kill(r, 1, 3);
  r.run();
  const buzzes = r.buzzes();
  assert.deepEqual(idsOf(buzzes), [[1], [3]]);
  assert.deepEqual(buzzes.map(([, pattern]) => pattern.length), [3, 1]);
});

test('a buzz is a message the server passes on', () => {
  const sent = [];
  const world = standing();
  createDrama(world, { send: (m) => sent.push(m), play() {}, rng: makeRng(1) }).tick([{ type: 'crate' }]);
  assert.deepEqual([sent[0].type, sent[0].ids, sent[0].pattern.every(Number.isFinite)], ['buzz', undefined, true]);
});

test('an own goal is one long buzz, not two', () => {
  const r = rig(standing([2, 2]));
  kill(r, 1, 1);
  r.run();
  assert.deepEqual(idsOf(r.buzzes()), [[1]]);
});

test('a death nobody caused buzzes only the dead', () => {
  const r = rig(standing([2, 2]));
  kill(r, null, 2);
  r.run();
  assert.deepEqual(idsOf(r.buzzes()), [[2]]);
});

test('a landing ticks once on the phone of whoever lands', () => {
  const r = rig(party([1, 1]));
  r.run(8);
  assert.deepEqual(idsOf(r.buzzes()).flat().toSorted(), [1, 2]);
});

test('who lands in the liquid only feels his death', () => {
  const r = rig(party([1, 1]));
  r.unit(1).y = 1079;
  r.run();
  assert.equal(r.unit(1).alive, false);
  assert.deepEqual(r.buzzes().map(([ids, pattern]) => [ids, pattern.length]), [[[1], 1]]);
});

test('a crate buzzes everybody', () => {
  const r = rig(standing([2, 2]));
  r.run(20.1);
  assert.deepEqual(idsOf(r.buzzes()), ['all']);
});

test('the tide buzzes everybody, sounds the siren and is announced', () => {
  const world = standing([2, 2]);
  world.live.time = TIDE_START;
  const r = rig(world);
  r.run(0.1);
  assert.deepEqual(idsOf(r.buzzes()), ['all']);
  assert.ok(r.sounds().includes('tide'));
  assert.equal(r.d.news.line.word, 'THE TIDE IS RISING');
});

test('the last stand beats on his phone alone, for as long as he stands alone', () => {
  const world = standing([2, 2]);
  const r = rig(world);
  world.live.lives = [0, 5];
  r.run(2);
  assert.deepEqual(r.buzzes(), [], 'two still stand');
  kill(r, null, 1);
  r.run();
  r.buzzes();
  r.run(3);
  const beats = idsOf(r.buzzes());
  assert.ok(beats.length >= 3 && beats.every((ids) => ids.length === 1 && ids[0] === 2), JSON.stringify(beats));
  world.live.lives = [3, 5]; // a late comrade
  r.run(2);
  assert.deepEqual(r.buzzes(), []);
});

test('the deciding kill silences phones and drums, then everything goes off at once', () => {
  const world = standing();
  world.live.lives = [0, 0];
  const r = rig(world);
  kill(r, 1, 2);
  r.run(1, true);
  assert.deepEqual(r.buzzes(), []);
  assert.ok(!r.sounds().some((s) => s === 'drum' || s === 'win'));
  r.run(2);
  assert.deepEqual(idsOf(r.buzzes()), ['all']);
  assert.deepEqual(r.sounds(), ['win']);
});

test('the camera looks at the deciding kill until the slow motion ends, and never again', () => {
  const world = standing();
  world.live.lives = [0, 0];
  const r = rig(world);
  assert.equal(r.d.focus, null);
  kill(r, 1, 2);
  r.run(DT, true);
  assert.equal(r.d.focus.x, r.unit(2).x);
  r.run();
  assert.equal(r.d.focus, null);
  kill(r, 1, 1);
  r.run(DT, true);
  assert.equal(r.d.focus, null);
});

test('the deciding kill interrupts the announcer', () => {
  const world = standing([2, 1]);
  const r = rig(world);
  kill(r, 2, 1);
  r.run();
  world.live.lives = [0, 0];
  kill(r, 2, 3);
  r.run(DT, true);
  assert.ok(r.d.news.line.story.some((p) => p.text === 'P3'));
});

test('drums rest while the round\'s clock stands still', () => {
  const world = standing();
  const r = rig(world);
  r.run(4);
  assert.ok(r.sounds().includes('drum'));
  for (let i = 0; i < 240; i++) r.d.tick([]);
  assert.deepEqual(r.sounds(), []);
});

test('it gets darker with tension, darker still with the tide, and light again after the end', () => {
  const world = standing([4, 4]);
  const r = rig(world);
  const settle = () => {
    for (let i = 0; i < 600; i++) r.d.frame(DT, false);
    return r.d.gloom;
  };
  const calm = settle();
  world.live.lives = [0, 12];
  const tense = settle();
  world.liquidY -= 1;
  const tide = settle();
  assert.ok(calm < 0.2 && calm < tense && tense < tide && tide <= 1, [calm, tense, tide].join(' '));
  r.d.tick([{ type: 'death', unit: 1, by: null, x: 0, y: 0, decisive: true }]);
  assert.ok(settle() < 0.01);
});
