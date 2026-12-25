// What the phone and the party server must agree on; server/constants.js has the server's side, and a test holds
// the two together.
export const WS_PATH = 'ws'; // next to pad.html
export const TAP_BUZZ = 12; // ms: the tick a button answers with
export const NAME_MAX = 12;
export const TEAM_NAMES = ['Blue', 'Red'];
export const REFUSAL = {
  SCREEN_TAKEN: 'screen-taken', NO_SCREEN: 'no-screen', TEAM_FULL: 'team-full',
  BAD_NAME: 'bad-name', BAD_TEAM: 'bad-team',
};
