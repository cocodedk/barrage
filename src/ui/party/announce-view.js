// The announcer's line on the big screen, in the sky under the clock: a big word, and beneath it who did what to
// whom. Each line is painted once, so a frame only has to copy it.
import { W, INK, makeCanvas, rgba, shade } from '../sprites.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const TOP = 178; // px, just under the wind gauge
const WORD = 132; // px, font size of the big word
const STORY = 66; // and of the story
const PAD = 40; // px around the letters, for their outline and their light
const WIDEST = W - 160;
const POP = 0.16; // s in which a line slams down to its size
const FADE = 0.25; // s
const painted = new WeakMap(); // line -> its canvas

const font = (size) => `900 ${size}px ${FONT}`;

function letters(g, text, x, y, size, color, light) {
  g.font = font(size);
  g.lineWidth = size * 0.16;
  g.strokeStyle = INK;
  g.shadowColor = light;
  g.shadowBlur = size * 0.3;
  g.strokeText(text, x, y);
  g.shadowBlur = 0;
  g.fillStyle = color;
  g.fillText(text, x, y);
}

function paint({ word, color, story }) {
  const g = makeCanvas(1, 1).getContext('2d');
  const width = (text, size) => {
    g.font = font(size);
    return g.measureText(text).width;
  };
  const told = story.map((p) => width(p.text, STORY));
  const total = told.reduce((sum, w) => sum + w, 0);
  const wordH = word ? WORD : 0;
  const c = g.canvas;
  c.width = Math.max(total, word ? width(word, WORD) : 0) + 2 * PAD;
  c.height = wordH + STORY + 2 * PAD;
  g.lineJoin = 'round';
  g.textBaseline = 'middle';
  if (word) {
    g.textAlign = 'center';
    letters(g, word, c.width / 2, PAD + WORD / 2, WORD, shade(color, 0.82), rgba(color, 1));
  }
  g.textAlign = 'left';
  let x = (c.width - total) / 2;
  story.forEach((p, i) => {
    letters(g, p.text, x, PAD + wordH + STORY / 2, STORY, p.color ? shade(p.color, 0.3) : '#ffffff', 'transparent');
    x += told[i];
  });
  return c;
}

// news: the announcer's state (src/fx/announcer.js).
export function drawLine(ctx, { line, age, left }) {
  if (!line) return;
  if (!painted.has(line)) painted.set(line, paint(line));
  const c = painted.get(line);
  const slam = 1 + 0.7 * Math.max(0, 1 - age / POP) ** 2;
  const k = Math.min(1, WIDEST / c.width) * slam;
  ctx.globalAlpha = Math.min(1, age / POP, Math.max(0, left / FADE));
  ctx.drawImage(c, (W - c.width * k) / 2, TOP + (c.height * (1 - k)) / 2, c.width * k, c.height * k);
  ctx.globalAlpha = 1;
}
