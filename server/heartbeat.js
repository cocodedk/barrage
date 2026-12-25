/** Pings every client each `ms` and cuts those that left the last ping unanswered: a phone out of Wi-Fi range
 *  never closes its socket. Returns the timer. */
export function startHeartbeat(wss, ms) {
  const silent = new WeakSet();
  wss.on('connection', (ws) => ws.on('pong', () => silent.delete(ws)));
  return setInterval(() => {
    for (const ws of wss.clients) {
      if (silent.has(ws)) {
        ws.terminate();
        continue;
      }
      silent.add(ws);
      ws.ping();
    }
  }, ms);
}
