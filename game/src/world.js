// Streak Strikers — the match simulation: physics, AI, match flow,
// the streak/multiplier hook, and the 40-medal checks.
// Runs on a fixed 1/60 s step so screenshots are deterministic per seed.
import { CLUBS, MEDALS, PITCHES, PLAYER_TEAM } from './data.js';

export const PITCH = { x: 90, y: 70, w: 1100, h: 580 };
export const GOAL_HALF = 62; // goal mouth half-height
export const GOAL_DEPTH = 26;
export const CROSSBAR_Z = 46;
export const MATCH_SECONDS = 180; // real seconds = 90 game minutes
export const HALF_SECONDS = 90;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const lerp = (a, b, t) => a + (b - a) * t;

// Formation home spots, attacking right (team 0) / left (team 1).
// x is measured from the team's own goal line.
function formation(role, team) {
  const spots = {
    GK: [36, 360],
    DF: [250, 190], DF2: [250, 530],
    MF: [520, 210], MF2: [520, 510],
    ST: [780, 360],
  };
  const [fx, fy] = spots[role];
  const x = team === 0 ? PITCH.x + fx : PITCH.x + PITCH.w - fx;
  return { x, y: PITCH.y + ((fy - 70) / 580) * PITCH.h };
}

const ROLES = ['GK', 'DF', 'DF2', 'MF', 'MF2', 'ST'];
const NAMES = ['R. Vane', 'T. Okafor', 'M. Duarte', 'K. Sato', 'L. Berg', 'J. Costa'];

export function makePlayer(team, idx, club, rng) {
  const role = ROLES[idx];
  const home = formation(role, team);
  return {
    team, num: idx === 0 ? 1 : idx + 1, role,
    name: NAMES[idx],
    x: home.x, y: home.y, hx: home.x, hy: home.y,
    vx: 0, vy: 0, face: team === 0 ? 0 : Math.PI,
    stamina: 100, speed: 205 + (club.rating - 60) * 0.9 + rng() * 12,
    tackleT: 0, diveT: 0, diveX: 0, diveY: 0,
    controlled: false, flash: 0,
  };
}

export function createMatch(cfg) {
  const rng = mulberry32(cfg.seed ?? 1);
  const pitch = PITCHES.find((p) => p.id === cfg.pitchId) || PITCHES[0];
  const away = CLUBS.find((c) => c.name === cfg.awayName) || CLUBS[0];
  const S = {
    kind: 'match',
    mode: cfg.mode || 'quick',
    cupRound: cfg.cupRound || null,
    rng, pitch, away,
    home: PLAYER_TEAM,
    players: [],
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0 },
    clock: 0, half: 1,
    phase: 'kickoff', phaseT: 0,
    homePts: 0, awayPts: 0, homeGoals: 0, awayGoals: 0,
    streak: 0, streakBest: 0,
    events: [],
    particles: [],
    popups: [],
    shake: 0,
    banner: null, bannerT: 0,
    stats: { passes: 0, passesDone: 0, shots: 0, shotsOn: 0, saves: 0, goals: 0, assists: 0, sprintM: 0, conceded: 0, scored: 0, lastPassAt: -99, lastPasser: null, trailed: false, concededCup: 0 },
    career: cfg.career || { matches: 0, wins: 0, goals: 0, winStreak: 0, medals: [] },
    earned: [], // medals earned this match (ids)
    kickoffTeam: 0,
    outT: 0,
    training: null,
    pen: null,
    over: false, result: null,
    controlledIdx: 10, // home striker (players alternate home/away)
    switchCooldown: 0,
    shotPower: 0, shooting: false,
    rainDrops: [], snowFlakes: [],
  };
  for (let i = 0; i < 6; i += 1) {
    S.players.push(makePlayer(0, i, PLAYER_TEAM, rng));
    S.players.push(makePlayer(1, i, away, rng));
  }
  if (S.pitch.rain) for (let i = 0; i < 90; i += 1) S.rainDrops.push({ x: rng() * 1280, y: rng() * 720, s: 6 + rng() * 6 });
  if (S.pitch.snow) for (let i = 0; i < 90; i += 1) S.snowFlakes.push({ x: rng() * 1280, y: rng() * 720, s: 1 + rng() * 2, ph: rng() * 6.28 });
  resetKickoff(S, 0);
  return S;
}

export function resetKickoff(S, team) {
  S.kickoffTeam = team;
  for (const p of S.players) {
    const home = formation(p.role, p.team);
    // Kickoff side: striker + a midfielder near the centre spot.
    if (p.team === team && p.role === 'ST') { p.x = PITCH.x + PITCH.w / 2 - (team === 0 ? 26 : -26); p.y = PITCH.y + PITCH.h / 2; }
    else if (p.team === team && p.role === 'MF') { p.x = PITCH.x + PITCH.w / 2 - (team === 0 ? 60 : -60); p.y = PITCH.y + PITCH.h / 2 + 40; }
    else { p.x = home.x; p.y = home.y; }
    p.vx = 0; p.vy = 0; p.diveT = 0; p.tackleT = 0;
  }
  S.ball.x = PITCH.x + PITCH.w / 2;
  S.ball.y = PITCH.y + PITCH.h / 2;
  S.ball.z = 0; S.ball.vx = 0; S.ball.vy = 0; S.ball.vz = 0;
  const st = S.players.find((p) => p.team === team && p.role === 'ST');
  S.ball.owner = st;
  S.ball.lastTouch = team;
  S.phase = 'kickoff'; S.phaseT = 0;
}

export function goalValue(S) {
  return clamp(S.streak, 1, 5);
}

function emit(S, e) { S.events.push(e); }

function popup(S, text, color = '#ffffff') {
  S.popups.push({ text, color, t: 0 });
  if (S.popups.length > 4) S.popups.shift();
}

export function burstConfetti(S, x, y, n, colors) {
  for (let i = 0; i < n; i += 1) {
    const a = S.rng() * Math.PI * 2;
    const sp = 120 + S.rng() * 320;
    S.particles.push({
      kind: 'confetti', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140,
      rot: S.rng() * 6.28, vr: (S.rng() - 0.5) * 12, life: 1.6 + S.rng(), t: 0,
      color: colors[Math.floor(S.rng() * colors.length)], size: 4 + S.rng() * 5,
    });
  }
}

function burstGrass(S, x, y) {
  for (let i = 0; i < 6; i += 1) {
    S.particles.push({ kind: 'grass', x, y, vx: (S.rng() - 0.5) * 90, vy: -40 - S.rng() * 80, life: 0.5, t: 0, color: '#2f8f46', size: 2 + S.rng() * 2, rot: 0, vr: 0 });
  }
}

export function awardGoal(S, team) {
  const mult = goalValue(S);
  const scorer = S.ball.lastTouch === team ? S.ball.owner : null;
  S.lastGoalTeam = team;
  if (team === 0) {
    S.homePts += mult; S.homeGoals += 1;
    S.stats.goals += 1; S.stats.scored += 1;
    S.career.goals += 1;
    if (S.stats.lastPasser && S.clock - S.stats.lastPassAt < 6) S.stats.assists += 1;
  } else {
    S.awayPts += mult; S.awayGoals += 1;
    S.stats.conceded += 1;
    if (S.mode === 'cup') S.stats.concededCup += 1;
  }
  const gy = PITCH.y + PITCH.h / 2;
  const gx = team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  burstConfetti(S, gx, gy, team === 0 ? 160 : 90, ['#22e07a', '#ffffff', '#ffd94d', '#ff5a5a', '#54b9f2']);
  S.shake = 14;
  S.banner = team === 0 ? `GOAL!  +${mult} PTS${mult > 1 ? `  ·  STREAK ×${mult}` : ''}` : 'CONCEDED';
  S.bannerT = 0;
  S.phase = 'goal'; S.phaseT = 0;
  S.streak = 0;
  emit(S, { type: 'goal', team, mult, scorer });
  // Medal hooks on the goal itself.
  const shooter = S.ball.owner;
  checkMedals(S, { type: 'goal', team, mult, shooter, fromHalf: S.lastShotFromHalf, power: S.lastShotPower, receiveAt: S.lastReceiveAt });
  if (team === 0) {
    if (S.homePts > S.awayPts && S.stats.trailed) checkMedals(S, { type: 'comeback-check' });
    if (S.clock >= 170 && S.homePts > S.awayPts) checkMedals(S, { type: 'last-minute' });
  }
}

function doKick(S, player, tx, ty, power, loft) {
  const dx = tx - S.ball.x, dy = ty - S.ball.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const sp = (520 + 420 * power) * S.pitch.ballSpeed;
  S.ball.vx = (dx / d) * sp;
  S.ball.vy = (dy / d) * sp;
  S.ball.vz = loft * (60 + 200 * power) * S.pitch.bounce * 2;
  S.ball.owner = null;
  S.ball.lastTouch = player.team;
  burstGrass(S, S.ball.x, S.ball.y);
  emit(S, { type: 'kick', power });
}

export function tryPass(S, player, aimX, aimY) {
  if (!S.ball.owner || S.ball.owner !== player) return false;
  // Pick the teammate best aligned with the aim direction and most open.
  let best = null; let bestScore = -1e9;
  for (const t of S.players) {
    if (t.team !== player.team || t === player || t.role === 'GK') continue;
    const dx = t.x - player.x, dy = t.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 620) continue;
    const ax = aimX - player.x, ay = aimY - player.y;
    const ad = Math.max(1, Math.hypot(ax, ay));
    const align = (dx * ax + dy * ay) / (d * ad);
    let open = 999;
    for (const o of S.players) if (o.team !== player.team) open = Math.min(open, dist(t.x, t.y, o.x, o.y));
    const score = align * 2 + Math.min(open, 200) / 100 - d / 900;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  if (!best) return false;
  const lead = 0.32;
  const tx = best.x + best.vx * lead, ty = best.y + best.vy * lead;
  const dx = tx - S.ball.x, dy = ty - S.ball.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const sp = clamp(420 + d * 0.55, 430, 640) * S.pitch.ballSpeed;
  S.ball.vx = (dx / d) * sp; S.ball.vy = (dy / d) * sp; S.ball.vz = 0;
  S.ball.owner = null; S.ball.lastTouch = player.team;
  S.passTarget = best; S.passFrom = player;
  S.stats.passes += 1;
  emit(S, { type: 'pass', from: player, to: best });
  return true;
}

export function tryShoot(S, player, aimY, power) {
  if (!S.ball.owner || S.ball.owner !== player) return false;
  if (S.outT > 0) return false; // no instant shot straight off a restart
  const goalX = player.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const spread = GOAL_HALF - 12;
  const ty = clamp(aimY, cy - spread, cy + spread);
  const d = dist(S.ball.x, S.ball.y, goalX, ty);
  S.lastShotFromHalf = (player.team === 0 ? S.ball.x < PITCH.x + PITCH.w / 2 : S.ball.x > PITCH.x + PITCH.w / 2);
  S.lastShotPower = power;
  player.shootCd = 1.6;
  doKick(S, player, goalX, ty, power, 0.55);
  S.stats.shots += 1;
  const onTarget = Math.abs(ty - cy) < GOAL_HALF;
  if (onTarget) S.stats.shotsOn += 1;
  emit(S, { type: 'shoot', team: player.team, power, onTarget, dist: d });
  // Keeper reaction: the defending keeper reads the shot and dives.
  const gk = S.players.find((p) => p.team !== player.team && p.role === 'GK');
  if (gk) {
    const tHit = Math.abs(goalX - S.ball.x) / Math.max(1, Math.abs(S.ball.vx));
    gk.diveT = 0.55;
    gk.diveX = goalX + (player.team === 0 ? 14 : -14);
    gk.diveY = clamp(ty + (S.rng() - 0.5) * 36, cy - GOAL_HALF, cy + GOAL_HALF);
    void tHit;
  }
  return true;
}

// ---- AI -----------------------------------------------------------------
function nearestOpponent(S, p) {
  let best = null; let bd = 1e9;
  for (const o of S.players) if (o.team !== p.team) { const d = dist(p.x, p.y, o.x, o.y); if (d < bd) { bd = d; best = o; } }
  return { opp: best, d: bd };
}

function aiMove(S, p, dt) {
  const ball = S.ball;
  const ownGoalX = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const atkGoalX = p.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  let tx = p.hx, ty = p.hy;
  const hasBall = ball.owner === p;
  const teamHas = ball.owner && ball.owner.team === p.team;
  const ballFree = !ball.owner;

  if (p.role === 'GK') {
    // Track the ball along the goal line; dive while diving.
    if (p.diveT > 0) { tx = p.diveX; ty = p.diveY; }
    else {
      tx = ownGoalX + (p.team === 0 ? 26 : -26);
      const t = clamp((ball.y - cy) / (PITCH.h / 2), -1, 1);
      ty = cy + t * GOAL_HALF * 0.75;
      if (ball.owner && ball.owner.team !== p.team) ty = cy + clamp((ball.y - cy) * 0.55, -GOAL_HALF, GOAL_HALF);
    }
  } else if (hasBall) {
    // Dribble at the goal, pass when pressed, shoot in range.
    const dGoal = dist(p.x, p.y, atkGoalX, cy);
    const { d: dDef } = nearestOpponent(S, p);
    if (p.shootCd === undefined) p.shootCd = 0;
    if (dGoal < 200 && Math.abs(p.y - cy) < 140 && p.shootCd <= 0 && S.rng() < 0.04) {
      // Aim at the far corner from where the keeper stands.
      const gk = S.players.find((q) => q.team !== p.team && q.role === 'GK');
      const farCorner = gk && gk.y > cy ? cy - 44 : cy + 44;
      tryShoot(S, p, farCorner + (S.rng() - 0.5) * 24, 0.6 + S.rng() * 0.4);
      return;
    }
    if (dDef < 60 && S.rng() < 0.65) {
      // Pass upfield toward the goal.
      const mates = S.players.filter((m) => m.team === p.team && m !== p && m.role !== 'GK');
      const up = mates.sort((a, b) => (p.team === 0 ? b.x - a.x : a.x - b.x))[0];
      if (up) { tryPass(S, p, up.x, up.y); return; }
    }
    tx = atkGoalX; ty = cy + (S.rng() - 0.5) * 60;
    // Veer away from the nearest defender a touch.
    const { opp, d } = nearestOpponent(S, p);
    if (opp && d < 90) { ty += (p.y > opp.y ? 35 : -35); }
  } else if (teamHas) {
    // Off-ball run: push up, spread out, stay onside-ish of the ball.
    const shift = clamp((ball.x - (PITCH.x + PITCH.w / 2)) / (PITCH.w / 2), -1, 1) * 130;
    tx = p.hx + (p.team === 0 ? shift : -shift);
    ty = p.hy + clamp(ball.y - cy, -120, 120) * 0.4;
    if (p.role === 'ST') { tx = p.team === 0 ? Math.max(tx, ball.x + 40) : Math.min(tx, ball.x - 40); }
  } else if (ballFree) {
    // Chase the loose ball if closest, else hold shape.
    const mates = S.players.filter((m) => m.team === p.team && m.role !== 'GK');
    const closest = mates.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))[0];
    if (closest === p) { tx = ball.x; ty = ball.y; }
  } else {
    // Defending: nearest presses the carrier, the rest drop into shape.
    const carrier = ball.owner;
    const mates = S.players.filter((m) => m.team === p.team && m.role !== 'GK');
    const closest = mates.sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y))[0];
    if (closest === p) { tx = carrier.x; ty = carrier.y; }
    else {
      const shift = clamp((ball.x - (PITCH.x + PITCH.w / 2)) / (PITCH.w / 2), -1, 1) * 110;
      tx = p.hx + (p.team === 0 ? shift : -shift) * 0.7;
      ty = p.hy;
    }
  }
  moveToward(S, p, tx, ty, dt, p.role === 'GK' ? (p.diveT > 0 ? 2.2 : 0.9) : 1);
}

function moveToward(S, p, tx, ty, dt, mult = 1) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const sp = p.speed * mult * (p.stamina > 20 ? 1 : 0.82);
  const want = Math.min(sp, d * 6);
  p.vx = lerp(p.vx, (dx / d) * want, 0.25);
  p.vy = lerp(p.vy, (dy / d) * want, 0.25);
  p.face = Math.atan2(dy, dx);
}

// ---- medals ---------------------------------------------------------------
const MEDAL_DEFS = new Map(MEDALS.map((m) => [m.id, m]));

export function checkMedals(S, evt) {
  const c = S.career;
  const st = S.stats;
  const earn = (id) => {
    if (!c.medals.includes(id) && !S.earned.includes(id)) {
      S.earned.push(id);
      c.medals.push(id);
      popup(S, `MEDAL  ·  ${MEDAL_DEFS.get(id)?.name || id}`, '#ffd94d');
      emit(S, { type: 'medal', id });
    }
  };
  const homeWinning = S.homePts > S.awayPts;
  switch (evt.type) {
    case 'kickoff': if (c.matches === 0 && st.passes === 0 && st.goals === 0) earn('first-kickoff'); break;
    case 'pass': {
      if (evt.team === 0) {
        if (st.passesDone === 1) earn('first-pass');
        if (S.streak >= 2) earn('streak-2');
        if (S.streak >= 3) earn('streak-3');
        if (S.streak >= 4) earn('streak-4');
        if (S.streak >= 5) earn('streak-5');
        if (S.streak >= 8) earn('tiki-taka');
        if (st.passesDone >= 10) earn('playmaker');
        if (st.assists >= 5) earn('assist-machine');
      }
      break;
    }
    case 'goal': {
      if (evt.team !== 0) break;
      earn('first-goal');
      if (st.goals >= 3) earn('hat-trick');
      if (st.goals >= 5) earn('golden-boot');
      if (evt.fromHalf) earn('long-ranger');
      if (evt.power >= 0.95) earn('thunderbolt');
      if (evt.shooter && evt.shooter.num === 10) earn('captain');
      if (evt.receiveAt !== undefined && S.clock - evt.receiveAt < 1) earn('volley-king');
      if (c.goals >= 100) earn('centurion');
      if (S.pitch.id === 'wembley') earn('wembley-hero');
      break;
    }
    case 'save': if (evt.team === 0 && st.saves >= 3) earn('wall'); break;
    case 'comeback-check': if (homeWinning) earn('comeback'); break;
    case 'last-minute': earn('last-minute'); break;
    case 'match-end': {
      const win = S.homePts > S.awayPts;
      const draw = S.homePts === S.awayPts;
      if (win) {
        if (S.awayGoals === 0) earn('clean-sheet');
        if (S.homePts - S.awayPts >= 5) earn('five-goal-win');
        if (S.away.rating >= 85) earn('giant-killer');
        if (S.pitch.id === 'mud') earn('mud-master');
        if (S.pitch.id === 'snow') earn('snow-specialist');
        if (S.pitch.id === 'desert') earn('desert-fox');
        if (S.pitch.night) earn('night-owl');
        if (c.winStreak >= 2) earn('back-to-back');
        if (c.winStreak >= 3) earn('unbeaten');
        if (S.mode === 'cup') {
          if (S.cupRound === 'QF') earn('qf-win');
          if (S.cupRound === 'SF') earn('sf-win');
          if (S.cupRound === 'F') { earn('cup-champion'); if (S.stats.concededCup === 0) earn('iron-defence'); }
        }
      }
      if (st.shots >= 5 && st.shotsOn / Math.max(1, st.shots) >= 0.8) earn('sharpshooter');
      if (st.sprintM >= 500) earn('speed-demon');
      if (c.matches >= 10) earn('marathon');
      if (c.matches >= 25) earn('veteran');
      void draw;
      break;
    }
    case 'penalty-scored': if (evt.team === 0 && evt.count >= 3) earn('penalty-king'); break;
    case 'shootout-win': earn('shootout-hero'); break;
    default: break;
  }
}

// ---- main step ------------------------------------------------------------
export function stepMatch(S, input, dt) {
  S.events.length = 0;
  const ball = S.ball;
  // Clock runs only while the ball is live.
  if (S.phase === 'play' || S.phase === 'kickoff') {
    S.clock += dt;
    if (S.phase === 'kickoff') {
      S.phaseT += dt;
      if (S.phaseT > 0.9) { S.phase = 'play'; emit(S, { type: 'whistle', blasts: 1 }); checkMedals(S, { type: 'kickoff' }); }
    }
    if (S.clock >= HALF_SECONDS && S.half === 1 && S.phase === 'play') {
      S.half = 2; S.phase = 'halftime'; S.phaseT = 0;
      emit(S, { type: 'whistle', blasts: 2 });
      resetKickoff(S, 1);
      S.phase = 'halftime'; S.phaseT = 0;
      return;
    }
    if (S.clock >= MATCH_SECONDS && S.phase === 'play') {
      endMatch(S);
      return;
    }
  }
  if (S.phase === 'goal') {
    S.phaseT += dt;
    if (S.bannerT < 3) S.bannerT += dt;
    // Keep the ball trickling in the net, players celebrate.
    ball.vx *= 0.96; ball.vy *= 0.96;
    updateBall(S, dt);
    updateParticles(S, dt);
    if (S.phaseT > 2.6) {
      // The team that conceded kicks off.
      resetKickoff(S, S.lastGoalTeam === 0 ? 1 : 0);
    }
    return;
  }
  if (S.phase === 'halftime' || S.phase === 'fulltime') {
    updateParticles(S, dt);
    return;
  }

  // --- control: who the human drives ---
  S.switchCooldown -= dt;
  let controlled = S.players[S.controlledIdx];
  if (S.phase === 'play') {
    if (ball.owner && ball.owner.team === 0) {
      S.controlledIdx = S.players.indexOf(ball.owner);
    } else if (S.switchCooldown <= 0) {
      let best = null; let bd = 1e9;
      for (let i = 0; i < S.players.length; i += 1) {
        const p = S.players[i];
        if (p.team !== 0 || p.role === 'GK') continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bd - 30) { bd = d; best = i; }
      }
      if (best !== null && best !== S.controlledIdx) { S.controlledIdx = best; S.switchCooldown = 0.6; }
    }
    controlled = S.players[S.controlledIdx];
  }
  for (const p of S.players) p.controlled = (p === controlled);

  // --- human input ---
  if (controlled && S.phase === 'play') {
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const mag = Math.hypot(mx, my) || 1;
    const sprint = input.sprint && controlled.stamina > 5;
    const sp = controlled.speed * (sprint ? 1.42 : 1);
    if (mx || my) {
      controlled.vx = lerp(controlled.vx, (mx / mag) * sp, 0.35);
      controlled.vy = lerp(controlled.vy, (my / mag) * sp, 0.35);
      controlled.face = Math.atan2(my, mx);
      if (sprint) { controlled.stamina = Math.max(0, controlled.stamina - dt * 16); S.stats.sprintM += sp * dt * 0.09; }
    } else {
      controlled.vx *= 0.82; controlled.vy *= 0.82;
    }
    if (ball.owner === controlled) {
      if (input.passPressed) {
        const ax = input.mouseX !== undefined ? input.mouseX : controlled.x + Math.cos(controlled.face) * 200;
        const ay = input.mouseY !== undefined ? input.mouseY : controlled.y + Math.sin(controlled.face) * 200;
        if (tryPass(S, controlled, ax, ay)) emit(S, { type: 'pass-sound' });
      }
      if (input.shootHeld) S.shotPower = Math.min(1, S.shotPower + dt * 1.6);
      if (input.shootReleased && S.shotPower > 0.12) {
        const aimY = input.mouseY !== undefined ? input.mouseY : PITCH.y + PITCH.h / 2;
        tryShoot(S, controlled, aimY, Math.max(0.35, S.shotPower));
        S.shotPower = 0;
      }
      if (!input.shootHeld) S.shotPower = 0;
    }
  }

  // --- AI for everyone else ---
  for (const p of S.players) {
    if (p === controlled) continue;
    if (p.role === 'GK' && p.diveT > 0) { p.diveT -= dt; }
    aiMove(S, p, dt);
  }
  if (controlled && controlled.role === 'GK') { /* human keeper: moved by input above */ }

  // --- integrate players ---
  for (const p of S.players) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.shootCd > 0) p.shootCd -= dt;
    p.x = clamp(p.x, PITCH.x - 40, PITCH.x + PITCH.w + 40);
    p.y = clamp(p.y, PITCH.y - 30, PITCH.y + PITCH.h + 30);
    p.stamina = Math.min(100, p.stamina + dt * 7);
    if (p.flash > 0) p.flash -= dt;
    // Tackle: an opponent glued to the carrier for a beat wins the ball.
    if (ball.owner && ball.owner.team !== p.team && p.role !== 'GK') {
      const d = dist(p.x, p.y, ball.owner.x, ball.owner.y);
      if (d < 16) {
        p.tackleT += dt;
        // The human-controlled presser wins the ball quickest; the CPU
        // needs longer to dispossess the human — that keeps the game fun.
        const need = p.controlled ? 0.4 : p.team === 1 ? 0.7 : 0.55;
        if (p.tackleT > need) {
          p.tackleT = 0;
          stealBall(S, p);
        }
      } else p.tackleT = 0;
    }
  }

  // --- ball ---
  updateBall(S, dt);

  // Trapping: a nearby player on a slow, low ball takes it. The intended
  // receiver of a pass can trap a much faster ball — that is what makes
  // passing work.
  if (!ball.owner && ball.z < 16 && Math.hypot(ball.vx, ball.vy) < 780) {
    let best = null; let bd = 1e9;
    for (const p of S.players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bd) { bd = d; best = p; }
    }
    const isTarget = best && S.passTarget === best;
    const trapR = isTarget ? 26 : 21;
    const trapSpeed = isTarget ? 780 : 560;
    if (best && bd < trapR && Math.hypot(ball.vx, ball.vy) < trapSpeed) {
      const prevTeam = ball.lastTouch;
      ball.owner = best;
      ball.vx = 0; ball.vy = 0; ball.vz = 0;
      if (S.passTarget === best && S.passFrom && S.passFrom.team === best.team) {
        // Completed pass.
        if (best.team === 0) {
          S.streak += 1; S.streakBest = Math.max(S.streakBest, S.streak);
          S.stats.passesDone += 1;
          S.stats.lastPasser = S.passFrom; S.stats.lastPassAt = S.clock;
          S.lastReceiveAt = S.clock;
          checkMedals(S, { type: 'pass', team: 0 });
        }
        emit(S, { type: 'pass-complete', team: best.team });
      } else if (prevTeam !== best.team) {
        // Turnover / interception.
        if (best.team === 1 && prevTeam === 0) { S.streak = 0; }
        if (best.team === 0 && prevTeam === 1) { /* won it back */ }
      }
      S.passTarget = null; S.passFrom = null;
    }
  }

  // Keeper save: a diving keeper within reach of a fast ball parries it.
  // Full-power shots are much harder to stop.
  if (!ball.owner) {
    for (const p of S.players) {
      if (p.role !== 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      const saveR = (S.lastShotPower || 0) > 0.85 ? 22 : 26;
      if (d < saveR && ball.z < 40 && Math.hypot(ball.vx, ball.vy) > 380) {
        ball.vx = -ball.vx * 0.35 + (S.rng() - 0.5) * 160;
        ball.vy = (S.rng() - 0.5) * 320;
        ball.vz = 120;
        p.flash = 0.4;
        if (p.team === 0) { S.stats.saves += 1; checkMedals(S, { type: 'save', team: 0 }); }
        emit(S, { type: 'save', team: p.team });
        break;
      }
    }
  }

  // Out of bounds (not a goal): throw-in / goal kick reset.
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL_HALF;
  if (ball.z < CROSSBAR_Z && inMouth && ball.x <= PITCH.x - 2) { awardGoal(S, 1); return; }
  if (ball.z < CROSSBAR_Z && inMouth && ball.x >= PITCH.x + PITCH.w + 2) { awardGoal(S, 0); return; }
  if (ball.x < PITCH.x - 34 || ball.x > PITCH.x + PITCH.w + 34 || ball.y < PITCH.y - 30 || ball.y > PITCH.y + PITCH.h + 30) {
    // Ball out: the team that did NOT touch it last restarts from the spot.
    const restartTeam = ball.lastTouch === 0 ? 1 : 0;
    if (ball.lastTouch === 0) S.streak = 0;
    const rx = clamp(ball.x, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    const ry = clamp(ball.y, PITCH.y + 40, PITCH.y + PITCH.h - 40);
    const taker = S.players
      .filter((p) => p.team === restartTeam && p.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, rx, ry) - dist(b.x, b.y, rx, ry))[0];
    taker.x = rx; taker.y = ry; taker.vx = 0; taker.vy = 0;
    ball.x = rx; ball.y = ry; ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0;
    ball.owner = taker; ball.lastTouch = restartTeam;
    emit(S, { type: 'restart', team: restartTeam });
    S.outT = 0.8;
  }
  if (S.outT > 0) S.outT -= dt;

  // Weather particles drift.
  if (S.pitch.rain) for (const d of S.rainDrops) { d.y += d.s * 14 * dt * 60 * 0.16; d.x -= d.s * dt * 2; if (d.y > 720) { d.y = -10; d.x = S.rng() * 1280; } }
  if (S.pitch.snow) for (const f of S.snowFlakes) { f.y += f.s * dt * 22; f.x += Math.sin(f.ph + S.clock) * dt * 14; f.ph += dt; if (f.y > 720) { f.y = -5; f.x = S.rng() * 1280; } }

  updateParticles(S, dt);
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 26);
  if (S.bannerT < 3) S.bannerT += dt;
  for (const pp of S.popups) pp.t += dt;
  S.popups = S.popups.filter((pp) => pp.t < 3.2);
  if (S.homeGoals + S.awayGoals > 0) { /* noop, keeps linters honest */ }
  if (S.homePts < S.awayPts) S.stats.trailed = true;
}

function stealBall(S, p) {
  const prev = S.ball.owner;
  S.ball.owner = p;
  S.ball.vx = 0; S.ball.vy = 0;
  S.ball.lastTouch = p.team;
  if (p.team === 1) S.streak = 0;
  emit(S, { type: 'steal', team: p.team, from: prev });
  if (p.team === 1) popup(S, 'BALL LOST — STREAK RESET', '#ff8a8a');
}

function updateBall(S, dt) {
  const ball = S.ball;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.face) * 16;
    ball.y = o.y + Math.sin(o.face) * 16;
    ball.z = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 520 * dt;
  if (ball.z <= 0) { ball.z = 0; if (Math.abs(ball.vz) > 90) { ball.vz = -ball.vz * 0.35 * S.pitch.bounce; emit(S, { type: 'bounce' }); } else ball.vz = 0; }
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > 1) {
    const dec = S.pitch.friction * (ball.z > 0 ? 0.35 : 1);
    const ns = Math.max(0, sp - dec * dt);
    ball.vx = (ball.vx / sp) * ns;
    ball.vy = (ball.vy / sp) * ns;
  }
}

function updateParticles(S, dt) {
  for (const pt of S.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    if (pt.kind === 'confetti') { pt.vy += 260 * dt; pt.vx *= 0.985; pt.rot += pt.vr * dt; }
  }
  S.particles = S.particles.filter((pt) => pt.t < pt.life);
}

export function endMatch(S) {
  S.phase = 'fulltime'; S.phaseT = 0; S.saved = false;
  const win = S.homePts > S.awayPts;
  const draw = S.homePts === S.awayPts;
  S.career.matches += 1;
  if (win) { S.career.wins += 1; S.career.winStreak += 1; }
  else S.career.winStreak = 0;
  S.result = win ? 'win' : draw ? 'draw' : 'loss';
  checkMedals(S, { type: 'match-end' });
  emit(S, { type: 'whistle', blasts: 3 });
  if (win) {
    burstConfetti(S, 640, 200, 120, ['#22e07a', '#ffffff', '#ffd94d']);
    emit(S, { type: 'crowd', big: 1 });
  }
}

// ---- penalties ------------------------------------------------------------
export function createPenalties(cfg) {
  const S = createMatch({ ...cfg, mode: 'penalties' });
  S.kind = 'penalties';
  S.pen = {
    round: 1, turn: 'shoot', // shoot then save, per round
    homeScored: 0, awayScored: 0, homeTaken: 0, awayTaken: 0,
    aimX: PITCH.x + PITCH.w - 30, aimY: PITCH.y + PITCH.h / 2,
    power: 0, state: 'aim', stateT: 0, dive: null, result: null,
  };
  S.phase = 'pen';
  setupPenalty(S, 'shoot');
  return S;
}

function setupPenalty(S, turn) {
  const pen = S.pen;
  pen.turn = turn; pen.state = 'aim'; pen.stateT = 0; pen.result = null; pen.dive = null;
  const shooterTeam = turn === 'shoot' ? 0 : 1;
  const keeperTeam = turn === 'shoot' ? 1 : 0;
  // Only shooter + keeper on the pitch; others wait at the touchline.
  for (const p of S.players) {
    if (p.role === 'ST' && p.team === shooterTeam) {
      p.x = PITCH.x + PITCH.w - 260; p.y = PITCH.y + PITCH.h / 2;
      p.vx = 0; p.vy = 0;
    } else if (p.role === 'GK' && p.team === keeperTeam) {
      p.x = PITCH.x + PITCH.w - 14; p.y = PITCH.y + PITCH.h / 2;
      p.vx = 0; p.vy = 0; p.diveT = 0;
    } else {
      p.x = PITCH.x + 30 + (p.num * 40); p.y = PITCH.y - 24;
      p.vx = 0; p.vy = 0;
    }
  }
  const shooter = S.players.find((p) => p.role === 'ST' && p.team === shooterTeam);
  S.ball.x = shooter.x + 14; S.ball.y = shooter.y; S.ball.z = 0;
  S.ball.vx = 0; S.ball.vy = 0; S.ball.vz = 0;
  S.ball.owner = shooter; S.ball.lastTouch = shooterTeam;
  S.controlledIdx = S.players.indexOf(shooter);
}

export function stepPenalties(S, input, dt) {
  S.events.length = 0;
  const pen = S.pen;
  const ball = S.ball;
  pen.stateT += dt;
  const shooter = S.players.find((p) => p.role === 'ST' && p.team === (pen.turn === 'shoot' ? 0 : 1));
  const keeper = S.players.find((p) => p.role === 'GK' && p.team === (pen.turn === 'shoot' ? 1 : 0));
  const goalX = PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;

  if (pen.state === 'aim') {
    if (input.mouseX !== undefined) pen.aimX = input.mouseX;
    if (input.mouseY !== undefined) pen.aimY = input.mouseY;
    if (input.shootHeld) pen.power = Math.min(1, pen.power + dt * 1.4);
    if (input.shootReleased && pen.power > 0.1) {
      const aimY = clamp(pen.aimY, cy - GOAL_HALF + 6, cy + GOAL_HALF - 6);
      const power = Math.max(0.4, pen.power);
      pen.power = 0;
      if (pen.turn === 'shoot') {
        // CPU keeper guesses a zone.
        const zones = [cy - 44, cy, cy + 44];
        const guess = zones[Math.floor(S.rng() * 3)];
        const saved = Math.abs(aimY - guess) < 26 && power < 0.92;
        keeper.diveT = 0.6; keeper.diveX = goalX - 10; keeper.diveY = guess;
        pen.dive = guess;
        doKick(S, shooter, goalX + 30, aimY, power, 0.4);
        pen.state = 'flight'; pen.stateT = 0; pen.result = saved ? 'saved' : 'goal';
      }
      emit(S, { type: 'shoot', team: pen.turn === 'shoot' ? 0 : 1, power, onTarget: true, dist: 260 });
    }
    if (!input.shootHeld) pen.power = Math.max(0, pen.power - dt * 2);
  } else if (pen.state === 'flight') {
    updateBall(S, dt);
    if (keeper.diveT > 0) {
      keeper.diveT -= dt;
      keeper.x = lerp(keeper.x, keeper.diveX, 0.3);
      keeper.y = lerp(keeper.y, keeper.diveY, 0.3);
    }
    const scored = pen.result === 'goal';
    if (ball.x >= goalX - 2 && Math.abs(ball.y - cy) < GOAL_HALF && ball.z < CROSSBAR_Z) {
      if (scored) {
        if (pen.turn === 'shoot') { pen.homeScored += 1; S.homePts += 1; checkMedals(S, { type: 'penalty-scored', team: 0, count: pen.homeScored }); }
        else { pen.awayScored += 1; S.awayPts += 1; }
        burstConfetti(S, goalX, cy, 60, ['#22e07a', '#ffffff', '#ffd94d']);
        emit(S, { type: 'goal', team: pen.turn === 'shoot' ? 0 : 1, mult: 1 });
      }
      pen.state = 'done'; pen.stateT = 0;
      return;
    }
    if (pen.stateT > 1.2 || ball.x > goalX + 60) {
      // Saved / missed: keeper got there, or the ball flew past the post.
      if (pen.result === 'saved') emit(S, { type: 'save', team: keeper.team });
      else if (Math.abs(ball.y - cy) >= GOAL_HALF) emit(S, { type: 'miss' });
      pen.state = 'done'; pen.stateT = 0;
    }
  } else if (pen.state === 'done') {
    updateParticles(S, dt);
    if (pen.stateT > 1.4) {
      if (pen.turn === 'shoot') { pen.homeTaken += 1; setupPenalty(S, 'save'); }
      else {
        pen.awayTaken += 1;
        if (pen.round >= 5 && pen.homeScored !== pen.awayScored) { finishShootout(S); return; }
        if (pen.round >= 5 && pen.homeScored === pen.awayScored) { pen.round += 1; setupPenalty(S, 'shoot'); return; }
        pen.round += 1; setupPenalty(S, 'shoot');
      }
    }
  }
  // CPU takes its penalty automatically when it is their turn to shoot.
  if (pen.turn === 'save' && pen.state === 'aim') {
    pen.stateT += dt;
    if (pen.stateT > 0.9) {
      const aimY = cy + (S.rng() - 0.5) * 100;
      const power = 0.55 + S.rng() * 0.4;
      // The human keeper dives where the mouse is.
      const diveY = input.mouseY !== undefined ? input.mouseY : cy;
      const saved = Math.abs(aimY - diveY) < 30 && power < 0.92;
      keeper.diveT = 0.6; keeper.diveX = goalX - 10; keeper.diveY = diveY;
      doKick(S, shooter, goalX + 30, aimY, power, 0.4);
      pen.state = 'flight'; pen.stateT = 0; pen.result = saved ? 'saved' : 'goal';
      emit(S, { type: 'shoot', team: 1, power, onTarget: true, dist: 260 });
    }
  }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 26);
  for (const pp of S.popups) pp.t += dt;
  S.popups = S.popups.filter((pp) => pp.t < 3.2);
}

function finishShootout(S) {
  const pen = S.pen;
  S.phase = 'fulltime'; S.phaseT = 0; S.saved = false;
  const win = pen.homeScored > pen.awayScored;
  S.result = win ? 'win' : 'loss';
  S.career.matches += 1;
  if (win) { S.career.wins += 1; S.career.winStreak += 1; checkMedals(S, { type: 'shootout-win' }); }
  else S.career.winStreak = 0;
  checkMedals(S, { type: 'match-end' });
  emit(S, { type: 'whistle', blasts: 3 });
}

// ---- training -------------------------------------------------------------
export function createTraining(cfg) {
  const S = createMatch({ ...cfg, mode: 'training' });
  S.kind = 'training';
  S.training = { timeLeft: 60, targets: [], score: 0, hits: 0, nextIn: 0 };
  S.phase = 'play';
  // Only the shooter and a keeper on the pitch.
  for (const p of S.players) {
    if (p.team === 0 && p.role === 'ST') { p.x = PITCH.x + PITCH.w - 300; p.y = PITCH.y + PITCH.h / 2; }
    else if (p.team === 1 && p.role === 'GK') { p.x = PITCH.x + PITCH.w - 16; p.y = PITCH.y + PITCH.h / 2; }
    else { p.x = PITCH.x + 40 + (p.num * 46); p.y = PITCH.y - 24; }
    p.vx = 0; p.vy = 0;
  }
  const shooter = S.players.find((p) => p.team === 0 && p.role === 'ST');
  S.ball.x = shooter.x + 16; S.ball.y = shooter.y; S.ball.owner = shooter;
  S.controlledIdx = S.players.indexOf(shooter);
  spawnTarget(S);
  return S;
}

function spawnTarget(S) {
  const t = S.training;
  const cy = PITCH.y + PITCH.h / 2;
  t.targets.push({
    x: PITCH.x + PITCH.w - 8,
    y: cy + (S.rng() - 0.5) * (GOAL_HALF * 2 - 40),
    r: 22 + S.rng() * 10, t: 0, life: 6, pts: 1 + Math.floor(S.rng() * 3),
  });
}

export function stepTraining(S, input, dt) {
  S.events.length = 0;
  const t = S.training;
  t.timeLeft -= dt;
  if (t.timeLeft <= 0) {
    S.phase = 'fulltime'; S.phaseT = 0; S.saved = false;
    S.result = t.score >= 20 ? 'win' : 'draw';
    S.career.matches += 1;
    emit(S, { type: 'whistle', blasts: 3 });
    return;
  }
  t.nextIn -= dt;
  if (t.nextIn <= 0 && t.targets.length < 3) { spawnTarget(S); t.nextIn = 1.6 + S.rng() * 1.6; }
  for (const tg of t.targets) tg.t += dt;
  t.targets = t.targets.filter((tg) => tg.t < tg.life);
  // Reuse the match step for movement/shooting, but freeze the clock.
  const savedClock = S.clock;
  stepMatch(S, input, dt);
  S.clock = savedClock;
  // Target hits: ball crossing the line inside a target.
  const ball = S.ball;
  if (!ball.owner && ball.x >= PITCH.x + PITCH.w - 2) {
    for (const tg of t.targets) {
      if (Math.abs(ball.y - tg.y) < tg.r && ball.z < CROSSBAR_Z) {
        const pts = tg.pts * Math.max(1, Math.min(S.streak, 5));
        t.score += pts; t.hits += 1;
        S.homePts += pts;
        S.streak += 1;
        burstConfetti(S, ball.x, ball.y, 40, ['#ffd94d', '#ffffff']);
        popup(S, `TARGET HIT  +${pts} PTS`, '#ffd94d');
        emit(S, { type: 'goal', team: 0, mult: pts });
        t.targets = t.targets.filter((x) => x !== tg);
        // Reset the ball to the shooter.
        const shooter = S.players.find((p) => p.team === 0 && p.role === 'ST');
        ball.x = shooter.x + 16; ball.y = shooter.y; ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0;
        ball.owner = shooter;
        break;
      }
    }
    // Missed wide: ball back to the shooter.
    if (!ball.owner && (ball.x > PITCH.x + PITCH.w + 30 || ball.y < PITCH.y - 20 || ball.y > PITCH.y + PITCH.h + 20)) {
      const shooter = S.players.find((p) => p.team === 0 && p.role === 'ST');
      ball.x = shooter.x + 16; ball.y = shooter.y; ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0;
      ball.owner = shooter; S.streak = 0;
    }
  }
}
