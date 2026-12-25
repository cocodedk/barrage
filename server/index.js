import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { WebSocketServer } from 'ws';
import { createRelay } from './relay.js';
import { startHeartbeat } from './heartbeat.js';
import { baseUrl } from './lan.js';
import { qrSvg } from './qr.js';
import {
  DEFAULT_PORT, PORT_ENV, LOCALHOST, SITE_ROOT, QR_PATH, SCREEN_PATH, SOURCE_DIR, FILES,
  CONTENT_TYPES, CONTENT_TYPE_BINARY, HTTP_STATUS, WS_PATH, FRAME_MAX_BYTES, HEARTBEAT_MS,
} from './constants.js';

/** The file under root a request path may read, or null when it is not on the allow-list. */
function allowedFile(root, pathname) {
  if (Object.hasOwn(FILES, pathname)) return path.join(root, FILES[pathname]);
  const file = path.join(root, decodeURIComponent(pathname));
  return file.startsWith(path.join(root, SOURCE_DIR) + path.sep) ? file : null;
}

async function readSite(root, pathname) {
  const file = allowedFile(root, pathname);
  if (!file) throw new Error('not allowed');
  return { body: await readFile(file), type: CONTENT_TYPES[path.extname(file)] ?? CONTENT_TYPE_BINARY };
}

/** The party pages, the join QR code and the WebSocket relay on one port. */
export function startServer({ port = DEFAULT_PORT, root = SITE_ROOT, heartbeatMs = HEARTBEAT_MS } = {}) {
  const dir = path.resolve(root);
  let base;
  const server = http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, base);
      const { body, type } = pathname === QR_PATH
        ? { body: await qrSvg(base), type: CONTENT_TYPES['.svg'] }
        : await readSite(dir, pathname);
      res.writeHead(HTTP_STATUS.OK, { 'content-type': type }).end(body);
    } catch {
      res.writeHead(HTTP_STATUS.NOT_FOUND).end();
    }
  });
  const wss = new WebSocketServer({ server, path: WS_PATH, maxPayload: FRAME_MAX_BYTES });
  const heartbeat = startHeartbeat(wss, heartbeatMs);

  return new Promise((resolve) => server.listen(port, () => {
    const actual = server.address().port;
    base = baseUrl(process.env, os.networkInterfaces(), actual);
    wss.on('connection', createRelay(base));
    resolve({
      url: `http://${LOCALHOST}:${actual}`,
      base,
      close() {
        clearInterval(heartbeat);
        for (const client of wss.clients) client.terminate();
        wss.close();
        server.closeAllConnections();
        return new Promise((done) => server.close(done));
      },
    });
  }));
}

if (process.argv[1] === import.meta.filename) { // import.meta.main needs Node 24; a Raspberry Pi has 20
  const { base } = await startServer({ port: Number(process.env[PORT_ENV]) || DEFAULT_PORT });
  console.log(`Big screen: ${base}${SCREEN_PATH}`);
}
