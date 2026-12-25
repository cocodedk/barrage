// What the phone remembers between visits: the player's name and the token of his soldier. Every tab shares it, so
// it also says which tab plays him. Where storage is blocked it is remembered for as long as the page is open.
const KEY = 'barrage.pad.v1';

export function createMemory() {
  const tab = Math.random().toString(36).slice(2);
  let kept = { name: '', token: null, tab: null };

  function load() {
    try {
      kept = { ...kept, ...JSON.parse(globalThis.localStorage.getItem(KEY)) };
    } catch {
      // blocked or corrupt: keep what this page knows
    }
    return kept;
  }
  function save(patch) {
    kept = { ...load(), ...patch };
    try {
      globalThis.localStorage.setItem(KEY, JSON.stringify(kept));
    } catch {
      // full or blocked: it holds for this visit
    }
  }

  return {
    save,
    name: () => load().name,
    token: () => load().token,
    claim: () => save({ tab }),
    mine: () => load().tab === tab,
  };
}
