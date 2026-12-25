// Starts the phone's page for real: the join screen, the pad behind it, the line to the party server and the tools.
import { offerTools } from '../webmcp.js';
import { TAP_BUZZ, WS_PATH } from './constants.js';
import { createDoor } from './door.js';
import { createMemory } from './memory.js';
import { createPad } from './pad.js';
import { createSession } from './session.js';
import { padTools } from './tools.js';

const NAP_MS = 3000; // the server never cuts a silent phone sooner, so after a shorter look away the line still holds

// noServer() is called when nobody answers, as on the static website.
export function startParty(root, noServer) {
  const memory = createMemory();
  const tools = new AbortController();
  const vibrate = (pattern) => navigator.vibrate?.(pattern);
  let pad = null;
  const door = createDoor(memory.name(), {
    onJoin(name, team) {
      vibrate(TAP_BUZZ);
      return session.join(name, team);
    },
    onPlayHere: () => session.playHere(),
  });
  root.append(door.el);
  const address = new URL(WS_PATH, location.href.replace(/^http/, 'ws')).href;
  const session = createSession({
    dial: () => new WebSocket(address),
    memory,
    door,
    openPad: () => (pad = createPad(root, session.send)),
    vibrate,
    noServer() {
      tools.abort();
      door.el.remove();
      noServer();
    },
  });
  offerTools(padTools({ session, door, pad: () => pad }), { signal: tools.signal });

  let hidden = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hidden = Date.now();
    else if (Date.now() - hidden > NAP_MS) session.wake();
  });
}
