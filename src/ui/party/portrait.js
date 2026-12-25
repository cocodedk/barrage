// A soldier in his player's shade, for the lobby's lists and the winners' row.
import { makeCanvas } from '../sprites.js';
import { drawSoldier } from '../soldier.js';
import { newHands } from '../../core/live/hands.js';

const PX = 160; // of the square canvas; css sets the size on the page
const SCALE = 3.5; // leaves room for the bazooka
const CALM = { sx: 1, sy: 1, flinch: 0, walking: false };

// Blue looks right and Red looks left, so the teams face each other.
export function portrait({ color, team }) {
  const c = makeCanvas(PX, PX);
  const ctx = c.getContext('2d');
  ctx.scale(SCALE, SCALE);
  drawSoldier(ctx, { x: PX / SCALE / 2, y: PX / SCALE - 3, facing: team === 0 ? 1 : -1, aim: 0.3 }, color, CALM, newHands().weapon);
  return c;
}
