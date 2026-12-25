// A party server that never existed: sockets, storage and views that only write down what happens to them.
import { createMemory } from '../../src/ui/pad/memory.js';

export function fakeStorage() {
  const kept = new Map();
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
}

// Every dial() is a new line in `lines`; sent holds what the phone said on all of them.
export function fakeServer() {
  const lines = [];
  const sent = [];
  function dial() {
    const line = {
      readyState: 0,
      send: (text) => sent.push(JSON.parse(text)),
      close() { line.readyState = 3; line.onclose?.(); },
      open() { line.readyState = 1; line.onopen(); },
      say: (msg) => line.onmessage({ data: JSON.stringify(msg) }),
    };
    lines.push(line);
    return line;
  }
  return {
    dial, lines, sent,
    line: () => lines.at(-1),
    types: () => sent.map((m) => m.type),
    joins: () => sent.filter((m) => m.type === 'join'),
  };
}

export const JOINED = { type: 'joined', id: 1, token: 'secret', team: 0, master: false };
export const YOU = {
  type: 'you', id: 1, hp: 100, weapon: 'bazooka', stock: { airstrike: 0, dynamite: 0 }, locked: false,
  state: 'lobby', wait: 0, color: '#1f5cff', canStart: false,
};

// A tab with an empty memory of its own, or one that shares `storage` with another tab.
export function tab(storage = fakeStorage()) {
  globalThis.localStorage = storage;
  return createMemory();
}
