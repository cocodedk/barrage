// What fills the phone while there is nothing to control: one big word, or the seconds until you drop in.
import { h, replayClass } from '../screens/dom.js';

const WORDS = {
  lobby: ['You’re in', 'Watch the big screen. The fight starts soon.'],
  out: ['Out', 'No lives left. Cheer for your team!'],
  paused: ['Paused', 'The fight goes on soon.'],
  between: ['Round over', 'The next round starts soon.'],
  over: ['It’s over', 'See who won on the big screen.'],
  lost: ['One moment', 'Finding your soldier again…'],
};
// The game master's lines between fights.
const MAY_START = 'Start the fight when everybody has joined.';
const TOO_FEW = 'You can start when both teams have a player.';

export function createVeil() {
  const word = h('strong', 'pad-word');
  const line = h('p', 'pad-line');
  const kills = h('b');
  const deaths = h('b');
  const tally = h('p', 'pad-tally', h('span', '', kills, 'kills'), h('span', '', deaths, 'deaths'));
  const el = h('div', 'pad-veil', word, tally, line);
  el.setAttribute('role', 'status');
  let raf = 0;
  let end = 0;
  let whole = 0; // ms, the wait as it was first told

  function count() {
    const left = Math.max(0, end - performance.now());
    const seconds = String(Math.max(1, Math.ceil(left / 1000)));
    if (word.textContent !== seconds) {
      word.textContent = seconds;
      replayClass(word, 'tick');
    }
    el.style.setProperty('--left', left / whole);
    raf = requestAnimationFrame(count);
  }

  return {
    el,
    render({ state, wait, master, canStart, tally: own }) {
      cancelAnimationFrame(raf);
      const again = el.dataset.state === state;
      el.dataset.state = state;
      tally.hidden = !own;
      if (own) [kills.textContent, deaths.textContent] = [own.kills, own.deaths];
      if (state === 'dead') { // it counts by itself; every message only corrects it
        end = performance.now() + wait * 1000;
        whole = Math.max(1, wait * 1000, again ? whole : 0);
        line.textContent = '';
        count();
      } else if (state in WORDS) [word.textContent, line.textContent] = WORDS[state];
      if (!master) return;
      if (state === 'lobby' && canStart) line.textContent = MAY_START;
      if (['lobby', 'between', 'over'].includes(state) && !canStart) line.textContent = TOO_FEW;
    },
  };
}
