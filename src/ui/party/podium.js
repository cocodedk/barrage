// The end of a match: the winners on their podium, the one with the most kills on top, and the awards of both teams.
import { h, shell } from '../screens/dom.js';
import { confetti } from '../screens/roundend.js';
import { awards } from '../../core/live/series.js';
import { lateJoin, score, winnersOf } from './cards.js';
import { nextStep } from './lobby.js';
import { portrait } from './portrait.js';

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const AWARD_TEXT = {
  kills: {
    title: 'Most kills',
    reason: (n) => `${count(n, 'enemy', 'enemies')} blown up. Better stay friends.`,
  },
  longest: { // in soldier lengths
    title: 'Longest shot',
    reason: (n) => `Hit an enemy from ${count(n, 'soldier')} away, lying head to toe.`,
  },
  self: {
    title: 'Own worst enemy',
    reason: (n) => `${n} health lost, all of it to their own weapons.`,
  },
};

// better: how many of his team had more kills, so equals stand equally high.
function step(u, kills, better) {
  const el = h('figure', 'step', portrait(u), h('figcaption', '', h('b', 'step-name', u.name), count(kills, 'kill')));
  el.style.setProperty('--better', better);
  return el;
}

function winnerName({ name, color }) {
  const el = h('b', '', name);
  el.style.setProperty('--me', color);
  return el;
}

function awardCard({ kind, value, winners }) {
  const { title, reason } = AWARD_TEXT[kind];
  return h('li', 'award', h('h3', 'award-title', title),
    h('div', 'award-faces', ...winners.map(portrait)),
    h('p', 'award-names', ...winners.map(winnerName)),
    h('p', 'award-reason', reason(value)));
}

export function podiumScreen(match, url) {
  const { series, world } = match;
  const team = world.teams[world.winner];
  const killsOf = (u) => series.tallies.get(u.id).kills;
  const best = winnersOf(match).toSorted((a, b) => killsOf(b) - killsOf(a));
  const betterThan = (u) => best.filter((v) => killsOf(v) > killsOf(u)).length;
  const el = shell('party-card roundend podium');
  el.style.setProperty('--team', team.color);
  const next = h('p', 'next');
  el.append(
    confetti(),
    h('h2', 'banner-title', `${team.name} wins the match!`),
    score(series),
    h('div', 'steps', ...best.map((u) => step(u, killsOf(u), betterThan(u)))),
    h('ul', 'awards', ...awards(series).map(awardCard)),
    next,
    lateJoin(url),
  );
  return {
    el,
    update() {
      next.textContent = nextStep(match, 'Play again');
      next.classList.toggle('ready', match.canStart());
    },
  };
}
