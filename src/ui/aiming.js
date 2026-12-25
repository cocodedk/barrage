// Who is drawn aiming, and with what: the active soldier of a turn game, or every living soldier
// of a party who may shoot. Pure.
import { activeUnit } from '../core/turns.js';

// [{ unit, weapon, power 0..1, charging, spot }]; spot: the airstrike's target { x, y } or null.
// cursor: the turn game's target. locked(world, unit): is a party soldier's last shot still running?
export function aimers(world, cursor, locked) {
  return world.live ? partyAimers(world, locked) : turnAimers(world, cursor);
}

function turnAimers(world, cursor) {
  const { turn } = world;
  const unit = activeUnit(world);
  if (!unit.alive || turn.phase !== 'aim') return [];
  return [{ unit, weapon: turn.weapon, power: turn.power, charging: turn.charging, spot: cursor }];
}

function partyAimers(world, locked) {
  if (world.live.phase !== 'fight') return [];
  return world.teams
    .flatMap((team) => team.units)
    .filter((u) => u.alive && !u.chute && !locked(world, u))
    .map((unit) => {
      const { weapon, power, aiming, markerX } = unit.hands;
      return { unit, weapon, power, charging: aiming, spot: markerX == null ? null : onSurface(world, markerX) };
    });
}

const onSurface = (world, x) => ({ x, y: Math.min(world.terrain.surfaceY(x), world.liquidY) });
