// How party soldiers are told apart: their shades, where their name tags go and how long the ring
// of a drop lasts. Pure; party-view.js draws it.
import { WORLD_W, WORLD_H } from '../core/terrain-gen.js';
import { clamp } from '../core/math.js';

// By team, then seat. All four stay the team's own blue or red, only lighter or darker: from the sofa the team
// counts, and the name tells the players apart.
const SHADES = [
  ['#1f5cff', '#8dbbff', '#1233a0', '#4a94ff'],
  ['#ff3b30', '#ff9a8c', '#9c1018', '#ff6450'],
];
export const GONE_COLOR = '#8b909c'; // whose player gave up his seat, and his shade with it
export const soldierColor = (team, seat) => SHADES[team][seat];

export const TAG_H = 36;
const TAG_ROW = TAG_H + 3; // from one stacked tag to the next
const TAG_DROP = 27; // from the feet to the middle of the tag

// Move `tag` row by row until it clears every placed tag.
function slide(tag, placed, row) {
  const clash = (p) => Math.abs(p.x - tag.x) < (p.w + tag.w) / 2 && Math.abs(p.y - tag.y) < TAG_H;
  for (let hit = placed.find(clash); hit; hit = placed.find(clash)) tag.y = hit.y + row;
}

// Name tags for soldiers with their feet at (x, y) and a tag w wide: the middle of each tag, under
// the feet so it never hides an aim line. Tags that would overlap stack downward, or upward where
// the world ends. Earlier in the list wins, so tags do not swap places while soldiers mingle.
export function placeTags(list) {
  const placed = [];
  const bottom = WORLD_H - TAG_H / 2;
  for (const { x, y, w } of list) {
    const home = clamp(y + TAG_DROP, TAG_H / 2, bottom);
    const tag = { x: clamp(x, w / 2, WORLD_W - w / 2), y: home, w };
    slide(tag, placed, TAG_ROW);
    if (tag.y > bottom) {
      tag.y = home;
      slide(tag, placed, -TAG_ROW);
    }
    placed.push(tag);
  }
  return placed;
}

export const DROP_RING = 2; // s a ring marks a soldier who drops in

// drops: Map(unit id -> seconds since his 'drop' event).
export function ageDrops(drops, dt) {
  for (const [id, age] of drops) {
    if (age + dt < DROP_RING) drops.set(id, age + dt);
    else drops.delete(id);
  }
}
