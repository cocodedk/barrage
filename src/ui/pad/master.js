// The game master's one button: big between fights, a small Pause in the corner while one runs.
import { h } from '../screens/dom.js';

export const DOUBLE_TAP_MS = 400; // the second tap of a double tap would undo a pause
const PAUSE = { label: 'Pause', type: 'pause', small: true };
const MOVES = {
  lobby: { label: 'Start', type: 'start' },
  alive: PAUSE,
  dead: PAUSE,
  out: PAUSE,
  paused: { label: 'Continue', type: 'pause' }, // the same message pauses and goes on
  between: { label: 'Next round', type: 'again' }, // which starts by itself, only later
  over: { label: 'Play again', type: 'again' },
};

export const MASTER_LABELS = [...new Set(Object.values(MOVES).map((m) => m.label))];

// What the button does for this player now, or null when he has none.
export function masterMove({ state, master, canStart }) {
  const move = master && MOVES[state];
  return move ? { ...move, ready: move.type === 'pause' || canStart } : null;
}

export function createMasterButton(send) {
  const el = h('button', 'pad-master');
  el.type = 'button';
  let move = null;
  let tapped = -Infinity;
  el.addEventListener('click', ({ timeStamp }) => {
    if (timeStamp - tapped < DOUBLE_TAP_MS) return;
    tapped = timeStamp;
    send({ type: move.type });
  });
  return {
    el,
    render(you) {
      move = masterMove(you);
      el.hidden = !move;
      if (!move) return;
      el.textContent = move.label;
      el.disabled = !move.ready;
      el.classList.toggle('small', !!move.small);
    },
  };
}
