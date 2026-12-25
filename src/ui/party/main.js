// The party's big screen: connects to the server, and shows what match.js is up to. The phones run everything.
import { LEVELS } from '../../core/levels.js';
import { makeRng } from '../../core/rng.js';
import { createMatch as createAttract, stepMatch, drawMatch, replayAttract } from '../game.js';
import { ROUND_END_DELAY, afterPaint, behindCard, newSeed, startLoop } from '../run.js';
import { unlockAudio, soundRuns, toggleMute } from '../audio.js';
import { createDebug } from '../debug.js';
import { createScreens, toast } from '../screens/stage.js';
import { loadingScreen } from '../screens/loading.js';
import { offerTools } from '../webmcp.js';
import { connect } from './net.js';
import { createMatch } from './match.js';
import { createBattle, stepBattle, drawBattle } from './battle.js';
import { lobbyScreen } from './lobby.js';
import { countdownScreen, goScreen, pausedScreen, roundScreen, offlineScreen, takenScreen } from './cards.js';
import { podiumScreen } from './podium.js';
import { partyTools } from './tools.js';

const canvas = document.getElementById('game');
const stage = createScreens(document.getElementById('ui'));
const soundHint = document.getElementById('sound');
const app = { line: null, url: null, attract: null, battle: null, shown: null, screen: null };

const send = connect({
  ready(url) { line('ready', url); },
  taken() { line('taken'); },
  down() { line('offline'); },
  message(msg) {
    match.receive(msg);
    refresh();
  },
});
const match = createMatch(send, makeRng(newSeed()));

// No line, no party: the server has forgotten every seat.
function line(state, url = null) {
  if (state !== 'ready') match.reset();
  Object.assign(app, { line: state, url });
  refresh();
}
const showing = () => (app.line === 'ready' ? match.phase : app.line ?? 'offline');

// Each gets the name of the screen before it. The fight and its last blast have the canvas to themselves, but for
// the word that starts them.
const SCREENS = {
  offline: offlineScreen,
  taken: takenScreen,
  lobby: () => lobbyScreen(match, app.url),
  loading: () => loadingScreen(match.level, `Round ${match.series.round}`),
  countdown: () => countdownScreen(match),
  fight: (from) => (from === 'countdown' ? goScreen() : null),
  paused: () => pausedScreen(match, app.url),
  between: () => roundScreen(match, app.url),
  over: () => podiumScreen(match, app.url),
};

function refresh() {
  const now = showing();
  if (now !== app.shown) {
    app.screen = SCREENS[now]?.(app.shown) ?? null;
    app.shown = now;
    stage.show(app.screen);
    if (now === 'loading') load();
    if (now === 'lobby' || now === 'offline' || now === 'taken') backdrop();
  }
  app.screen?.update?.();
}

// The title's battle between two computers, behind every screen without a fight of its own.
function backdrop() {
  app.battle = null;
  if (app.attract) return;
  afterPaint(() => {
    if (app.battle || app.attract || showing() === 'loading') return;
    app.attract = createAttract(canvas, LEVELS[newSeed() % LEVELS.length], 'campaign', newSeed(), { attract: true });
  });
}

function load() {
  const { level } = match;
  app.battle = null;
  behindCard(
    () => match.phase === 'loading' && match.level === level,
    () => {
      const world = match.enter();
      refresh(); // back to the lobby when a team has emptied
      return world && createBattle(canvas, world, send);
    },
    (battle) => {
      app.battle = battle;
      match.countDown();
      refresh();
    },
  );
}

const debug = createDebug({ match, app });

function frame(dt, t) {
  soundHint.hidden = soundRuns();
  const { battle, attract } = app;
  const t0 = performance.now();
  if (battle) {
    if (match.phase !== 'paused') stepBattle(battle, dt, match.tick);
    if (match.phase === 'ending' && battle.overTime > ROUND_END_DELAY) match.finish();
    if (showing() !== app.shown) refresh();
    app.screen?.count?.();
  } else if (attract) {
    replayAttract(attract);
    stepMatch(attract, dt, null);
  } else return;
  const t1 = performance.now();
  if (battle) drawBattle(battle, t);
  else drawMatch(attract, dt, t);
  debug?.sample(dt * 1000, t1 - t0, performance.now() - t1);
}

for (const gesture of ['pointerdown', 'keydown']) addEventListener(gesture, unlockAudio);
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') toast(toggleMute() ? 'Sound off' : 'Sound on');
});
unlockAudio(); // a kiosk needs no gesture
offerTools(partyTools(match, showing, () => app.url));
startLoop(frame);
