// What the announcer says. One death is one line: the most special thing about it is the big word, and who did what
// to whom stands beneath. {a} is who did it, {b} who died.
import { pick } from '../../core/rng.js';

const BLASTS = [
  '{a} BLEW UP {b}', '{a} FLATTENED {b}', '{a} TOASTED {b}', '{a} DELETED {b}',
  '{a} TURNED {b} INTO CONFETTI', '{a} PARKED A BOMB ON {b}',
];
const BATHS = ['{a} GAVE {b} A BATH', '{a} TAUGHT {b} TO SWIM', '{a} SANK {b}'];
// From the smallest news to the biggest. Without a word of its own, the story is the whole line.
const CALLS = [
  { kind: 'lost', stories: ['{b} HAD AN ACCIDENT', '{b} TOOK A WRONG TURN', '{b} DID NOT MAKE IT'] },
  { kind: 'kill', stories: BLASTS },
  { kind: 'swim', word: 'SWIMMING LESSON', stories: BATHS },
  { kind: 'own-goal', word: 'OWN GOAL', stories: ['{b} BLEW UP {b}', '{b} STOOD TOO CLOSE', '{b} BEAT {b}'] },
  { kind: 'revenge', word: 'REVENGE', stories: ['{a} GOT {b} BACK', '{a} DID NOT FORGET {b}', '{a} PAID {b} BACK'] },
  { kind: 'double', word: 'DOUBLE KILL', stories: ['{a} GOT {b} TOO', '{a} IS ON A ROLL. SORRY, {b}'] },
  { kind: 'first-blood', word: 'FIRST BLOOD', stories: BLASTS },
  { kind: 'last-stand', word: 'LAST STAND', stories: ['{a} AGAINST THE WORLD', 'IT IS ALL ON YOU, {a}'] },
  { kind: 'tide', word: 'THE TIDE IS RISING', stories: ['CLIMB!', 'HEAD FOR THE HILLS!'] },
];

// The story in pieces { text, color }: a name has its player's colour, the words between have none.
function tell(story, people) {
  const pieces = story.split(/\{(\w)\}/).map((text, i) => {
    const u = i % 2 ? people[text] : null; // every second piece is a name
    return u ? { text: u.name.toUpperCase(), color: u.color } : { text };
  });
  return pieces.filter((piece) => piece.text);
}

// kinds: everything this one moment was. color lights the big word.
function lineFor(kinds, people, color, rng) {
  const rank = Math.max(...kinds.map((kind) => CALLS.findIndex((c) => c.kind === kind)));
  const { kind, word, stories } = CALLS[rank];
  const story = pick(rng, kinds.includes('swim') ? BATHS : stories); // also when it was a revenge or first blood
  return { rank, kind, word, color, story: tell(story, people) };
}

// The lines of one tick's events: { rank, kind, word, color, story }.
export function linesFor(world, events, rng) {
  const units = world.teams.flatMap((t) => t.units);
  const unit = (id) => units.find((u) => u.id === id);
  const calls = events.filter((e) => e.type === 'callout');
  const lines = [];
  for (const e of events) {
    if (e.type === 'death') {
      const kinds = calls.filter((c) => c.victim === e.unit).map((c) => c.kind);
      const b = unit(e.unit);
      const a = unit(e.by) ?? b;
      lines.push(lineFor(kinds.length ? kinds : ['lost'], { a, b }, a.color, rng));
    } else if (e.kind === 'last-stand') {
      const a = unit(e.unit);
      lines.push(lineFor([e.kind], { a }, a.color, rng));
    } else if (e.type === 'tide') lines.push(lineFor([e.type], {}, world.level.liquid.color, rng));
  }
  return lines;
}
