// The line to the party server: this page claims to be the big screen, and claims again whenever it has to.
const RETRY_MS = 2000;

// on.ready(url): this is the big screen, and phones join at `url`. on.taken(): another one is open; it is asked
// again until that one closes. on.down(): no server answers. on.message(msg): everything the phones do.
export function connect(on) {
  const url = new URL('ws', location.href);
  url.protocol = url.protocol.replace('http', 'ws');
  let ws;
  const send = (msg) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg)); };
  const claim = () => send({ type: 'screen' });

  function open() {
    ws = new WebSocket(url);
    ws.addEventListener('open', claim);
    ws.addEventListener('message', ({ data }) => {
      const msg = JSON.parse(data);
      if (msg.type === 'ready') return on.ready(msg.url);
      if (msg.type !== 'refused') return on.message(msg);
      setTimeout(claim, RETRY_MS);
      return on.taken();
    });
    ws.addEventListener('close', () => {
      on.down();
      setTimeout(open, RETRY_MS);
    });
  }
  open();
  return send;
}
