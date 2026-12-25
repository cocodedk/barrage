// The party's other screens: the countdown, paused, the round's winner, and why there is no party yet. A screen with
// count() has seconds to show, and is asked on every frame.
import { h, replayClass, shell } from '../screens/dom.js';
import { confetti } from '../screens/roundend.js';
import { play } from '../audio.js';
import { TEAM_NAMES } from '../../core/live/live.js';
import { TEAM_COLORS } from '../../core/world.js';
import { joinCard, logo, nextStep } from './lobby.js';
import { portrait } from './portrait.js';

// Late guests can still join while nobody is fighting.
export const lateJoin = (url) => h('aside', 'late', h('p', 'join-how', 'Join in'), joinCard(url));

export function pausedScreen(match, url) {
  const el = shell('party-card dim', 'Paused');
  const next = h('p', 'next');
  el.append(next, lateJoin(url));
  return {
    el,
    update() {
      const master = match.master();
      next.textContent = master ? `${master.name}, tap Continue on your phone` : 'Waiting for a player';
    },
  };
}

const secondsLeft = (match) => Math.max(1, Math.ceil(match.left));

export function countdownScreen(match) {
  const number = h('strong', 'count');
  const el = shell('countdown');
  el.append(number);
  return {
    el,
    count() {
      const seconds = String(secondsLeft(match));
      if (number.textContent === seconds) return;
      number.textContent = seconds;
      replayClass(number, 'pop');
      play('count');
    },
  };
}

// Leaves by itself.
export function goScreen() {
  play('go');
  const el = shell('countdown');
  el.append(h('strong', 'count go', 'Go!'));
  return { el };
}

// The match so far, or its result: Blue 1 : 0 Red.
export function score({ wins }) {
  const side = (team) => {
    const el = h('span', 'score-side', h('span', 'score-name', TEAM_NAMES[team]), h('b', 'score-wins', wins[team]));
    el.style.setProperty('--team', TEAM_COLORS[team]);
    return el;
  };
  return h('p', 'score', side(0), h('span', 'score-colon', ':'), side(1));
}

// The winning team, but for soldiers whose player has given up his seat: never more than its four seats.
export const winnersOf = ({ world, players }) => world.teams[world.winner].units.filter((u) => players.has(u.id));

export function roundScreen(match, url) {
  const { series, world } = match;
  const el = shell('party-card roundend round');
  const banner = h('div', 'banner team', h('p', 'kicker', `Round ${series.round}`));
  if (world.winner === 'draw') {
    banner.append(h('h2', 'banner-title', 'Draw!'), h('p', 'sub', 'Nobody is left standing, so this round is played again.'));
  } else {
    const team = world.teams[world.winner];
    banner.style.setProperty('--team', team.color);
    const row = h('div', 'winners', ...winnersOf(match).map((u) => h('figure', 'winner', portrait(u), h('figcaption', '', u.name))));
    banner.append(h('h2', 'banner-title', `${team.name} wins!`), row);
    el.append(confetti());
  }
  const next = h('p', 'next');
  el.append(banner, score(series), next, lateJoin(url));
  function count() {
    const text = match.canStart() ? `Next round in ${secondsLeft(match)}` : nextStep(match);
    if (next.textContent !== text) next.textContent = text;
  }
  return { el, count };
}

function notice(title, ...text) {
  const el = shell('party-card notice');
  el.append(logo(), h('div', 'card-panel', h('h2', 'notice-title', title), h('p', 'notice-text', ...text)));
  return { el };
}

export const offlineScreen = () => notice(
  'Party mode runs on your own computer',
  'This screen needs Barrage’s small party server on the same Wi-Fi as your phones. On a computer with Node.js 20 or newer, download the game from ',
  h('b', '', 'github.com/cocodedk/barrage'), ', open a terminal in its ', h('code', '', 'server'), ' folder, run ', h('code', '', 'npm install'), ' and then ',
  h('code', '', 'npm start'), ', and open the address it shows on your big screen. If the party was running and stopped, start the server again and this screen comes back by itself.',
);

export const takenScreen = () => notice(
  'The party is already on another screen',
  'Only one big screen can show the fight. Close the other one, and this screen takes over by itself in a moment.',
);
