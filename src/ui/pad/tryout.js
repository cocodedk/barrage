// The try-out mode: the phone's controls without a server. It answers the pad like the big screen would, and a
// small bar of its own walks through every state in turn.
import { MAX_HP } from '../../core/units.js';
import { WEAPONS } from '../../core/weapons.js';
import { h } from '../screens/dom.js';
import { createPad } from './pad.js';

const LOCK_MS = 2000; // about a grenade's fuse
const RESPAWN_S = 3;
const COLORS = ['#3aa0ff', '#ff5252', '#35d6c3', '#ff9a3c'];
const EMPTY = { airstrike: 0, dynamite: 0 };
const FRESH = {
  id: 1, hp: MAX_HP, weapon: WEAPONS[0].id, stock: EMPTY, locked: false, state: 'alive', wait: 0, canStart: false,
};
const STEPS = [
  ['Fight', {}],
  ['Hurt, with crates', { hp: 22, stock: { airstrike: 1, dynamite: 2 } }],
  ['Dead', { state: 'dead', wait: RESPAWN_S, hp: 0 }],
  ['Out', { state: 'out', hp: 0 }],
  ['Lobby', { state: 'lobby' }],
  ['Paused', { state: 'paused' }],
  ['Round over', { state: 'between', tally: { kills: 3, deaths: 1 } }],
  ['Match over', { state: 'over', tally: { kills: 7, deaths: 4 } }],
];

// What the big screen would say after `message`.
export function answer(you, message) {
  if (message.type === 'weapon') return { ...you, weapon: message.weapon };
  if (message.type !== 'fire') return you;
  const left = (you.stock[you.weapon] ?? Infinity) - 1;
  const stock = left < Infinity ? { ...you.stock, [you.weapon]: left } : you.stock;
  return { ...you, locked: true, stock, weapon: left > 0 ? you.weapon : FRESH.weapon };
}

export function startTryout(root, bar) {
  let you;
  let timer;
  let step = -1;
  let color = -1;
  const pad = createPad(root, (message) => {
    const next = answer(you, message);
    if (next === you) return;
    tell(next);
    if (next.locked) timer = setTimeout(() => tell({ ...you, locked: false }), LOCK_MS);
  });
  const label = h('b');
  const next = h('button', '', 'Next');
  next.type = 'button';
  next.addEventListener('click', () => show(step + 1));
  bar.append(h('span', '', 'Try-out'), label, next);

  function tell(message) {
    you = message;
    pad.update(you);
  }
  function show(i) {
    clearTimeout(timer);
    step = i % STEPS.length;
    if (step === 0) color = (color + 1) % COLORS.length;
    const [name, change] = STEPS[step];
    label.textContent = name;
    tell({ ...FRESH, color: COLORS[color], ...change });
    if (you.state === 'dead') timer = setTimeout(() => show(0), RESPAWN_S * 1000);
  }
  show(0);
}
