// The party behind the big screen's pictures: who is here, the round they fight, and the "you" message that tells
// each phone about its own soldier. No DOM; the server's messages come in through receive().
//   phase: lobby -> loading (the level is baked) -> fight <-> paused -> ending (the last blast) -> over -> loading ...
import { LEVELS } from '../../core/levels.js';
import { MAX_HP } from '../../core/units.js';
import { pick } from '../../core/rng.js';
import { createLive, joinLive, stepLive, TEAM_NAMES } from '../../core/live/live.js';
import { locked, newHands } from '../../core/live/hands.js';
import { soldierColor } from '../party-look.js';
import { newHand, takeMessage, tickInput } from './hand.js';

// What a phone shows in each phase but the fight, where it depends on the soldier.
const STATES = { lobby: 'lobby', loading: 'lobby', paused: 'paused', ending: 'over', over: 'over' };
const NO_INPUTS = new Map();

export function createMatch(send, rng) {
  const told = new Map(); // player id -> the last "you" he got, as text
  const m = {
    phase: 'lobby', level: null, world: null,
    players: new Map(), // id -> { id, name, team, seat, color, here, hand }, in join order

    receive(msg) {
      if (Object.hasOwn(HANDLERS, msg.type)) HANDLERS[msg.type](msg);
      else if (m.players.has(msg.id)) takeMessage(m.players.get(msg.id).hand, msg);
      if (m.phase !== 'fight') tell(); // in a fight every tick does
    },
    // The new round's world, or null when a team has emptied since the start.
    enter() {
      if (!bothTeams()) m.phase = 'lobby';
      else m.world = createLive(m.level, here(), rng);
      tell();
      return m.world;
    },
    fight() { m.phase = 'fight'; },
    tick(dt) {
      const inputs = new Map([...m.players.values()].map((p) => [p.id, tickInput(p.hand)]));
      stepLive(m.world, dt, m.phase === 'fight' ? inputs : NO_INPUTS, rng);
      if (m.phase === 'fight' && m.world.live.phase === 'over') m.phase = 'ending';
      tell();
    },
    finish() {
      m.phase = 'over';
      tell();
    },
    // The server is gone, and every seat with it.
    reset() {
      m.players.clear();
      told.clear();
      Object.assign(m, { phase: 'lobby', world: null });
    },
    canStart: () => (m.phase === 'lobby' || m.phase === 'over') && bothTeams(),
    // The server picks him the same way: the first phone in join order that is here.
    master: () => here()[0],
    you,
  };

  const here = () => [...m.players.values()].filter((p) => p.here);
  const bothTeams = () => TEAM_NAMES.every((_, team) => here().some((p) => p.team === team));
  const soldierOf = (p) => m.world?.teams[p.team].units.find((u) => u.id === p.id);

  function start() {
    if (!m.canStart()) return;
    const level = pick(rng, LEVELS.filter((l) => l !== m.level));
    Object.assign(m, { phase: 'loading', level, world: null });
  }

  function newPlayer({ id, name, team }) {
    const taken = [...m.players.values()].filter((p) => p.team === team).map((p) => p.seat);
    let seat = 0;
    while (taken.includes(seat)) seat += 1;
    return { id, name, team, seat, color: soldierColor(team, seat) };
  }

  const HANDLERS = {
    joined(msg) {
      const p = m.players.get(msg.id) ?? newPlayer(msg);
      m.players.set(p.id, Object.assign(p, { here: true, hand: newHand() }));
      told.delete(p.id);
      if (m.world?.live.phase === 'fight' && !soldierOf(p)) joinLive(m.world, p);
    },
    left({ id }) {
      if (m.players.has(id)) Object.assign(m.players.get(id), { here: false, hand: newHand() });
    },
    gone({ id }) { m.players.delete(id); }, // his soldier stands still until the round ends
    start,
    again: start,
    pause() {
      if (m.phase === 'fight') m.phase = 'paused';
      else if (m.phase === 'paused') m.phase = 'fight';
    },
  };

  // Player `p`'s "you": his soldier as the phone needs to know him.
  function you(p) {
    const u = soldierOf(p);
    const { weapon, stock } = u?.hands ?? newHands();
    const wait = u && m.world.live.waiting.find((w) => w.unit === u.id)?.left;
    const inFight = () => (u.alive ? 'alive' : wait == null ? 'out' : 'dead');
    return {
      id: p.id, hp: u ? u.hp : MAX_HP, weapon, stock, locked: !!u && locked(m.world, u),
      state: STATES[m.phase] ?? inFight(), wait: wait ?? 0, color: p.color, canStart: m.canStart(),
    };
  }

  // The phone counts the wait down by itself, so the seconds going by are no news.
  function tell() {
    for (const p of here()) {
      const news = you(p);
      const text = JSON.stringify({ ...news, wait: 0 });
      if (told.get(p.id) === text) continue;
      told.set(p.id, text);
      send({ type: 'you', ...news });
    }
  }

  return m;
}
