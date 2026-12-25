// The big screen's WebMCP tools. They only read: the phones play, as the people in the room do.
import { TEAM_NAMES } from '../../core/live/live.js';
import { awards } from '../../core/live/series.js';
import { AWARD_TEXT } from './podium.js';

const NO_INPUT = { type: 'object', properties: {}, additionalProperties: false };

const ABOUT = {
  offline: 'No party server answers where this page came from. The page says how to start one.',
  taken: 'Another big screen shows this party. This one takes over when that one closes.',
  lobby: 'The lobby: a QR code and an address for phones, and the players of both teams as they join.',
  loading: 'The next level is being drawn.',
  countdown: 'Three seconds over the still battlefield, then everybody falls in together.',
  fight: 'A round: every phone controls one soldier, and all of them move and shoot at once.',
  paused: 'A paused round. The game master goes on from the phone.',
  ending: 'The last blast of a round.',
  between: 'The winner of a round and the score of the match. The next round starts by itself after a few seconds, or when the game master taps Next round.',
  over: 'The end of the match, best of three rounds: the winners on the podium, and the awards. The game master starts a new match from the phone.',
};

const player = (match, p) => {
  const { state, hp, weapon, locked } = match.you(p);
  return { name: p.name, team: TEAM_NAMES[p.team], connected: p.here, state, hp, weapon, locked };
};

const award = ({ kind, value, winners }) => {
  const { title, reason } = AWARD_TEXT[kind];
  return { title, players: winners.map((p) => p.name), reason: reason(value) };
};

// showing(): a key of ABOUT. address(): where phones join, or null.
export function partyTools(match, showing, address) {
  return [
    {
      name: 'describe',
      description: 'Says in English what this page is, what is on it right now, and which tools it has.',
      inputSchema: NO_INPUT,
      annotations: { readOnlyHint: true },
      execute: async () => ({
        page: 'Barrage party mode, the big screen: two teams fight in real time, and each player’s phone is the controller.',
        showing: showing(),
        about: ABOUT[showing()],
        join: address() && `Open ${address()} on a phone on the same Wi-Fi.`,
        tools: { describe: 'this answer', get_state: 'the players, the lives, the clock, the wind, the winner, the rounds won and the awards' },
      }),
    },
    {
      name: 'get_state',
      description: 'Returns what the big screen shows as data: the address for phones, the level, every player with health, weapon and shot lock, the lives left per team, the clock in seconds, the wind, the winner of the round, the round of the match, the rounds each team has won, and the awards at the end of the match.',
      inputSchema: NO_INPUT,
      annotations: { readOnlyHint: true, untrustedContentHint: true }, // the names are the players' own
      execute: async () => {
        const { world, series } = match;
        return {
          showing: showing(),
          address: address(),
          canStart: match.canStart(),
          gameMaster: match.master()?.name ?? null,
          level: world?.level.name ?? null,
          players: [...match.players.values()].map((p) => player(match, p)),
          lives: world && Object.fromEntries(TEAM_NAMES.map((name, i) => [name, world.live.lives[i]])),
          seconds: world && Math.floor(world.live.time),
          wind: world && Math.round(world.wind),
          round: series.round || null, // of the match; a drawn round is played again under its number
          wins: Object.fromEntries(TEAM_NAMES.map((name, i) => [name, series.wins[i]])),
          winner: TEAM_NAMES[world?.winner] ?? world?.winner ?? null, // a team, 'draw', or nobody yet
          awards: match.phase === 'over' ? awards(series).map(award) : null,
        };
      },
    },
  ];
}
