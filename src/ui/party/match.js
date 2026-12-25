// The party behind the big screen's pictures: who is here, the round they fight, and the "you" message that tells
// each phone about its own soldier. No DOM; the server's messages come in through receive().
//   phase: lobby -> loading (the level is baked) -> countdown -> fight -> ending (the last blast) -> between -> loading
//   ... until a team has won the match: ending -> over -> loading, a new match. countdown and fight <-> paused.
import { LEVELS } from '../../core/levels.js';
import { MAX_HP } from '../../core/units.js';
import { createLive, joinLive, stepLive, TEAM_NAMES } from '../../core/live/live.js';
import { locked, newHands } from '../../core/live/hands.js';
import { bookRound, isDecided, newSeries, nextRound } from '../../core/live/series.js';
import { newTally } from '../../core/live/stats.js';
import { GONE_COLOR, soldierColor } from '../party-look.js';
import { newHand, takeMessage, tickInput } from './hand.js';

const COUNTDOWN = 3; // s over the still battlefield, before everybody falls
const BETWEEN = 6; // s the winner of a round is shown
const NO_INPUTS = new Map();

export function createMatch(send, rng) {
  const m = {
    phase: 'lobby', level: null, world: null, series: newSeries(),
    left: 0, // s of the countdown, or until the next round
    players: new Map(), // id -> { id, name, team, seat, color, here, hand, told }, in join order

    receive(msg) {
      if (Object.hasOwn(HANDLERS, msg.type)) HANDLERS[msg.type](msg);
      else if (m.players.has(msg.id)) takeMessage(m.players.get(msg.id).hand, msg);
      if (m.phase !== 'fight') tell(); // in a fight every tick does
    },
    // The new round's world, or null when a team has emptied since the start.
    enter() {
      if (!bothTeams()) Object.assign(m, { phase: 'lobby', series: newSeries() });
      else {
        m.world = createLive(m.level, here(), rng);
        m.world.live.wins = m.series.wins; // for the HUD
        drops = m.world.events.splice(0);
      }
      tell();
      return m.world;
    },
    countDown() {
      Object.assign(m, { phase: 'countdown', left: COUNTDOWN });
      tell();
    },
    tick(dt) {
      if (!Object.hasOwn(STEP, m.phase)) return; // behind a card only the effects go on
      STEP[m.phase](dt);
      tell();
    },
    // The last blast has settled.
    finish() {
      Object.assign(m, isDecided(m.series) ? { phase: 'over' } : { phase: 'between', left: BETWEEN });
      tell();
    },
    // The server is gone, and every seat with it.
    reset() {
      m.players.clear();
      Object.assign(m, { phase: 'lobby', world: null, series: newSeries() });
    },
    canStart: () => bothTeams(),
    // The server picks him the same way: the first phone in join order that is here.
    master: () => here()[0],
    you,
  };

  const here = () => [...m.players.values()].filter((p) => p.here);
  const bothTeams = () => TEAM_NAMES.every((_, team) => here().some((p) => p.team === team));
  const soldierOf = (p) => m.world?.teams[p.team].units.find((u) => u.id === p.id);

  let drops = []; // the events of everybody's first drop, kept until they fall
  let resumes = null; // the phase a pause goes back to

  const STEP = {
    countdown(dt) {
      m.left -= dt;
      if (m.left > 0) return;
      m.phase = 'fight';
      m.world.events.push(...drops);
    },
    fight(dt) {
      stepLive(m.world, dt, new Map([...m.players.values()].map((p) => [p.id, tickInput(p.hand)])), rng);
      if (m.world.live.phase !== 'over') return;
      m.phase = 'ending';
      bookRound(m.series, m.world);
    },
    ending(dt) { stepLive(m.world, dt, NO_INPUTS, rng); },
    // A team without a player holds the next round up.
    between(dt) {
      m.left -= dt;
      if (m.left <= 0) start();
    },
  };

  // The next round, or the first one of a new match.
  function start() {
    if (!['lobby', 'between', 'over'].includes(m.phase) || !bothTeams()) return;
    if (m.phase === 'over') m.series = newSeries();
    const level = nextRound(m.series, LEVELS, m.level, rng);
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
      m.players.set(p.id, Object.assign(p, { here: true, hand: newHand(), told: null }));
      if (m.world?.live.phase === 'fight' && !soldierOf(p)) joinLive(m.world, p);
    },
    left({ id }) {
      if (m.players.has(id)) Object.assign(m.players.get(id), { here: false, hand: newHand() });
    },
    // His soldier stands still until the round ends.
    gone({ id }) {
      const p = m.players.get(id);
      const u = p && soldierOf(p);
      if (u) u.color = GONE_COLOR;
      m.players.delete(id);
    },
    start,
    again: start,
    pause() {
      if (m.phase === 'paused') m.phase = resumes;
      else if (['countdown', 'fight'].includes(m.phase)) {
        resumes = m.phase;
        m.phase = 'paused';
      }
    },
  };

  // What a phone shows in each phase but the fight and its countdown, where it depends on the soldier.
  const ended = () => (isDecided(m.series) ? 'over' : 'between');
  const STATES = { lobby: () => 'lobby', loading: () => 'lobby', paused: () => 'paused', ending: ended, between: ended, over: ended };

  // His own numbers once a round has ended: those of the round, or of the whole match when that was the last one.
  function tally(p) {
    if (m.world?.live.phase !== 'over') return {};
    const { kills, deaths } = (isDecided(m.series) ? m.series.tallies : m.world.live.stats).get(p.id) ?? newTally();
    return { tally: { kills, deaths } };
  }

  // Player `p`'s "you": his soldier as the phone needs to know him.
  function you(p) {
    const u = soldierOf(p);
    const { weapon, stock } = u?.hands ?? newHands();
    const wait = u && m.world.live.waiting.find((w) => w.unit === u.id)?.left;
    const inFight = () => (u?.alive ? 'alive' : wait == null ? 'out' : 'dead');
    return {
      id: p.id, hp: u ? u.hp : MAX_HP, weapon, stock, locked: !!u && locked(m.world, u),
      state: STATES[m.phase]?.() ?? inFight(), wait: wait ?? 0, color: p.color, canStart: bothTeams(),
      ...tally(p),
    };
  }

  // The phone counts the wait down by itself, so the seconds going by are no news.
  function tell() {
    for (const p of here()) {
      const news = you(p);
      const text = JSON.stringify({ ...news, wait: 0 });
      if (p.told === text) continue;
      p.told = text; // the last "you" he got
      send({ type: 'you', ...news });
    }
  }

  return m;
}
