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
