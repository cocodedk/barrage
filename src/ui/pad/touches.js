// What the thumbs mean: pointers in (an id and a point), the phone's messages out through `send`. No DOM, so
// two thumbs at once are tested with plain numbers. `feel(name)` tells the view what just happened: grab, full,
// fire, unlock, press or pick. Points are { x, y, across }, `across` being 0..1 over the airstrike strip.
import { WEAPONS, weaponById } from '../../core/weapons.js';
import { pullAim, pullFor } from './slingshot.js';

const DIRS = { left: -1, right: 1 };
export const NO_THUMB = 'agent'; // the pointer id of whoever plays through the page's tools

// How a weapon is fired: 'pull' the slingshot, 'place' a marker on the strip, or 'tap'.
export function modeOf(id) {
  const w = weaponById(id);
  if (w.target) return 'place';
  return w.planted ? 'tap' : 'pull';
}

export function createTouches(send, feel) {
  const held = new Map(); // pointer id -> { key, dir }, the newest last
  let dir = 0;
  let locked = false;
  let lastAim = { a: 0, p: 0 }; // dynamite is planted without aiming, so it keeps the soldier's aim

  const t = {
    weapon: WEAPONS[0].id,
    ready: false, // may aim, fire and change weapon
    thumb: null, // the pointer on the slingshot: { id, from, at }
    aim: null, // the aim the big screen shows right now, or null

    // Walking and jumping. A thumb may slide: a jump on the way keeps the direction it came with.
    press(id, key) {
      const was = held.get(id);
      if (was?.key === key) return;
      held.delete(id);
      held.set(id, { key, dir: DIRS[key] ?? was?.dir ?? 0 });
      feel('press');
      if (key === 'jump') send({ type: 'jump' });
      walk();
    },
    lift(id) {
      if (held.delete(id)) walk();
    },

    grab(id, at) {
      if (t.thumb) return;
      t.thumb = { id, at };
      if (!t.ready) return;
      feel('grab');
      begin();
    },
    drag(id, at) {
      if (t.thumb?.id !== id) return;
      t.thumb.at = at;
      if (t.ready) aim();
    },
    letGo(id) {
      if (t.thumb?.id !== id) return;
      const shot = t.ready && (modeOf(t.weapon) === 'tap' ? lastAim : t.aim);
      if (shot) {
        feel('fire');
        t.aim = null;
        send({ type: 'fire', ...shot });
      }
      t.thumb = null;
    },
    // The browser took the touch away (a call, a system gesture): never a shot.
    lose(id) {
      if (t.thumb?.id !== id) return;
      cancel();
      t.thumb = null;
    },

    // The same grab, pull and release for a player without thumbs. False while a real thumb is down.
    shoot(from, aim) {
      if (t.thumb) return false;
      t.grab(NO_THUMB, { ...from, across: aim.x });
      if (aim.p !== undefined) t.drag(NO_THUMB, pullFor(from, aim));
      t.letGo(NO_THUMB);
      return true;
    },

    pick(id) {
      if (!t.ready || id === t.weapon) return;
      feel('pick');
      const swap = load(id);
      send({ type: 'weapon', weapon: id });
      if (!t.thumb) return;
      if (swap) resume();
      else aim(); // the same pull, but the shotgun's power is not the bazooka's
    },

    update(you) {
      const alive = you.state === 'alive';
      const wasReady = t.ready;
      t.ready = alive && !you.locked;
      if (!t.ready) cancel();
      const swap = load(you.weapon);
      if (alive && locked && !you.locked) feel('unlock');
      locked = you.locked;
      if (t.thumb && t.ready && (swap || !wasReady)) resume();
    },
  };

  // Take weapon `id` in hand. True when it is fired another way, which ends the pull in progress.
  function load(id) {
    const swap = modeOf(id) !== modeOf(t.weapon);
    if (swap) cancel();
    t.weapon = id;
    return swap;
  }

  function walk() {
    const now = [...held.values()].findLast((h) => h.dir)?.dir ?? 0; // a jump by another finger is no stop
    if (now !== dir) send({ type: 'move', dir: now });
    dir = now;
  }

  // A thumb already down aims from where it is. A tap must be a new one, as lifting a tap cannot be undone.
  function resume() {
    if (modeOf(t.weapon) === 'tap') t.thumb = null;
    else begin();
  }

  function begin() {
    t.thumb.from = t.thumb.at;
    aim();
  }

  function aim() {
    const { from, at } = t.thumb;
    const mode = modeOf(t.weapon);
    if (mode === 'tap') return;
    const next = mode === 'place' ? { x: at.across } : pullAim(from, at);
    if (!next) return cancel();
    if (mode === 'pull') {
      if (weaponById(t.weapon).instant) next.p = 1; // the shotgun knows no power
      if (next.p === 1 && t.aim?.p !== 1) feel('full');
      lastAim = next;
    }
    t.aim = next;
    send({ type: 'aim', ...next });
  }

  function cancel() {
    if (t.aim) send({ type: 'aimEnd' });
    t.aim = null;
  }

  return t;
}
