// The party's other screens: paused, the round's winner, and why there is no party yet.
import { h, shell } from '../screens/dom.js';
import { confetti } from '../screens/roundend.js';
import { joinCard, logo, nextStep } from './lobby.js';
import { portrait } from './portrait.js';

// Late guests can still join while nobody is fighting.
const lateJoin = (url) => h('aside', 'late', h('p', 'join-how', 'Join in'), joinCard(url));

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

export function overScreen(match, url) {
  const { winner, teams, level } = match.world;
  const el = shell('party-card roundend dim');
  const banner = h('div', 'banner team');
  if (winner === 'draw') {
    banner.append(h('h2', 'banner-title', 'Draw!'), h('p', 'sub', 'Nobody is left standing.'));
  } else {
    const team = teams[winner];
    banner.style.setProperty('--team', team.color);
    const row = h('div', 'winners', ...team.units.map((u) => h('figure', 'winner', portrait(u), h('figcaption', '', u.name))));
    banner.append(h('h2', 'banner-title', `${team.name} wins!`), h('p', 'sub', level.name), row);
    el.append(confetti());
  }
  const next = h('p', 'next');
  el.append(banner, next, lateJoin(url));
  return {
    el,
    update() {
      next.textContent = nextStep(match, 'Play again');
      next.classList.toggle('ready', match.canStart());
    },
  };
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
