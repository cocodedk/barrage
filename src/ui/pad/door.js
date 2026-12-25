// The join screen: a name and two teams. Tapping a team joins. It also says why the phone is not in the game.
import { NAME_MAX, TEAM_NAMES } from './constants.js';
import { h, replayClass } from '../screens/dom.js';
import { makeCanvas } from '../sprites.js';
import { drawSoldier } from '../soldier.js';
import { drawChute } from '../party-view.js';
import { soldierColor } from '../party-look.js';

const FIRST_TIME = 'Type your name, then tap your team.';
const WELCOME_BACK = 'Tap your team to join.';
const JOINING = 'Joining…';
const ELSEWHERE = 'You are playing in another tab.';
const PICTURE = { w: 84, h: 108, feet: 104, scale: 4 }; // world px, and how much sharper than them it is drawn
const AIM = 0.35; // rad above level

// A soldier of `team` under his parachute.
function picture(team) {
  const { w, h: high, feet, scale } = PICTURE;
  const canvas = makeCanvas(w * scale, high * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const u = { id: 0, x: w / 2, y: feet, color: soldierColor(team, 0), facing: team ? -1 : 1, aim: AIM }; // face to face
  drawChute(ctx, u, 0);
  drawSoldier(ctx, u, u.color, { sx: 1, sy: 1, flinch: 0 }, 'bazooka');
  return canvas;
}

function button(cls, onTap, ...kids) {
  const b = h('button', cls, ...kids);
  b.type = 'button';
  b.addEventListener('click', onTap);
  return b;
}

export function createDoor(name, { onJoin, onPlayHere }) {
  const input = h('input', 'door-name');
  Object.assign(input, {
    value: name, maxLength: NAME_MAX, placeholder: 'Your name', ariaLabel: 'Your name', autocomplete: 'off',
    autocapitalize: 'words', spellcheck: false, enterKeyHint: 'done', dir: 'auto',
  });
  const line = h('p', 'pad-line');
  line.setAttribute('role', 'status');
  const form = h('form', 'door-form', input);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    input.blur(); // puts the keyboard away
  });
  const teams = TEAM_NAMES.map((label, team) => {
    const b = button('door-team', () => pick(team), picture(team), h('strong', '', label));
    b.style.setProperty('--me', soldierColor(team, 0));
    return b;
  });
  const el = h('section', 'door', h('div', 'door-teams', ...teams), h('strong', 'door-title', 'Barrage'), form, line,
    button('pad-big door-here', onPlayHere, 'Play here'));

  let joining = null; // the join that waits for its answer: a second tap changes nothing
  const light = (team) => teams.forEach((b, i) => b.classList.toggle('on', i === team));
  function say(text, notice) {
    line.textContent = text;
    el.classList.toggle('notice', notice);
  }

  function pick(team) {
    if (joining) return joining;
    const typed = input.value.trim();
    if (!typed) {
      say(FIRST_TIME, true);
      replayClass(form, 'nudge');
      input.focus();
      return undefined;
    }
    input.blur();
    light(team);
    say(JOINING, false);
    joining = onJoin(typed, team);
    return joining;
  }

  const door = {
    el,
    // view: 'connecting', 'join' or 'elsewhere'; notice: what to say instead of the usual line.
    show(view, notice) {
      el.hidden = false;
      el.dataset.view = view;
      const usual = { join: input.value ? WELCOME_BACK : FIRST_TIME, elsewhere: ELSEWHERE }[view] ?? '';
      say(notice || usual, !!notice);
      light(null);
      joining = null;
    },
    hide() {
      el.hidden = true;
    },
    join(typed, team) {
      input.value = typed;
      return pick(team);
    },
  };
  door.show('connecting', '');
  return door;
}
