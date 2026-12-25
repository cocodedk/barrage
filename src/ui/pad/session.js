// The party as this phone sees it: every message becomes a join screen, a pad or a buzz. No DOM: `door` is the join
// screen and openPad() builds the controls once there is a soldier to control.
import { REFUSAL, TEAM_NAMES } from './constants.js';
import { createLink } from './link.js';

const LOST = 'No contact with the game. Trying again…';
const CLOSED = 'The big screen has closed the game. When you see it again, tap your team.';
const GIVEN_AWAY = 'You were away for a while. Tap your team to join again.';
const REFUSED = {
  [REFUSAL.NO_SCREEN]: () => 'The big screen is not ready yet. When you see the game there, tap your team.',
  [REFUSAL.TEAM_FULL]: (team) => `${TEAM_NAMES[team]} is full. The other team may have a place for you.`,
};

export function createSession({ dial, memory, door, openPad, vibrate, noServer }) {
  let view = 'connecting'; // or 'join', 'elsewhere', 'lost', 'playing'
  let notice = '';
  let you = null;
  let team = null;
  let master = false;
  let pad = null;
  let waiting = []; // who wants to know how a join ends

  const link = createLink({ dial, memory, hear: (message) => heard[message.type]?.(message) });

  function play(state) {
    pad ??= openPad();
    pad.update({ ...you, master, ...state });
  }
  function resume() {
    if (view !== 'playing') door.hide();
    view = 'playing';
    notice = '';
    play();
  }
  // Back to the join screen; the pad behind it stops.
  function leave(to, why = '') {
    if (you) play({ state: 'lost' });
    you = null;
    team = null;
    master = false;
    show(to, why);
    answer();
  }
  function show(to, why) {
    view = to;
    notice = why;
    door.show(view, notice);
  }
  function answer() {
    for (const done of waiting) done();
    waiting = [];
  }

  const heard = {
    none: noServer,
    open: () => leave('join'),
    elsewhere: () => leave('elsewhere'),
    lost() {
      if (!you) return show(view, LOST);
      view = 'lost';
      play({ state: 'lost' });
    },
    joined(message) {
      ({ team, master } = message);
      if (you) resume(); // as he was; a new soldier waits for the big screen's first "you"
    },
    master(message) {
      ({ master } = message);
      if (you) play();
    },
    you(message) {
      you = message;
      resume();
      answer();
    },
    buzz: ({ pattern }) => vibrate(pattern),
    closed: () => leave('join', CLOSED),
    refused: ({ reason }) => leave('join', REFUSED[reason]?.(team) ?? (you ? GIVEN_AWAY : '')),
  };

  link.connect();

  return {
    send: link.send,
    wake: link.wake,
    playHere: link.connect,
    join(name, to) {
      team = to;
      notice = '';
      link.join(name, to);
      return new Promise((done) => waiting.push(done));
    },
    // The whole truth, for whoever cannot see the phone.
    look: () => ({ view, notice, name: memory.name(), team, master, you }),
  };
}
