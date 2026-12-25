// The phone's controls: walk and jump under the left thumb, the slingshot under the right, a row of weapons and
// the health bar. createPad(root, send) builds them in `root`; send(message) gets what the thumbs do, and
// update(you) takes the big screen's "you" message, the only truth about health, weapons, lock and state.
import { MAX_HP } from '../../core/units.js';
import { h, replayClass } from '../screens/dom.js';
import { TAP_BUZZ } from './constants.js';
import { createTouches } from './touches.js';
import { strikeX } from './slingshot.js';
import { createWeaponRow } from './weapon-row.js';
import { createStage } from './stage.js';
import { createVeil } from './veil.js';
import { createMasterButton } from './master.js';
import { createFlash } from './flash.js';

const LOW_HP = 25;
const VIBRATE = { press: TAP_BUZZ, pick: TAP_BUZZ, grab: 10, full: 22, fire: 45, unlock: [16, 40, 28] }; // ms
const KEYS = [
  ['left', 'Walk left', 'M15.5 5.5 L8 12 L15.5 18.5'],
  ['jump', 'Jump', 'M5.5 15.5 L12 8 L18.5 15.5'],
  ['right', 'Walk right', 'M8.5 5.5 L16 12 L8.5 18.5'],
];

function key([name, label, path]) {
  const b = h('button', `pad-key pad-${name}`);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  return { name, el: b };
}

// Every touch belongs to the element it began on, wherever the thumb wanders. `lost` comes when it is over,
// however it ended: after `up`, or alone when the browser took the touch away.
function track(el, down, move, up, lost) {
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    down(e);
  });
  el.addEventListener('pointermove', (e) => el.hasPointerCapture(e.pointerId) && move(e));
  el.addEventListener('pointerup', up);
  el.addEventListener('lostpointercapture', lost);
}

export function createPad(root, send) {
  const keys = KEYS.map(key);
  const moves = h('div', 'pad-moves', ...keys.map((k) => k.el));
  const area = h('div', 'pad-area');
  const health = h('div', 'pad-health', h('i', 'pad-lost'), h('i', 'pad-left-hp'));
  health.setAttribute('role', 'meter');
  health.setAttribute('aria-label', 'Health');
  health.setAttribute('aria-valuemax', MAX_HP);
  const canvas = h('canvas', 'pad-stage');
  const veil = createVeil();
  const flashOf = createFlash();
  let you = null;

  const touches = createTouches(send, (what) => {
    navigator.vibrate?.(VIBRATE[what]);
    if (what === 'fire') stage.fire();
    if (what === 'unlock') stage.open();
  });
  const weapons = createWeaponRow(pick);
  function pick(id) {
    touches.pick(id);
    weapons.render(you.stock, touches.weapon);
  }
  const master = createMasterButton((message) => {
    navigator.vibrate?.(TAP_BUZZ);
    send(message);
  });
  const pad = h('div', 'pad', canvas, area, weapons.el, moves, health, veil.el, master.el);
  root.append(pad);
  const stage = createStage(canvas, area, touches);
  const paper = document.createElement('canvas').getContext('2d');

  // The key under a touch: any near one for a fresh press, only one the thumb is really on while it slides.
  function keyAt(e, fresh) {
    let best = null;
    for (const k of keys) {
      const r = k.el.getBoundingClientRect();
      const d = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
      if ((fresh || d < r.width / 2) && !(best?.d <= d)) best = { d, name: k.name };
    }
    return best?.name;
  }
  const lit = new Map(); // pointer id -> the key it lights
  function press(id, name) {
    if (!name) return;
    touches.press(id, name);
    lit.set(id, name);
    light();
  }
  function lift(id) {
    touches.lift(id);
    lit.delete(id);
    light();
  }
  const light = () => keys.forEach((k) => k.el.classList.toggle('on', [...lit.values()].includes(k.name)));

  function point(e) {
    const r = area.getBoundingClientRect();
    const x = e.clientX - r.x;
    return { x, y: e.clientY - r.y, across: strikeX(x, r.width) };
  }

  const slide = (fresh) => (e) => press(e.pointerId, keyAt(e, fresh));
  const lifted = (e) => lift(e.pointerId);
  track(moves, slide(true), slide(false), lifted, lifted);
  track(
    area,
    (e) => touches.grab(e.pointerId, point(e)),
    (e) => touches.drag(e.pointerId, point(e)),
    (e) => touches.letGo(e.pointerId),
    (e) => touches.lose(e.pointerId),
  );
  // Turning the phone moves the area away under the thumb, and what is left of the pull must not fire.
  new ResizeObserver(() => touches.lose(touches.thumb?.id)).observe(area);
  root.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press is a held button

  return {
    press,
    lift,
    pick,
    weapon: () => touches.weapon,
    fire: (aim) => touches.shoot({ x: area.clientWidth / 2, y: area.clientHeight / 2 }, aim),
    update(next) {
      const alive = next.state === 'alive';
      if (next.color !== you?.color) {
        paper.fillStyle = next.color;
        stage.color(paper.fillStyle); // any css colour comes back as #rrggbb
        pad.style.setProperty('--me', next.color);
      }
      if (next.state !== you?.state) stage.show(alive);
      const flash = flashOf(next);
      if (flash) {
        pad.style.setProperty('--flash', flash);
        replayClass(pad, 'flash');
      }
      you = next;
      touches.update(you);
      weapons.render(you.stock, touches.weapon);
      veil.render(you);
      master.render(you);
      pad.classList.toggle('away', !alive);
      pad.classList.toggle('locked', you.locked);
      pad.classList.toggle('low', you.hp <= LOW_HP);
      pad.style.setProperty('--hp', you.hp / MAX_HP);
      health.setAttribute('aria-valuenow', Math.ceil(you.hp));
    },
  };
}
