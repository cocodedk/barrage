import { randomUUID } from 'node:crypto';
import { TEAMS, MAX_PER_TEAM, NAME_MAX, REFUSAL } from './constants.js';

/** The soldiers' seats in join order. A seat outlives its socket, so its token wins it back. */
export function createSeats() {
  const seats = new Map(); // id → { id, token, name, team, ws (null while dropped), droppedAt, master }
  let nextId = 1;
  let drops = 0;

  /** { seat, back, gone? } where gone is the id of a dropped seat given up for this one, or { reason }. */
  function join({ name, team, token }) {
    const held = [...seats.values()].find((s) => s.token === token);
    if (held) return { seat: held, back: true };
    const trimmed = typeof name === 'string' ? name.trim() : '';
    if (!trimmed || trimmed.length > NAME_MAX) return { reason: REFUSAL.BAD_NAME };
    if (!TEAMS.includes(team)) return { reason: REFUSAL.BAD_TEAM };
    const mates = [...seats.values()].filter((s) => s.team === team);
    let gone;
    if (mates.length >= MAX_PER_TEAM) {
      const [oldest] = mates.filter((s) => !s.ws).sort((a, b) => a.droppedAt - b.droppedAt);
      if (!oldest) return { reason: REFUSAL.TEAM_FULL };
      seats.delete(oldest.id);
      gone = oldest.id;
    }
    const seat = { id: nextId++, token: randomUUID(), name: trimmed, team, ws: null };
    seats.set(seat.id, seat);
    return { seat, back: false, gone };
  }

  function drop(seat) {
    seat.ws = null;
    seat.master = false;
    seat.droppedAt = ++drops;
  }

  const connected = () => [...seats.values()].filter((s) => s.ws);

  return {
    join,
    drop,
    connected,
    get: (id) => seats.get(id),
    /** The first connected phone in join order runs the game. */
    master: () => connected()[0],
    clear: () => seats.clear(),
  };
}
