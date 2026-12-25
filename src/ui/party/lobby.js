// The lobby: scan the code, pick a team, and see yourself appear in its list. The title's battle goes on behind.
import { h, shell } from '../screens/dom.js';
import { play } from '../audio.js';
import { TEAM_NAMES } from '../../core/live/live.js';
import { TEAM_COLORS } from '../../core/world.js';
import { portrait } from './portrait.js';

const SEATS = [0, 1, 2, 3];
const MASTER_MARK = '★';

// The QR code on its white card, with the same address to type. `url` is where phones join.
export function joinCard(url) {
  const qr = h('img', 'qr');
  qr.src = 'qr.svg';
  qr.alt = 'QR code that opens the join page';
  return h('div', 'join-card', qr, h('p', 'address', new URL(url).host));
}

export function logo() {
  return h('div', 'logo', ...['glow', 'text', 'shine'].map((layer) => h('span', `logo-${layer}`, 'BARRAGE')));
}

// What has to happen next, for whoever has to do it.
export function nextStep(match, button) {
  const empty = TEAM_NAMES.filter((_, team) => ![...match.players.values()].some((p) => p.here && p.team === team));
  if (empty.length === TEAM_NAMES.length) return 'Waiting for the first player';
  if (empty.length) return `${empty[0]} needs a player`;
  return `${match.master().name}, tap ${button} on your phone`;
}

function seat(p, master) {
  if (!p) return h('li', 'seat free', 'Free');
  const li = h('li', p.here ? 'seat' : 'seat away', portrait(p), h('span', 'seat-name', p.name));
  li.style.setProperty('--me', p.color);
  if (!p.here) li.append(h('span', 'seat-note', 'away'));
  else if (p === master) li.append(h('span', 'seat-note master', MASTER_MARK));
  return li;
}

function teamList(name, team) {
  const count = h('span', 'side-count');
  const list = h('ol', 'seats');
  const el = h('section', 'side', h('h3', 'side-name', name, count), list);
  el.style.setProperty('--team', TEAM_COLORS[team]);
  const shown = []; // seat -> what its row shows, so only a changed row is made again and pops in
  return {
    el,
    update(match) {
      const mates = [...match.players.values()].filter((p) => p.team === team);
      count.textContent = `${mates.filter((p) => p.here).length} of ${SEATS.length}`;
      for (const i of SEATS) {
        const p = mates.find((q) => q.seat === i);
        const key = p ? `${p.id} ${p.here} ${p === match.master()}` : 'free';
        if (shown[i] === key) continue;
        shown[i] = key;
        const row = seat(p, match.master());
        if (list.children[i]) list.children[i].replaceWith(row);
        else list.append(row);
      }
    },
  };
}

export function lobbyScreen(match, url) {
  const el = shell('lobby');
  const sides = TEAM_NAMES.map(teamList);
  const next = h('p', 'next');
  el.append(
    h('header', 'lobby-head', logo(), h('p', 'tagline', 'Your phone is the controller')),
    h('div', 'lobby-cols', sides[0].el, h('div', 'join',
      h('p', 'join-how', 'Scan and pick a team'),
      joinCard(url),
      h('p', 'join-wifi', 'Use the same Wi-Fi as this screen')), sides[1].el),
    next,
  );
  let here = 0;
  return {
    el,
    update() {
      for (const side of sides) side.update(match);
      next.textContent = nextStep(match, 'Start');
      next.classList.toggle('ready', match.canStart());
      const now = [...match.players.values()].filter((p) => p.here).length;
      if (now > here) play('select');
      here = now;
    },
  };
}
