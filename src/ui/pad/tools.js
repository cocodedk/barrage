// The phone's tools for an AI agent (WebMCP). They press the same buttons and pull the same slingshot as thumbs do.
import { WEAPONS, weaponById } from '../../core/weapons.js';
import { given, refuse } from '../webmcp.js';
import { NAME_MAX, TEAM_NAMES } from './constants.js';
import { MASTER_LABELS, masterMove } from './master.js';
import { NO_THUMB, modeOf } from './touches.js';
import { carried } from './weapon-row.js';

const TEAMS = TEAM_NAMES.map((name) => name.toLowerCase());
const WALKS = ['left', 'right', 'none'];
const WALK_S = 0.5;
const WALK_MAX_S = 3;
const JOIN_MS = 5000;

const share = (v) => typeof v === 'number' && v >= 0 && v <= 1;
// Resolves with `event` or after `ms`, whichever comes first.
const atMost = (ms, event) => new Promise((done) => {
  const timer = setTimeout(done, ms);
  event.then(() => {
    clearTimeout(timer);
    done();
  });
});
const number = (description) => ({ type: 'number', description });
const schema = (properties, required = []) => ({ type: 'object', properties, required });

// session: createSession()'s; door: the join screen; pad(): the controls, once there is a soldier.
export function padTools({ session, door, pad }) {
  function report() {
    const { view, notice, name, team, master, you } = session.look();
    const soldier = you && {
      state: you.state,
      hp: you.hp,
      weapon: pad().weapon(),
      weapons: carried(you.stock),
      uses_left: you.stock,
      locked: you.locked,
      seconds_until_drop: you.wait,
      own_numbers: you.tally ?? null, // { kills, deaths }
    };
    return { view, notice, name, team: TEAMS[team] ?? null, game_master: master, soldier };
  }

  // Why the soldier cannot act now, or undefined. A shot in the air locks his weapon, never his legs.
  function idle(armed) {
    const { view, you } = session.look();
    if (view !== 'playing') return refuse('You are not in a game. Ask describe what the phone shows.', { view });
    if (you.state !== 'alive') return refuse('The soldier cannot act now.', { state: you.state });
    if (armed && you.locked) return refuse('Locked until the last shot has ended; describe says when.', { locked: true });
  }

  async function join(input) {
    const { name, team } = given(input);
    if (session.look().view !== 'join') return refuse('The join screen is not open.', report());
    if (typeof name !== 'string' || !name.trim() || name.trim().length > NAME_MAX) {
      return refuse(`The name must have 1 to ${NAME_MAX} characters.`);
    }
    if (!TEAMS.includes(team)) return refuse('Unknown team.', { teams: TEAMS });
    await atMost(JOIN_MS, door.join(name, TEAMS.indexOf(team)));
    const now = report();
    return now.view === 'playing' ? { ok: true, ...now } : refuse(now.notice || 'The big screen has not answered yet.', now);
  }

  async function move(input, { signal } = {}) {
    const { walk = 'none', jump = false, seconds = WALK_S } = given(input);
    if (!WALKS.includes(walk)) return refuse('Unknown way to walk.', { walk: WALKS });
    if (typeof jump !== 'boolean') return refuse('jump must be true or false.');
    if (typeof seconds !== 'number' || !(seconds > 0 && seconds <= WALK_MAX_S)) {
      return refuse(`seconds must be above 0 and at most ${WALK_MAX_S}.`);
    }
    if (walk === 'none' && !jump) return refuse('Nothing to do: give walk, jump or both.');
    const no = idle(false);
    if (no) return no;
    if (walk !== 'none') pad().press(NO_THUMB, walk);
    if (jump) pad().press(NO_THUMB, 'jump'); // the same thumb slides over, so he keeps walking
    if (walk !== 'none') {
      await atMost(seconds * 1000, new Promise((stop) => { signal?.addEventListener('abort', stop); }));
    }
    pad().lift(NO_THUMB);
    return { ok: true, walk, jump };
  }

  async function choose(input) {
    const no = idle(true);
    if (no) return no;
    const { weapon } = given(input);
    const weapons = carried(session.look().you.stock);
    if (!weapons.includes(weapon)) return refuse('The soldier does not hold that weapon.', { weapons });
    pad().pick(weapon);
    return { ok: true, weapon };
  }

  async function fire(input) {
    const no = idle(true);
    if (no) return no;
    const { angle, power = 1, x } = given(input);
    const weapon = pad().weapon();
    const mode = modeOf(weapon);
    if (mode === 'place' && !share(x)) return refuse('The airstrike needs x from 0 to 1.', { weapon });
    if (mode === 'pull' && !(Number.isFinite(angle) && share(power))) {
      return refuse(`${weaponById(weapon).name} needs an angle in degrees and a power from 0 to 1.`, { weapon });
    }
    const aim = { place: { x }, pull: { a: (angle * Math.PI) / 180, p: power }, tap: {} }[mode];
    if (!pad().fire(aim)) return refuse('A thumb is already on the slingshot.');
    return { ok: true, weapon };
  }

  async function runGame(input) {
    const { view, master, you } = session.look();
    const move = view === 'playing' && masterMove({ ...you, master });
    if (!move) return refuse('Only the game master has a button, and only in a game.');
    if (given(input).button !== move.label) return refuse('The button says something else now.', { button: move.label });
    if (!move.ready) return refuse('Both teams need a player first.');
    session.send({ type: move.type });
    return { ok: true };
  }

  return [{
    name: 'describe',
    title: 'What the phone shows',
    description: 'Says what is on this phone: the view (connecting, join, playing, lost or elsewhere), the player\'s '
      + 'name and team, whether he is game master, and his soldier\'s state, health, weapons and lock, and his own kills '
      + 'and deaths once a round or the match has ended. The battlefield is on the big screen only.',
    inputSchema: schema({}),
    annotations: { readOnlyHint: true },
    execute: async () => report(),
  }, {
    name: 'join',
    title: 'Join a team',
    description: 'Joins the party game under a name, as tapping a team does, and answers with what the phone shows then.',
    inputSchema: schema({
      name: { type: 'string', maxLength: NAME_MAX, description: 'Shown under the soldier on the big screen.' },
      team: { type: 'string', enum: TEAMS },
    }, ['name', 'team']),
    execute: join,
  }, {
    name: 'move',
    title: 'Walk or jump',
    description: 'Walks left or right for a while and then stops, jumps, or does both. Works while a shot is in the '
      + 'air, and steers the parachute.',
    inputSchema: schema({
      walk: { type: 'string', enum: WALKS, description: 'Default none.' },
      jump: { type: 'boolean', description: 'Default false.' },
      seconds: number(`How long to walk, at most ${WALK_MAX_S}. Default ${WALK_S}.`),
    }),
    execute: move,
  }, {
    name: 'choose_weapon',
    title: 'Take a weapon',
    description: 'Takes a weapon in hand and answers with its name. airstrike and dynamite come from crates and can be '
      + 'taken only while the soldier holds one. Refused while a shot is in the air.',
    inputSchema: schema({ weapon: { type: 'string', enum: WEAPONS.map((w) => w.id) } }, ['weapon']),
    execute: choose,
  }, {
    name: 'fire',
    title: 'Fire',
    description: 'Fires the weapon in hand, which then stays locked until the shot has ended. Where it lands is shown '
      + 'on the big screen only.',
    inputSchema: schema({
      angle: number('Degrees: 0 is right, 90 straight up, 180 left, -90 down. Not used by airstrike and dynamite.'),
      power: number('0 to 1, default 1. The shotgun ignores it.'),
      x: number('Airstrike only, and needed there: 0 is the left edge of the world, 1 the right.'),
    }),
    execute: fire,
  }, {
    name: 'run_game',
    title: 'Start, pause, next round or play again',
    description: 'Presses the game master\'s one button, which says Start or Play again between matches, Next round '
      + 'between rounds, and Pause or Continue during one.',
    inputSchema: schema({
      button: { type: 'string', enum: MASTER_LABELS, description: 'What the button says now.' },
    }, ['button']),
    execute: runGame,
  }];
}
