// A thumb moves more often than anybody needs to hear it.
export const AIM_GAP_MS = 34; // at most 30 aims a second

// Passes messages on to `send`, but aims only so often. The newest aim waits its turn and is never lost, unless
// the pull it belongs to is over.
export function paceAims(send) {
  let timer = null;
  let next = null;

  function pass(aim) {
    next = null;
    timer = setTimeout(() => {
      timer = null;
      if (next) pass(next);
    }, AIM_GAP_MS);
    send(aim);
  }

  return (message) => {
    if (message.type === 'aim') {
      if (timer) next = message;
      else pass(message);
      return;
    }
    if (message.type === 'aimEnd' || message.type === 'fire') next = null;
    send(message);
  };
}
