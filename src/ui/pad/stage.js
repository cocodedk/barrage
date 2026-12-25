// The phone's one canvas: it lies under the controls and paints the right thumb's area, eased from frame to frame.
import { shade } from '../sprites.js';
import { modeOf } from './touches.js';
import { paintSling, paintLocked, paintPlant } from './paint-sling.js';
import { paintStrip } from './paint-strike.js';
import { BURSTS } from './bursts.js';

const MAX_DPR = 2; // sharper than this costs frames and nobody sees it
const MAX_DT = 0.05; // s, after the tab slept
const LIT_RATE = 14; // per second: how fast the area dims and lights
const FOLLOW_RATE = 26; // per second: how fast the slingshot comes to the thumb
const SNAP = 0.5; // s the band swings after a shot
const PAINT = { pull: paintSling, place: paintStrip, tap: paintPlant };

const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

// area: the element the thumb pulls in; touches: what the thumbs are doing. show(on) starts and stops it.
export function createStage(canvas, area, touches) {
  const ctx = canvas.getContext('2d');
  const v = { me: '#ffffff', hot: '#ffffff', t: 0, lit: 0, c: null, a: Math.PI / 2, mark: 0.5, snap: 0 };
  let bursts = [];
  let snapT = SNAP;
  let last = 0;
  let raf = 0;

  function resize() {
    v.dpr = Math.min(MAX_DPR, devicePixelRatio || 1);
    canvas.width = canvas.clientWidth * v.dpr;
    canvas.height = canvas.clientHeight * v.dpr;
    v.w = area.clientWidth;
    v.home = { x: v.w / 2, y: area.clientHeight / 2 };
    v.c = { ...v.home };
  }

  function step(dt) {
    const { thumb, aim, ready, weapon } = touches;
    v.t += dt;
    v.lit = ease(v.lit, ready ? 1 : 0, LIT_RATE, dt);
    Object.assign(v, { weapon, aim, thumb: ready ? thumb : null });
    if (aim?.a !== undefined) v.a = aim.a;
    if (aim?.x !== undefined) v.mark = aim.x;
    snapT = v.thumb ? SNAP : Math.min(SNAP, snapT + dt);
    v.snap = snapT < SNAP ? Math.exp(-8 * snapT) * Math.cos(34 * snapT) : 0;
    if (!v.thumb && !v.snap) v.a = ease(v.a, Math.PI / 2, LIT_RATE, dt);
    const goal = v.thumb?.from ?? (v.snap ? v.c : v.home);
    v.c = { x: ease(v.c.x, goal.x, FOLLOW_RATE, dt), y: ease(v.c.y, goal.y, FOLLOW_RATE, dt) };
    for (const b of bursts) b.t += dt;
    bursts = bursts.filter((b) => b.t < BURSTS[b.kind][0]);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    step(Math.min(MAX_DT, (now - last) / 1000));
    last = now;
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.translate(area.offsetLeft, area.offsetTop);
    if (v.lit < 0.99) paintLocked(ctx, v);
    if (v.lit > 0.01) PAINT[modeOf(v.weapon)](ctx, v);
    for (const b of bursts) BURSTS[b.kind][1](ctx, v, b, b.t / BURSTS[b.kind][0]);
  }

  new ResizeObserver(resize).observe(canvas);
  resize();

  return {
    color(hex) {
      v.me = hex;
      v.hot = shade(hex, 0.65);
    },
    show(on) {
      cancelAnimationFrame(raf);
      last = performance.now();
      if (on) raf = requestAnimationFrame(frame);
      else bursts = [];
    },
    fire() {
      const kind = modeOf(touches.weapon);
      bursts.push({ kind, t: 0, from: touches.thumb.from, ...touches.aim });
      if (kind === 'pull') snapT = 0;
    },
    open() {
      bursts.push({ kind: 'open', t: 0 });
    },
  };
}
