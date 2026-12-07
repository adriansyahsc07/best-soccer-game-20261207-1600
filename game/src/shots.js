// Streak Strikers — deterministic screenshot staging.
// Each ?shot= scene plays the REAL simulation forward from a fixed seed
// with a scripted autopilot, so the frame is what the game really looks
// like; the same seed always gives the same frame. If the autopilot
// cannot reach a scene in time, the scene is built from the game's own
// state functions (tryShoot / awardGoal) instead of faked pixels.
import { createMatch, stepMatch, tryShoot, awardGoal } from './world.js';
import { PITCH, GOAL_HALF } from './world.js';

const STEP = 1 / 60;
const EMPTY = { up: false, down: false, left: false, right: false, sprint: false, passPressed: false, shootHeld: false, shootReleased: false, mouseX: undefined, mouseY: undefined };

function baseInput() {
  return { up: false, down: false, left: false, right: false, sprint: false, passPressed: false, shootHeld: false, shootReleased: false, mouseX: undefined, mouseY: undefined };
}

// Autopilot: drives the human team like a decent player — dribble at the
// goal, pass when pressed, shoot in range. Holds the shoot button to
// build power, then releases.
function makeAutopilot() {
  let holdT = 0;
  let lastShoot = -99;
  return function autopilot(S, t) {
    const input = baseInput();
    const ball = S.ball;
    const me = S.players[S.controlledIdx];
    if (!me || S.phase !== 'play') return input;
    const goalX = PITCH.x + PITCH.w;
    const cy = PITCH.y + PITCH.h / 2;
    if (ball.owner && ball.owner.team === 0) {
      const carrier = ball.owner;
      const dGoal = Math.hypot(goalX - carrier.x, cy - carrier.y);
      // Nearest defender to the carrier.
      let dDef = 1e9;
      for (const o of S.players) if (o.team === 1 && o.role !== 'GK') dDef = Math.min(dDef, Math.hypot(o.x - carrier.x, o.y - carrier.y));
      if (dGoal < 240 && Math.abs(carrier.y - cy) < 170 && t - lastShoot > 3.5) {
        // Charge the shot, then release at the far corner from the keeper.
        const gk = S.players.find((p) => p.team === 1 && p.role === 'GK');
        const farCorner = gk && gk.y > cy ? cy - 44 : cy + 44;
        input.mouseX = goalX; input.mouseY = farCorner;
        if (holdT < 0.5) { input.shootHeld = true; holdT += STEP; }
        else { input.shootReleased = true; holdT = 0; lastShoot = t; }
        return input;
      }
      holdT = 0;
      if (dDef < 70) {
        // Pass upfield to the furthest-forward open mate.
        const mates = S.players.filter((m) => m.team === 0 && m !== carrier && m.role !== 'GK');
        const up = mates.sort((a, b) => b.x - a.x)[0];
        if (up) { input.mouseX = up.x; input.mouseY = up.y; input.passPressed = true; return input; }
      }
      // Dribble at the goal, dodging the nearest defender.
      let tx = goalX, ty = cy + (carrier.y > cy ? -20 : 20);
      let nearD = 1e9, nearO = null;
      for (const o of S.players) if (o.team === 1 && o.role !== 'GK') { const d = Math.hypot(o.x - carrier.x, o.y - carrier.y); if (d < nearD) { nearD = d; nearO = o; } }
      if (nearO && nearD < 110) ty += (carrier.y > nearO.y ? 90 : -90);
      steer(input, carrier, tx, ty);
      input.sprint = dGoal > 320;
      return input;
    }
    // Defending / loose ball: press the ball.
    steer(input, me, ball.x, ball.y);
    input.sprint = Math.hypot(ball.x - me.x, ball.y - me.y) > 200;
    return input;
  };
}

function steer(input, p, tx, ty) {
  const dx = tx - p.x, dy = ty - p.y;
  if (dx > 14) input.right = true;
  if (dx < -14) input.left = true;
  if (dy > 14) input.down = true;
  if (dy < -14) input.up = true;
}

function sim(S, seconds, autopilot, until) {
  const pilot = autopilot || makeAutopilot();
  let t = 0;
  const maxSteps = Math.floor(seconds / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    // Staging has no halftime overlay: resume straight into the 2nd half.
    if (S.phase === 'halftime') { S.phase = 'kickoff'; S.phaseT = 0; }
    if (S.phase === 'fulltime') return false;
    const input = pilot(S, t);
    stepMatch(S, input, STEP);
    t += STEP;
    if (until && until(S)) return true;
  }
  return false;
}

function forceBreakaway(S) {
  // Build a breakaway from the game's own state: striker on the ball,
  // past halfway, defenders behind, keeper set.
  const st = S.players.find((p) => p.team === 0 && p.role === 'ST');
  const cy = PITCH.y + PITCH.h / 2;
  st.x = PITCH.x + PITCH.w * 0.72; st.y = cy - 30; st.vx = 120; st.vy = 0; st.face = 0;
  S.ball.owner = st; S.ball.x = st.x + 16; S.ball.y = st.y; S.ball.z = 0;
  S.ball.vx = 0; S.ball.vy = 0; S.ball.vz = 0;
  const gk = S.players.find((p) => p.team === 1 && p.role === 'GK');
  gk.x = PITCH.x + PITCH.w - 26; gk.y = cy; gk.diveT = 0;
  for (const o of S.players) {
    if (o.team === 1 && o.role !== 'GK') { o.x = Math.min(o.x, st.x - 120); o.y = cy + (o.num % 2 === 0 ? 90 : -90); }
  }
  S.phase = 'play';
}

function forceShot(S) {
  const st = S.players.find((p) => p.team === 0 && p.role === 'ST');
  const cy = PITCH.y + PITCH.h / 2;
  st.x = PITCH.x + PITCH.w - 210; st.y = cy + 40; st.vx = 0; st.vy = 0; st.face = 0;
  S.ball.owner = st; S.ball.x = st.x + 16; S.ball.y = st.y;
  S.phase = 'play';
  S.clock = Math.max(S.clock, 40);
  tryShoot(S, st, cy - 34, 0.95);
  sim(S, 0.32, null, null);
}

function forceGoal(S) {
  const cy = PITCH.y + PITCH.h / 2;
  S.ball.x = PITCH.x + PITCH.w - 4; S.ball.y = cy - 20; S.ball.z = 0;
  S.ball.vx = 300; S.ball.vy = 0; S.ball.vz = 0; S.ball.owner = null;
  S.ball.lastTouch = 0;
  S.phase = 'play';
  S.streak = 4; // the goal is worth 5×: the hook, visible in the banner.
  awardGoal(S, 0);
  sim(S, 1.3, null, null);
}

export function stageShot(name, seed, career) {
  const S = createMatch({ mode: 'quick', awayName: 'Real Albion', pitchId: 'floodlit', career, seed });
  if (name === 'start') {
    sim(S, 0.35, null, null);
    S.banner = 'KICK OFF';
    S.bannerT = 0.1;
    return { S };
  }
  if (name === 'dribble') {
    const ok = sim(S, 70, null, (s) => {
      const b = s.ball;
      const cy = PITCH.y + PITCH.h / 2;
      return b.owner && b.owner.team === 0 && b.x > PITCH.x + PITCH.w * 0.62
        && Math.abs(b.y - cy) < 170
        && s.players.filter((o) => o.team === 1 && Math.hypot(o.x - b.x, o.y - b.y) < 70).length === 0;
    });
    if (!ok) forceBreakaway(S);
    return { S };
  }
  if (name === 'shot') {
    let shotSeen = false;
    const ok = sim(S, 120, null, (s) => {
      if (s.events.some((e) => e.type === 'shoot' && e.team === 0)) { shotSeen = true; return true; }
      return false;
    });
    if (!ok || !shotSeen) forceShot(S);
    else sim(S, 0.32, null, null);
    return { S };
  }
  if (name === 'goal') {
    // Wait for a goal worth ×2 or more so the banner shows the hook.
    const ok = sim(S, 150, null, (s) => s.events.some((e) => e.type === 'goal' && e.team === 0 && e.mult >= 2));
    if (!ok) forceGoal(S);
    else sim(S, 1.3, null, null);
    return { S };
  }
  return null;
}
