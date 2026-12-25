// The synth patches. Each takes { ctx, out, noise, t } and options, and schedules its nodes.

function env(a, t, peak, attack, decay) {
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(a.out);
  return g;
}

function tone(a, type, f0, f1, t, dur, peak, attack = 0.005) {
  const o = a.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  o.connect(env(a, t, peak, attack, dur));
  o.start(t);
  o.stop(t + attack + dur + 0.05);
}

function hiss(a, t, dur, peak, type, f0, f1, q = 1, attack = 0.005) {
  const s = a.ctx.createBufferSource();
  s.buffer = a.noise;
  s.loop = true;
  const f = a.ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  s.connect(f).connect(env(a, t, peak, attack, dur));
  s.start(t, (t * 7.3) % 0.9);
  s.stop(t + attack + dur + 0.05);
}

export const SFX = {
  fire(a) { // rocket whoosh over a soft thump
    hiss(a, a.t, 0.45, 0.5, 'bandpass', 600, 2400, 1.2, 0.02);
    tone(a, 'sine', 160, 50, a.t, 0.18, 0.7);
  },
  shot(a) {
    hiss(a, a.t, 0.18, 0.9, 'lowpass', 5000, 400, 0.7);
    tone(a, 'square', 140, 40, a.t, 0.08, 0.35);
  },
  drop(a) {
    tone(a, 'triangle', 520, 180, a.t, 0.25, 0.3);
  },
  explosion(a, { r = 40 }) { // noise burst + low thump, both bigger with the radius
    const k = Math.min(1.8, r / 40);
    hiss(a, a.t, 0.4 + 0.5 * k, Math.min(1, 0.45 + 0.3 * k), 'lowpass', 3000 + 2000 * k, 120, 0.8);
    tone(a, 'sine', 110 - 25 * Math.min(1, k), 28, a.t, 0.35 + 0.45 * k, Math.min(1, 0.6 + 0.3 * k));
  },
  bounce(a) {
    tone(a, 'triangle', 900, 600, a.t, 0.04, 0.18);
  },
  splash(a) {
    hiss(a, a.t, 0.55, 0.45, 'bandpass', 1800, 300, 0.9, 0.01);
    tone(a, 'sine', 320, 900, a.t + 0.02, 0.12, 0.12);
  },
  jump(a) {
    tone(a, 'square', 260, 620, a.t, 0.12, 0.12);
  },
  land(a, { impact = 8 }) {
    tone(a, 'sine', 140, 60, a.t, 0.1, Math.min(0.5, 0.1 + impact / 60));
  },
  turn(a) { // two-note chime
    tone(a, 'sine', 880, 880, a.t, 0.35, 0.22);
    tone(a, 'sine', 1320, 1320, a.t + 0.11, 0.45, 0.2);
  },
  death(a) {
    tone(a, 'sawtooth', 420, 70, a.t, 0.6, 0.22);
  },
  win(a) { // short major fanfare
    [523, 659, 784, 1047].forEach((f, i) => tone(a, 'triangle', f, f, a.t + i * 0.13, 0.32, 0.3));
    tone(a, 'sine', 1047, 1047, a.t + 0.52, 0.9, 0.25);
    tone(a, 'triangle', 1319, 1319, a.t + 0.52, 0.9, 0.18);
  },
  lose(a) {
    [392, 330, 262].forEach((f, i) => tone(a, 'triangle', f, f * 0.98, a.t + i * 0.2, 0.4, 0.26));
  },
  menu(a) {
    tone(a, 'sine', 660, 990, a.t, 0.06, 0.15);
  },
  select(a) {
    tone(a, 'triangle', 520, 1040, a.t, 0.14, 0.25);
  },
  denied(a) {
    tone(a, 'square', 180, 120, a.t, 0.16, 0.12);
  },

  // The party's own. A callout's sting is named after its kind.
  drum(a, { power }) { // power 0..1; even the hardest hit stays under a small explosion
    tone(a, 'sine', 120, 45, a.t, 0.2, 0.55 * power);
    tone(a, 'triangle', 210, 80, a.t, 0.09, 0.26 * power); // the skin, for a TV without a subwoofer
  },
  whistle(a) { // something is falling
    tone(a, 'sine', 2300, 620, a.t, 1.2, 0.2, 0.05);
    tone(a, 'sine', 2330, 640, a.t, 1.2, 0.1, 0.05);
  },
  tide(a) { // siren: three slow whoops
    for (const s of [0, 0.7, 1.4]) {
      tone(a, 'sawtooth', 330, 760, a.t + s, 0.6, 0.3, 0.3);
      tone(a, 'square', 333, 768, a.t + s, 0.6, 0.1, 0.3);
    }
  },
  count(a) {
    tone(a, 'square', 440, 440, a.t, 0.16, 0.2);
    tone(a, 'sine', 880, 880, a.t, 0.2, 0.25);
  },
  go(a) {
    for (const f of [880, 1109, 1319]) tone(a, 'square', f, f, a.t, 0.6, 0.12);
    hiss(a, a.t, 0.5, 0.25, 'bandpass', 900, 5000, 0.8, 0.02);
  },
  'first-blood'(a) { // a brass hit
    for (const f of [110, 165, 220, 277]) tone(a, 'sawtooth', f, f * 0.97, a.t, 0.9, 0.14, 0.02);
    hiss(a, a.t, 0.3, 0.3, 'lowpass', 4000, 300);
  },
  double(a) { // two stabs, the second one higher
    [330, 494].forEach((f, i) => {
      for (const k of [1, 1.5]) tone(a, 'sawtooth', f * k, f * k, a.t + i * 0.15, 0.3 + i * 0.25, 0.16);
    });
  },
  revenge(a) { // dun, dun, DUN
    [196, 185, 147].forEach((f, i) => {
      for (const k of [1, 2]) tone(a, 'sawtooth', f * k, f * k, a.t + i * 0.2, i === 2 ? 0.9 : 0.18, 0.18);
    });
  },
  'own-goal'(a) { // a sad trombone
    [311, 294, 277, 262].forEach((f, i) => tone(a, 'sawtooth', f, i === 3 ? 185 : f * 0.99, a.t + i * 0.24, i === 3 ? 0.9 : 0.24, 0.2, 0.03));
  },
  swim(a) { // bubbles
    [280, 420, 340, 520, 640].forEach((f, i) => tone(a, 'sine', f, f * 2.2, a.t + i * 0.11, 0.12, 0.28));
  },
  'last-stand'(a) { // a bell, twice
    for (const s of [0, 0.7]) {
      for (const [f, peak] of [[196, 0.3], [392, 0.16], [523, 0.14], [784, 0.08]]) tone(a, 'sine', f, f, a.t + s, 1.4, peak);
    }
  },
};
