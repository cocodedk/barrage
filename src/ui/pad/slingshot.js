// The slingshot's geometry: touch points in, aims out. Points are CSS px with y down; an aim's `a` is
// radians with up positive (0 = right), so it covers the full circle.
import { clamp } from '../../core/math.js';

export const DEAD_ZONE = 22; // px around the start of the touch where letting go cancels
export const FULL_PULL = 110; // px of pull that give full power
export const STRIP_INSET = 28; // px the airstrike strip keeps clear of the area's sides

// Pulling from `from` to `to` aims the opposite way: { a, p 0..1 }, or null inside the dead zone.
export function pullAim(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const pull = Math.hypot(dx, dy);
  if (pull < DEAD_ZONE) return null;
  return { a: Math.atan2(dy, 0 - dx), p: Math.min(1, (pull - DEAD_ZONE) / (FULL_PULL - DEAD_ZONE)) };
}

// The other way round: where a pull that began at `from` ends when it aims at `a` with power `p`. The hair more
// keeps rounding from dropping a pull of no power into the dead zone.
export function pullFor(from, { a, p }) {
  const pull = DEAD_ZONE + p * (FULL_PULL - DEAD_ZONE) + 1e-6;
  return { x: from.x - Math.cos(a) * pull, y: from.y + Math.sin(a) * pull };
}

// Where a touch at `x` in an area `width` px wide lies across the world, 0..1.
export const strikeX = (x, width) => clamp((x - STRIP_INSET) / (width - 2 * STRIP_INSET), 0, 1);
