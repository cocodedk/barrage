// What the announcer says about a tick, how the drums follow the tension, and that every sound exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import { linesFor } from '../../src/ui/party/announce-text.js';
import { drumHit } from '../../src/ui/party/drama-drums.js';
import { SFX } from '../../src/ui/audio-sfx.js';
import { everyone, standing } from '../core/live/helpers.js';

const world = standing([2, 2]);
const callout = (kind, unit, victim) => ({ type: 'callout', kind, unit, victim });
const lines = (...events) => linesFor(world, events, makeRng(1));
// The lines of one death with everything that was special about it.
const death = (by, unit, ...kinds) => lines({ type: 'death', unit, by }, ...kinds.map((k) => callout(k, by, unit)));
const textOf = (line) => line.story.map((p) => p.text).join('');

test('a kill says who did it to whom, each name in its own colour', () => {
  const [line, ...more] = death(1, 3, 'kill');
  assert.equal(more.length, 0);
  assert.equal(line.word, undefined);
  const [killer, , victim] = everyone(world);
  assert.deepEqual(line.story[0], { text: 'P1', color: killer.color });
  assert.ok(line.story.some((p) => p.text === 'P3' && p.color === victim.color));
});

test('one death is one line, whatever it was: its most special kind is the big word', () => {
  const all = death(1, 3, 'kill', 'first-blood', 'double', 'revenge', 'swim');
  assert.deepEqual(all.map((l) => l.word), ['FIRST BLOOD']);
  assert.equal(death(1, 3, 'kill', 'revenge', 'swim')[0].word, 'REVENGE');
  assert.equal(death(1, 3, 'kill', 'swim')[0].word, 'SWIMMING LESSON');
});

test('a kill into the liquid is told as a bath, also when something bigger is the big word', () => {
  assert.match(textOf(death(1, 3, 'kill', 'first-blood', 'swim')[0]), /BATH|SWIM|SANK/);
});

test('an own goal names nobody but the one it hit', () => {
  const [line] = death(1, 1, 'own-goal');
  assert.equal(line.word, 'OWN GOAL');
  assert.deepEqual([...new Set(line.story.filter((p) => p.color).map((p) => p.text))], ['P1']);
});

test('a death nobody caused still has its line, and it ranks lowest', () => {
  const [line] = death(null, 2);
  assert.match(textOf(line), /^P2 /);
  assert.ok(line.rank < death(1, 3, 'kill')[0].rank);
});

test('two deaths in a tick are two lines, each with its own names and its own big word', () => {
  const both = lines(
    { type: 'death', unit: 3, by: 1 }, { type: 'death', unit: 2, by: 2 }, callout('revenge', 1, 3), callout('own-goal', 2, 2),
  );
  assert.deepEqual(both.map((l) => l.word), ['REVENGE', 'OWN GOAL']);
  assert.deepEqual(both.map((l) => l.story.find((p) => p.color).text), ['P1', 'P2']);
});

test('a last stand has its hero, and only the tide is bigger', () => {
  const [stand] = lines(callout('last-stand', 2, null));
  assert.equal(stand.word, 'LAST STAND');
  assert.match(textOf(stand), /P2/);
  assert.ok(lines({ type: 'tide' })[0].rank > stand.rank);
});

test('no story keeps a placeholder', () => {
  const rng = makeRng(9);
  const kinds = [[], ['kill'], ['kill', 'swim'], ['own-goal'], ['kill', 'revenge'], ['kill', 'double']];
  for (const kind of kinds) {
    const events = [{ type: 'death', unit: 3, by: 1 }, ...kind.map((k) => callout(k, 1, 3))];
    for (let i = 0; i < 40; i++) assert.doesNotMatch(textOf(linesFor(world, events, rng)[0]), /[{}]|undefined/);
  }
});

// How hard the drum is hit through one bar, tick by tick.
const bar = (tension) => {
  const hits = [];
  for (let t = 0; t < 96; t++) hits.push(drumHit(t / 60, (t + 1) / 60, tension));
  return hits.filter(Boolean);
};

test('drums get denser and louder with the tension', () => {
  const bars = [0, 0.3, 0.5, 0.7, 1].map(bar);
  bars.slice(1).forEach((b, i) => {
    assert.ok(b.length > bars[i].length, `${b.length} hits after ${bars[i].length}`);
    assert.ok(Math.max(...b) > Math.max(...bars[i]));
  });
  assert.equal(Math.max(...bars.at(-1)), 1);
});

test('every special line, the drums, the crate and the countdown have a sound', () => {
  const special = ['swim', 'own-goal', 'revenge', 'double', 'first-blood', 'last-stand', 'tide'];
  for (const name of [...special, 'drum', 'whistle', 'count', 'go']) assert.equal(typeof SFX[name], 'function', name);
});
