// The big screen's WebMCP tools. They only read: the phones play, as the people in the room do.
import { TEAM_NAMES } from '../../core/live/live.js';

const NO_INPUT = { type: 'object', properties: {}, additionalProperties: false };

const ABOUT = {
  offline: 'No party server answers where this page came from. The page says how to start one.',
  taken: 'Another big screen shows this party. This one takes over when that one closes.',
  lobby: 'The lobby: a QR code and an address for phones, and the players of both teams as they join.',
  loading: 'The next level is being drawn.',
  fight: 'A round: every phone controls one soldier, and all of them move and shoot at once.',
  paused: 'A paused round. The game master goes on from the phone.',
  ending: 'The last blast of a round.',
  over: 'The winner of the round. The game master starts the next one from the phone.',
};

const player = (match, p) => {
  const { state, hp, weapon, locked } = match.you(p);
  return { name: p.name, team: TEAM_NAMES[p.team], connected: p.here, state, hp, weapon, locked };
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
        tools: { describe: 'this answer', get_state: 'the players, the lives, the clock, the wind and the winner' },
      }),
    },
    {
      name: 'get_state',
      description: 'Returns what the big screen shows as data: the address for phones, the level, every player with health, weapon and shot lock, the lives left per team, the clock in seconds, the wind and the winner.',
      inputSchema: NO_INPUT,
      annotations: { readOnlyHint: true, untrustedContentHint: true }, // the names are the players' own
      execute: async () => {
        const { world } = match;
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
          winner: TEAM_NAMES[world?.winner] ?? world?.winner ?? null, // a team, 'draw', or nobody yet
        };
      },
    },
  ];
}
