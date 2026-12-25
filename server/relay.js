import { createSeats } from './seats.js';
import { MSG, REFUSAL, INPUTS, MASTER_COMMANDS, MESSAGE_MAX_BYTES } from './constants.js';

function send(ws, type, payload = {}) {
  ws?.send(JSON.stringify({ type, ...payload }));
}

/** An object with a type, at most MESSAGE_MAX_BYTES long, else null (the message is dropped). */
function parse(data) {
  if (data.length > MESSAGE_MAX_BYTES) return null;
  try {
    const msg = JSON.parse(data);
    return typeof msg?.type === 'string' ? msg : null;
  } catch {
    return null;
  }
}

/** Passes messages between the one screen and its phones; url is the join address. Returns the ws 'connection' handler. */
export function createRelay(url) {
  const seats = createSeats();
  let screen = null;

  /** The seat this socket is playing now: a socket that lost its seat has none. */
  const seatOf = (ws, me) => (me.seat?.ws === ws ? me.seat : null);

  function announceMaster() {
    const master = seats.master();
    for (const seat of seats.connected()) {
      if (seat.master === (seat === master)) continue;
      seat.master = seat === master;
      send(seat.ws, MSG.MASTER, { master: seat.master });
    }
  }

  const handlers = {
    [MSG.SCREEN](ws, me) {
      if (ws === screen || seatOf(ws, me)) return;
      if (screen) return send(ws, MSG.REFUSED, { reason: REFUSAL.SCREEN_TAKEN });
      screen = ws;
      send(ws, MSG.READY, { url });
    },
    [MSG.JOIN](ws, me, msg) {
      if (ws === screen || seatOf(ws, me)) return;
      if (!screen) return send(ws, MSG.REFUSED, { reason: REFUSAL.NO_SCREEN });
      const { seat, back, gone, reason } = seats.join(msg);
      if (reason) return send(ws, MSG.REFUSED, { reason });
      const stale = seat.ws; // a phone that slept may come back before its old socket has closed
      seat.ws = ws;
      me.seat = seat;
      stale?.terminate();
      if (gone) send(screen, MSG.GONE, { id: gone });
      seat.master = seats.master() === seat;
      send(ws, MSG.JOINED, { id: seat.id, token: seat.token, team: seat.team, master: seat.master });
      send(screen, MSG.JOINED, { id: seat.id, name: seat.name, team: seat.team, back });
      announceMaster();
    },
    [MSG.YOU](ws, me, msg) {
      if (ws === screen) send(seats.get(msg.id)?.ws, MSG.YOU, msg);
    },
    [MSG.BUZZ](ws, me, msg) {
      if (ws !== screen) return;
      for (const seat of seats.connected()) {
        const meant = Array.isArray(msg.ids) ? msg.ids.includes(seat.id) : msg.ids === undefined;
        if (meant) send(seat.ws, MSG.BUZZ, { pattern: msg.pattern });
      }
    },
  };

  /** Stamps the sender's id on what a phone says; nothing else it claims gets through. */
  function forward(seat, type, msg, fields) {
    send(screen, type, { id: seat.id, ...Object.fromEntries(fields.map((f) => [f, msg[f]])) });
  }
  for (const [type, fields] of Object.entries(INPUTS)) {
    handlers[type] = (ws, me, msg) => {
      const seat = seatOf(ws, me);
      if (seat) forward(seat, type, msg, fields);
    };
  }
  for (const type of MASTER_COMMANDS) {
    handlers[type] = (ws, me, msg) => {
      const seat = seatOf(ws, me);
      if (seat && seat === seats.master()) forward(seat, type, msg, []);
    };
  }

  function close(ws, me) {
    if (ws === screen) {
      screen = null;
      for (const seat of seats.connected()) {
        send(seat.ws, MSG.CLOSED);
        seat.ws = null; // its socket may join the next screen
      }
      seats.clear();
      return;
    }
    const seat = seatOf(ws, me);
    if (!seat) return;
    seats.drop(seat);
    send(screen, MSG.LEFT, { id: seat.id });
    announceMaster();
  }

  return function connection(ws) {
    const me = {};
    ws.on('error', () => {}); // a bad frame closes the socket; 'close' cleans up
    ws.on('message', (data) => {
      const msg = parse(data);
      if (msg && Object.hasOwn(handlers, msg.type)) handlers[msg.type](ws, me, msg);
    });
    ws.on('close', () => close(ws, me));
  };
}
