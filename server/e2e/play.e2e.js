// The whole party in a real Chrome: one big screen and two phones, driven through the WebMCP tools of their
// pages. `npm run e2e` in server/; it needs Google Chrome, so it is not part of `node --test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startServer } from '../index.js';
import { SCREEN_PATH } from '../constants.js';

const WAIT_MS = 15000;
const POLL_MS = 50;
const DOWN = { angle: -90, power: 1 }; // into his own feet: the one shot that hits on every level
const FULL_HP = 100;

// Calls a tool as an agent would.
const call = (page, name, input = {}) => page.evaluate(async ([n, i]) => {
  const tool = (await document.modelContext.getTools()).find((t) => t.name === n);
  return tool ? JSON.parse(await document.modelContext.executeTool(tool, i)) : { notListed: n };
}, [name, input]);

// Asks again until `good(answer)`; fails with the last answer.
async function until(what, ask, good) {
  let answer;
  for (const end = Date.now() + WAIT_MS; Date.now() < end;) {
    answer = await ask();
    if (good(answer)) return answer;
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
  return assert.fail(`${what}; last answer: ${JSON.stringify(answer)}`);
}

const listed = (page, names) => until(
  `tools ${names} are not listed`,
  () => page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name)),
  (have) => names.every((n) => have.includes(n)),
);

test('two phones join, start and fire, and both screens see the lock and the damage', async (t) => {
  const server = await startServer({ port: 0 });
  t.after(() => server.close());
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-features=WebMCP'] });
  t.after(() => browser.close());
  const errors = [];
  async function open(path, viewport, tools) {
    const page = await (await browser.newContext({ viewport })).newPage(); // a context of its own, like a device
    page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
    await page.goto(server.url + path);
    await listed(page, tools);
    return page;
  }
  const screen = await open(SCREEN_PATH, { width: 1920, height: 1080 }, ['describe', 'get_state']);
  const state = () => call(screen, 'get_state');
  await until('the page is not the big screen', state, (s) => s.address);

  const phones = [];
  for (const [name, team] of [['Sara', 'blue'], ['Ali', 'red']]) {
    const phone = await open('/', { width: 844, height: 390 }, ['describe', 'join', 'fire']);
    await until(`${name} cannot join`, () => call(phone, 'join', { name, team }), (a) => a.ok);
    phones.push(phone);
  }
  const [sara] = phones;
  const lobby = await until('nobody can start', state, (s) => s.canStart);
  assert.deepEqual(lobby.players.map((p) => [p.name, p.team]), [['Sara', 'Blue'], ['Ali', 'Red']]);
  assert.equal(lobby.gameMaster, 'Sara');

  await sara.getByRole('button', { name: 'Start' }).click(); // the one step the phone has no tool for
  await until('no fight', state, (s) => s.showing === 'fight');
  await until('Sara cannot fire', () => call(sara, 'fire', DOWN), (a) => a.ok); // refused until she has landed
  await until('no lock on the phone', () => call(sara, 'describe'), (d) => d.soldier.locked);
  const hit = await until('no damage on the big screen', state, (s) => s.players[0].hp < FULL_HP);
  assert.equal(hit.players[0].locked, true);
  await until('no damage on the phone', () => call(sara, 'describe'), (d) => d.soldier.hp < FULL_HP);
  await until('the lock never opens', () => call(sara, 'describe'), (d) => !d.soldier.locked);
  assert.deepEqual(errors, []);
});
