import path from 'node:path';

export const DEFAULT_PORT = 8090;
export const PORT_ENV = 'PORT'; // the server listens on this environment variable's port, else DEFAULT_PORT
export const LOCALHOST = 'localhost';
export const SITE_ROOT = path.join(import.meta.dirname, '..');
export const QR_PATH = '/qr.svg';
export const SCREEN_PATH = '/party';
export const SOURCE_DIR = 'src';
// The only files served besides SOURCE_DIR: request path → file under the site root.
export const FILES = {
  '/': 'pad.html',
  '/pad.html': 'pad.html',
  [SCREEN_PATH]: 'party.html',
  '/party.html': 'party.html',
  '/index.html': 'index.html',
  '/favicon.svg': 'favicon.svg',
  '/llms.txt': 'llms.txt',
};
export const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
export const CONTENT_TYPE_BINARY = 'application/octet-stream';
export const HTTP_STATUS = { OK: 200, NOT_FOUND: 404 };

export const WS_PATH = '/ws';
export const MESSAGE_MAX_BYTES = 1024; // a longer message is dropped
export const FRAME_MAX_BYTES = 64 * 1024; // a longer frame closes its socket before it fills the memory
export const HEARTBEAT_MS = 3000; // a client that goes silent is cut one to two beats later
export const TEAMS = [0, 1];
export const MAX_PER_TEAM = 4;
export const NAME_MAX = 12;
export const MSG = {
  SCREEN: 'screen', READY: 'ready', REFUSED: 'refused', JOIN: 'join', JOINED: 'joined', LEFT: 'left',
  GONE: 'gone', MASTER: 'master', CLOSED: 'closed', YOU: 'you', BUZZ: 'buzz',
};
export const REFUSAL = {
  SCREEN_TAKEN: 'screen-taken', NO_SCREEN: 'no-screen', TEAM_FULL: 'team-full',
  BAD_NAME: 'bad-name', BAD_TEAM: 'bad-team',
};
// What a phone may tell the screen: message type → the only fields passed on.
export const INPUTS = {
  move: ['dir'], jump: [], weapon: ['weapon'], aim: ['a', 'p', 'x'], aimEnd: [], fire: ['a', 'p', 'x'],
};
export const MASTER_COMMANDS = ['start', 'pause', 'again'];
