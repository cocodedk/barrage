import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAnnouncer, announce, stepAnnouncer } from '../../src/fx/announcer.js';

const DT = 1 / 60;

// Announce one line per rank, all at once, and list the ranks in the order they come up.
function shown(ranks, secs) {
  const a = createAnnouncer();
  for (const rank of ranks) announce(a, { rank });
  const seen = [];
  for (let i = 0; i < secs * 60; i++) seen.push(stepAnnouncer(a, DT));
  return { a, seen: seen.filter(Boolean).map((l) => l.rank) };
}

test('five callouts at once: the biggest comes first, and what has gone stale never comes', () => {
  assert.deepEqual(shown([1, 5, 3, 2, 4], 8).seen, [5, 4]);
});

test('of two equals the older one comes first', () => {
  const a = createAnnouncer();
  announce(a, { rank: 1, name: 'old' });
  announce(a, { rank: 1, name: 'new' });
  assert.equal(stepAnnouncer(a, DT).name, 'old');
});

test('a line with nothing behind it stays long enough to read, then goes', () => {
  assert.equal(shown([1], 2).a.line.rank, 1);
  assert.equal(shown([1], 2.5).a.line, null);
});

test('a line that is up is not cut off by a bigger one before it could be read', () => {
  const { a } = shown([1], 0.5);
  announce(a, { rank: 9 });
  assert.equal(stepAnnouncer(a, 0.5), null);
  assert.equal(stepAnnouncer(a, 0.5).rank, 9);
});

test('after a quiet spell the next line comes up at once', () => {
  const { a } = shown([1], 10);
  announce(a, { rank: 2 });
  assert.equal(stepAnnouncer(a, DT).rank, 2);
});
