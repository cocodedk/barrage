// The phone's line to the party server. It joins, and when the line breaks or the phone has slept it dials again and
// wins the same soldier back with his token. hear(message) gets what the server says, and four words of the line's own:
// 'open' (nobody to win back: pick a team), 'lost' (dialling again), 'elsewhere' (another tab plays him now, so this
// one stops) and 'none' (there is no party server here).
import { paceAims } from './pace.js';

export const RETRY_MS = 1000;
export const ANSWER_MS = 3000; // a line that is not up by then is given up
const OPEN = 1; // WebSocket.OPEN

// dial() opens a WebSocket; memory is createMemory()'s.
export function createLink({ dial, memory, hear }) {
  let line = null;
  let timer = 0;
  let met = false; // a party server has answered
  let wanted = null; // the join to ask for, until it is answered
  let dir = 0; // where the left thumb walks, also while nobody listens

  const up = () => line?.readyState === OPEN;
  const post = (message) => up() && line.send(JSON.stringify(message));
  const pace = paceAims(post);
  const forget = () => memory.save({ token: null });

  // The claim comes first: the tab that loses the soldier hears it from its broken line, and looks who has him.
  function ask(join) {
    memory.claim();
    post(join);
  }

  function opened() {
    clearTimeout(timer);
    met = true;
    const token = memory.token();
    if (token) ask({ type: 'join', token }); // no team: a token nobody knows any more must not pick one
    else if (wanted) ask(wanted);
    else hear({ type: 'open' });
  }

  function heard(message) {
    if (message.type === 'joined') {
      wanted = null;
      memory.save({ token: message.token });
      post({ type: 'move', dir });
      post({ type: 'aimEnd' });
    }
    if (message.type === 'refused' || message.type === 'closed') {
      wanted = null;
      forget();
    }
    hear(message);
  }

  function broken() {
    clearTimeout(timer);
    line = null;
    if (!met) hear({ type: 'none' });
    else if (stay()) timer = setTimeout(again, RETRY_MS);
  }

  // Two tabs that both dialled again would throw each other out for ever.
  const taken = () => memory.token() && !memory.mine();
  function stay() {
    hear({ type: taken() ? 'elsewhere' : 'lost' });
    return !taken();
  }

  function again() {
    if (taken()) hear({ type: 'elsewhere' });
    else connect();
  }

  function hangUp() {
    clearTimeout(timer);
    const old = line;
    line = null;
    old?.close();
  }

  function connect() {
    hangUp();
    const mine = dial();
    line = mine;
    const current = (f) => (e) => line === mine && f(e);
    mine.onopen = current(opened);
    mine.onmessage = current((e) => heard(JSON.parse(e.data)));
    mine.onclose = current(broken);
    timer = setTimeout(() => mine.close(), ANSWER_MS);
  }

  return {
    connect,
    join(name, team) {
      memory.save({ name });
      wanted = { type: 'join', name, team };
      if (up()) ask(wanted);
    },
    send(message) {
      if (message.type === 'move') dir = message.dir;
      pace(message);
    },
    // After a sleep the line may be dead without knowing it, so it is never trusted.
    wake() {
      if (!met) return;
      hangUp();
      if (stay()) connect();
    },
  };
}
