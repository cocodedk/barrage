import { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import WebSocket from 'ws';
import { startServer } from '../index.js';

const REPLY_MS = 1000; // a missing message fails the test instead of hanging it

/** A fresh server for every test, started with `options`; returns the tools to talk to it over real sockets. */
export function party(options) {
  let server;
  beforeEach(async () => { server = await startServer({ port: 0, ...options }); });
  afterEach(() => server.close());

  /** A socket whose messages are read one at a time, in the order they arrived. */
  async function connect(wsOptions) {
    const ws = new WebSocket(`${server.url.replace('http', 'ws')}/ws`, wsOptions);
    const inbox = [];
    let wake = () => {};
    ws.on('message', (data) => { inbox.push(JSON.parse(data)); wake(); });
    await once(ws, 'open');
    return {
      ws,
      send: (type, payload) => ws.send(JSON.stringify({ type, ...payload })),
      /** The code the socket is closed with. */
      closed: async () => (await once(ws, 'close', { signal: AbortSignal.timeout(REPLY_MS) }))[0],
      async next() {
        if (!inbox.length) {
          await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('no message')), REPLY_MS);
            wake = () => { clearTimeout(timer); resolve(); };
          });
        }
        return inbox.shift();
      },
    };
  }

  async function openScreen() {
    const screen = await connect();
    screen.send('screen');
    assert.equal((await screen.next()).type, 'ready');
    return screen;
  }

  /** Joins a phone and takes the screen's notice of it; `reply` is what the phone was told. */
  async function join(screen, name = 'Ann', team = 0, token, wsOptions) {
    const phone = await connect(wsOptions);
    phone.send('join', { name, team, token });
    phone.reply = await phone.next();
    assert.equal(phone.reply.type, 'joined');
    let notice = await screen.next();
    if (notice.type === 'gone') [phone.gone, notice] = [notice.id, await screen.next()];
    phone.notice = notice;
    return phone;
  }

  /** Closes a phone and waits until the screen has heard of it. */
  async function drop(screen, phone) {
    phone.ws.close();
    assert.deepEqual(await screen.next(), { type: 'left', id: phone.reply.id });
  }

  return { connect, openScreen, join, drop, url: () => server.base };
}
