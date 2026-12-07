// Streak Strikers — boot, input, menus, the game loop and career saving.
// Screenshot staging (?shot=...) lives in shots.js and runs before the loop.
import { CLUBS, GAME_SUBTITLE, GAME_TITLE, MEDALS, PITCHES } from './data.js';
import { SoundBank } from './audio.js';
import { createMatch, createPenalties, createTraining, endMatch, stepMatch, stepPenalties, stepTraining } from './world.js';
import { stageShot } from './shots.js';
import * as R from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const CAREER_KEY = 'streak-strikers-career-v1';
function loadCareer() {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (raw) {
      const c = JSON.parse(raw);
      if (c && Array.isArray(c.medals)) return { matches: c.matches || 0, wins: c.wins || 0, goals: c.goals || 0, winStreak: c.winStreak || 0, medals: c.medals };
    }
  } catch { /* private mode: play without saving */ }
  return { matches: 0, wins: 0, goals: 0, winStreak: 0, medals: [] };
}
function saveCareer(c) {
  try { localStorage.setItem(CAREER_KEY, JSON.stringify(c)); } catch { /* ignore */ }
}

const career = loadCareer();
const sounds = new SoundBank();

const input = {
  up: false, down: false, left: false, right: false, sprint: false,
  passPressed: false, shootHeld: false, shootReleased: false,
  mouseX: undefined, mouseY: undefined,
};

const ui = {
  screen: 'title', // title | club | pitch | cup | medals | play
  hoverId: null,
  buttons: [],
  mode: null, // quick | cup | penalties | training
  clubIdx: 0,
  pitchIdx: 0,
  cup: null, // { opponents: [3 clubs], roundIndex }
  S: null, // current match state
  paused: false,
  hints: true,
  message: null,
};

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = R.W * dpr;
  canvas.height = R.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

function newCup() {
  const pool = [...CLUBS].sort(() => 0.5 - Math.random());
  return { opponents: [pool[15], pool[7], pool[0]], roundIndex: 0 };
}

function startMatch() {
  const away = CLUBS[ui.clubIdx];
  const pitch = PITCHES[ui.pitchIdx];
  const cupRound = ui.mode === 'cup' ? ['QF', 'SF', 'F'][ui.cup.roundIndex] : null;
  ui.S = createMatch({
    mode: ui.mode, awayName: away.name, pitchId: pitch.id,
    cupRound, career, seed: (Date.now() % 100000) + 7,
  });
  ui.screen = 'play';
  ui.paused = false;
  sounds.crowdBed(true);
  sounds.whistle(1);
  statusEl.textContent = `${GAME_TITLE}: ${away.name} at ${pitch.name}.`;
}

function startPenalties() {
  const away = CLUBS[ui.clubIdx];
  const pitch = PITCHES[ui.pitchIdx];
  ui.S = createPenalties({ awayName: away.name, pitchId: pitch.id, career, seed: (Date.now() % 100000) + 11 });
  ui.screen = 'play';
  sounds.crowdBed(true);
  statusEl.textContent = `Penalty shootout against ${away.name}.`;
}

function startTraining() {
  const pitch = PITCHES[ui.pitchIdx];
  ui.S = createTraining({ awayName: CLUBS[0].name, pitchId: pitch.id, career, seed: (Date.now() % 100000) + 13 });
  ui.screen = 'play';
  sounds.crowdBed(true);
  statusEl.textContent = 'Training ground: hit the glowing targets.';
}

function goTo(screen) {
  ui.screen = screen;
  ui.buttons = [];
}

function handleButton(id) {
  sounds.ensure();
  sounds.click();
  if (id === 'back') { goTo('title'); return; }
  if (id === 'medals') { goTo('medals'); return; }
  if (id.startsWith('mode-')) {
    const mode = id.slice(5);
    ui.mode = mode;
    if (mode === 'cup' && !ui.cup) ui.cup = newCup();
    goTo(mode === 'cup' ? 'cup' : 'club');
    ui.next = mode;
    return;
  }
  if (id.startsWith('club-')) {
    ui.clubIdx = Number(id.slice(5));
    if (ui.mode === 'penalties') { goTo('pitch'); ui.next = 'penalties'; }
    else if (ui.mode === 'training') { goTo('pitch'); ui.next = 'training'; }
    else goTo('pitch');
    return;
  }
  if (id.startsWith('pitch-')) {
    ui.pitchIdx = Number(id.slice(6));
    if (ui.mode === 'penalties') startPenalties();
    else if (ui.mode === 'training') startTraining();
    else startMatch();
    return;
  }
  if (id === 'cup-play') {
    ui.clubIdx = CLUBS.indexOf(ui.cup.opponents[ui.cup.roundIndex]);
    ui.mode = 'cup';
    goTo('pitch');
    return;
  }
  if (id === 'cup-again') { ui.cup = newCup(); goTo('cup'); return; }
  if (id === 'play-again') { startMatch(); return; }
  if (id === 'to-title') { goTo('title'); sounds.crowdBed(false); return; }
  if (id === 'continue-2nd') {
    if (ui.S) { ui.S.phase = 'kickoff'; ui.S.phaseT = 0; }
    return;
  }
  if (id === 'cup-next') {
    ui.cup.roundIndex += 1;
    goTo('cup');
    return;
  }
}

// ---- input ---------------------------------------------------------------
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};
window.addEventListener('keydown', (e) => {
  sounds.ensure();
  if (e.code === 'KeyM') { const m = sounds.toggleMute(); ui.message = m ? 'SOUND OFF' : 'SOUND ON'; setTimeout(() => { ui.message = null; }, 1200); return; }
  if (e.code === 'KeyP' && ui.screen === 'play') { ui.paused = !ui.paused; return; }
  if (e.code === 'Escape' && ui.screen === 'play') { goTo('title'); sounds.crowdBed(false); return; }
  const k = KEYMAP[e.code];
  if (k) { input[k] = true; e.preventDefault(); }
  if (e.code === 'Space' || e.code === 'KeyJ') { input.passPressed = true; e.preventDefault(); }
  if (e.code === 'KeyX' || e.code === 'KeyK') { if (!input.shootHeld) input.shootHeld = true; e.preventDefault(); }
  if (ui.screen === 'title') {
    const n = ['1', '2', '3', '4'].indexOf(e.key);
    if (n >= 0) handleButton(`mode-${['quick', 'cup', 'penalties', 'training'][n]}`);
  }
  if (ui.screen === 'play' && ui.S && ui.S.phase === 'halftime' && (e.code === 'Enter' || e.code === 'Space')) handleButton('continue-2nd');
});
window.addEventListener('keyup', (e) => {
  const k = KEYMAP[e.code];
  if (k) input[k] = false;
  if (e.code === 'KeyX' || e.code === 'KeyK') {
    if (input.shootHeld) { input.shootReleased = true; input.shootHeld = false; }
  }
});

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (R.W / r.width), y: (e.clientY - r.top) * (R.H / r.height) };
}
canvas.addEventListener('mousemove', (e) => {
  const p = canvasPos(e);
  input.mouseX = p.x; input.mouseY = p.y;
  ui.hoverId = null;
  for (const b of ui.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { ui.hoverId = b.id; break; }
  }
});
canvas.addEventListener('mousedown', (e) => {
  sounds.ensure();
  const p = canvasPos(e);
  input.mouseX = p.x; input.mouseY = p.y;
  for (const b of ui.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { handleButton(b.id); return; }
  }
  // Clicking on the pitch during play = pass toward the click / shoot is on K.
  if (ui.screen === 'play' && ui.S && ui.S.phase === 'play') input.passPressed = true;
});
canvas.addEventListener('mouseup', () => {
  if (input.shootHeld) { input.shootReleased = true; input.shootHeld = false; }
});

// ---- sound + event plumbing ----------------------------------------------
function handleEvents(S) {
  for (const ev of S.events) {
    if (ev.type === 'kick' || ev.type === 'shoot') sounds.kick(ev.power || 0.7);
    else if (ev.type === 'pass' || ev.type === 'pass-complete') sounds.pass();
    else if (ev.type === 'bounce') sounds.bounce();
    else if (ev.type === 'whistle') sounds.whistle(ev.blasts || 1);
    else if (ev.type === 'goal') { if (ev.team === 0) sounds.crowdCheer(1.4); else sounds.crowdCheer(0.7); }
    else if (ev.type === 'save') sounds.save();
    else if (ev.type === 'medal') sounds.medal();
  }
}

// ---- overlays -------------------------------------------------------------
function drawPlayOverlays(ctx, S) {
  ui.buttons = [];
  if (S.phase === 'halftime') {
    R.drawOverlayCenter(ctx, [
      { text: 'HALF TIME', size: 34, color: '#ffffff' },
      { text: `Strikers ${S.homePts} — ${S.awayPts}  ${S.away.short}`, size: 22, color: '#ffd94d' },
      { text: `Streak best: ×${Math.max(1, Math.min(S.streakBest, 5))}   ·   Passes ${S.stats.passesDone}   ·   Shots ${S.stats.shots}`, size: 15, color: '#bcd2e8' },
      { text: 'Second half kicks off with the visitors.', size: 14, color: '#9fb4c8' },
    ]);
    ui.buttons.push(R.drawButton(ctx, R.W / 2 - 160, 420, 320, 52, 'START 2ND HALF  ▶', { id: 'continue-2nd', hover: ui.hoverId === 'continue-2nd' }));
    return;
  }
  if (S.phase === 'fulltime') {
    const win = S.result === 'win';
    const title = S.kind === 'penalties'
      ? (win ? 'SHOOTOUT WON!' : 'SHOOTOUT LOST')
      : S.kind === 'training'
        ? `TRAINING DONE — ${S.training.score} PTS`
        : win ? 'FULL TIME — YOU WIN!' : S.result === 'draw' ? 'FULL TIME — DRAW' : 'FULL TIME — YOU LOSE';
    const lines = [
      { text: title, size: 30, color: win ? '#22e07a' : '#ffffff' },
      { text: `Strikers ${S.homePts} — ${S.awayPts}  ${S.away.short}    (goals ${S.homeGoals}–${S.awayGoals})`, size: 20, color: '#ffd94d' },
      { text: `Passes ${S.stats.passesDone}  ·  Shots ${S.stats.shots} (${S.stats.shotsOn} on target)  ·  Saves ${S.stats.saves}  ·  Best streak ×${Math.max(1, Math.min(S.streakBest, 5))}`, size: 14, color: '#bcd2e8' },
      { text: S.earned.length > 0 ? `Medals earned: ${S.earned.length} — ${S.earned.join(', ')}` : 'No new medals this match.', size: 13, color: '#ffd94d' },
    ];
    R.drawOverlayCenter(ctx, lines);
    let y = 420;
    if (ui.mode === 'cup' && win && ui.cup && ui.cup.roundIndex < 2) {
      ui.buttons.push(R.drawButton(ctx, R.W / 2 - 160, y, 320, 52, 'NEXT ROUND  ▶', { id: 'cup-next', hover: ui.hoverId === 'cup-next' }));
      y += 64;
    } else if (ui.mode === 'cup' && win && ui.cup && ui.cup.roundIndex === 2) {
      ui.buttons.push(R.drawButton(ctx, R.W / 2 - 160, y, 320, 52, 'LIFT THE CUP  🏆', { id: 'cup-again', hover: ui.hoverId === 'cup-again' }));
      y += 64;
    }
    ui.buttons.push(R.drawButton(ctx, R.W / 2 - 160, y, 320, 44, 'PLAY AGAIN', { id: 'play-again', hover: ui.hoverId === 'play-again', color: '#1d7a44' }));
    ui.buttons.push(R.drawButton(ctx, R.W / 2 - 160, y + 56, 320, 44, 'BACK TO MENU', { id: 'to-title', hover: ui.hoverId === 'to-title', color: '#26303c' }));
    return;
  }
  if (ui.paused) {
    R.drawOverlayCenter(ctx, [
      { text: 'PAUSED', size: 34, color: '#ffffff' },
      { text: 'P — resume    ·    Esc — quit to menu', size: 16, color: '#bcd2e8' },
    ]);
  }
  if (ui.message) {
    ctx.fillStyle = 'rgba(8,14,24,0.85)';
    R.drawPanel(ctx, R.W / 2 - 90, 70, 180, 34);
    R.drawPanel(ctx, R.W / 2 - 90, 70, 180, 34);
    ctx.font = '800 14px Arial, sans-serif';
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ui.message, R.W / 2, 88);
  }
}

// ---- main loop ------------------------------------------------------------
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const S = ui.S;
  if (ui.screen === 'play' && S && !ui.paused) {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      if (S.kind === 'penalties') stepPenalties(S, input, STEP);
      else if (S.kind === 'training') stepTraining(S, input, STEP);
      else stepMatch(S, input, STEP);
      handleEvents(S);
      acc -= STEP;
      guard += 1;
    }
    if (S.phase === 'fulltime' && !S.saved) { saveCareer(career); S.saved = true; }
    input.passPressed = false;
    input.shootReleased = false;
    if (S.shotPower !== undefined && !input.shootHeld) S.shotPower = 0;
  } else {
    input.passPressed = false;
    input.shootReleased = false;
  }

  // Draw.
  ctx.clearRect(0, 0, R.W, R.H);
  if (ui.screen === 'title') {
    const preview = ui.S || createMatch({ mode: 'quick', awayName: CLUBS[0].name, pitchId: 'wembley', career, seed: 1 });
    ui.buttons = R.drawTitleScreen(ctx, preview, ui.hoverId);
  } else if (ui.screen === 'club') {
    const preview = ui.S || createMatch({ mode: 'quick', awayName: CLUBS[0].name, pitchId: 'wembley', career, seed: 1 });
    ui.buttons = R.drawClubSelect(ctx, preview, ui.hoverId, ui.mode === 'penalties' ? 'PENALTY SHOOTOUT — PICK YOUR OPPONENT' : ui.mode === 'training' ? 'TRAINING — PICK A CLUB TO FACE' : 'QUICK MATCH — PICK YOUR OPPONENT');
  } else if (ui.screen === 'pitch') {
    const preview = ui.S || createMatch({ mode: 'quick', awayName: CLUBS[ui.clubIdx].name, pitchId: 'wembley', career, seed: 1 });
    ui.buttons = R.drawPitchSelect(ctx, preview, ui.hoverId, 'PICK YOUR PITCH');
  } else if (ui.screen === 'cup') {
    const preview = ui.S || createMatch({ mode: 'quick', awayName: CLUBS[0].name, pitchId: 'wembley', career, seed: 1 });
    ui.buttons = R.drawCupBracket(ctx, preview, ui.hoverId, ui.cup);
  } else if (ui.screen === 'medals') {
    const preview = ui.S || createMatch({ mode: 'quick', awayName: CLUBS[0].name, pitchId: 'wembley', career, seed: 1 });
    ui.buttons = R.drawMedalsScreen(ctx, { ...preview, career }, ui.hoverId);
  } else if (ui.screen === 'play' && S) {
    R.drawMatch(ctx, S, { hints: ui.hints });
    drawPlayOverlays(ctx, S);
  }
  requestAnimationFrame(frame);
}

// Screenshot staging: ?shot=start|dribble|shot|goal&seed=1 renders one
// frozen frame from the real simulation. The staged state is re-painted
// on every animation frame so a window resize (which clears the canvas)
// can never leave the screenshot blank.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || '1');
  const staged = stageShot(shot, seed, career);
  if (staged) {
    ui.S = staged.S;
    ui.screen = 'play';
    statusEl.textContent = `${GAME_TITLE} — screenshot: ${shot}.`;
    document.title = `${GAME_TITLE} — ${shot}`;
    const paint = () => {
      ctx.clearRect(0, 0, R.W, R.H);
      R.drawMatch(ctx, staged.S, { hints: true });
      requestAnimationFrame(paint);
    };
    requestAnimationFrame(paint);
  } else {
    document.title = `${GAME_TITLE} — ${GAME_SUBTITLE}`;
  }
} else {
  document.title = `${GAME_TITLE} — ${GAME_SUBTITLE}`;
  requestAnimationFrame(frame);
}
