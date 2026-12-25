// The row of weapon buttons: the game's own icons, and the crate weapons only while you hold one.
import { WEAPONS, weaponById } from '../../core/weapons.js';
import { h } from '../screens/dom.js';
import { sticker } from './ink.js';

const ICON = 52; // px

// The weapons to show, crate weapons last. `stock` counts the limited ones; the rest never run out.
export function carried(stock) {
  const free = WEAPONS.filter((w) => !(w.id in stock)).map((w) => w.id);
  return [...free, ...Object.keys(stock).filter((id) => stock[id] > 0)];
}

export function createWeaponRow(onPick) {
  const free = h('div', 'pad-group');
  const crates = h('div', 'pad-group'); // apart, so in portrait they wrap to the next line together
  const el = h('div', 'pad-weapons', free, crates);
  const buttons = new Map();

  function make(id) {
    const icon = sticker(id, ICON, devicePixelRatio || 1);
    const b = h('button', 'pad-weapon', icon, h('span', 'pad-pips'));
    b.type = 'button';
    b.setAttribute('aria-label', weaponById(id).name);
    b.addEventListener('pointerdown', () => onPick(id));
    buttons.set(id, b);
    return b;
  }

  return {
    el,
    render(stock, chosen) {
      const ids = carried(stock);
      for (const [id, b] of buttons) if (!ids.includes(id)) b.remove();
      for (const id of ids) {
        const b = buttons.get(id) ?? make(id);
        if (!b.parentNode) (id in stock ? crates : free).append(b);
        b.classList.toggle('on', id === chosen);
        b.setAttribute('aria-pressed', id === chosen);
        b.lastChild.replaceChildren(...Array.from({ length: stock[id] ?? 0 }, () => h('i'))); // one dot, one use
      }
    },
  };
}
