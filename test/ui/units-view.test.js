import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld } from '../core/helpers.js';
import { drawUnits } from '../../src/ui/units-view.js';

const nothing = () => ({ addColorStop() {} }); // what every other canvas call does

test('a gravestone is gone once the liquid has risen over its foot', () => {
  const world = flatWorld();
  delete world.turn;
  world.live = { phase: 'over' };
  for (const u of world.teams.flatMap((t) => t.units)) u.alive = false; // so only graves are drawn
  world.liquidY = 700;
  const drawn = [];
  const ctx = new Proxy({}, { get: (_, k) => (k === 'translate' ? (x) => drawn.push(x) : nothing), set: () => true });
  const graves = [{ x: 100, y: 690 }, { x: 200, y: 700 }, { x: 300, y: 790 }];
  drawUnits(ctx, { unitFx: new Map(), drops: new Map() }, world, { graves }, 0, 0);
  assert.deepEqual(drawn, [100]);
});
