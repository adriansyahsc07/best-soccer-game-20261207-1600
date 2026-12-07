// Streak Strikers — all painting: stadium, pitch, players, ball, HUD,
// menus and overlays. One canvas, 1280×720, no external assets.
import { CLUBS, MEDALS, MODES, PITCHES, PLAYER_TEAM } from './data.js';
import { GOAL_HALF, PITCH } from './world.js';

export const W = 1280;
export const H = 720;

const SHIRT_COLORS = ['#7a4a4a', '#8a7a4a', '#4a6a8a', '#9a9a9a', '#8a5a3a', '#6a5a8a', '#4a7a6a', '#8a4a6a'];
const crowdCache = new Map();

function crowdDots(pitch) {
  if (crowdCache.has(pitch.id)) return crowdCache.get(pitch.id);
  let seed = 1234567 + pitch.id.length * 999;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const dots = [];
  const regions = [
    [0, 0, W, 56], [0, 664, W, 56], [0, 56, 76, 608], [1204, 56, 76, 608],
  ];
  for (const [rx, ry, rw, rh] of regions) {
    const n = Math.floor((rw * rh) / 62);
    for (let i = 0; i < n; i += 1) {
      dots.push({
        x: rx + rnd() * rw, y: ry + rnd() * rh,
        c: SHIRT_COLORS[Math.floor(rnd() * SHIRT_COLORS.length)],
        r: 1.2 + rnd() * 1.4,
      });
    }
  }
  crowdCache.set(pitch.id, dots);
  return dots;
}

const ADS = ['STREAK COLA', 'MAKEFUN FC', 'MOMENTUM ENERGY', 'PIXEL BOOTS', 'GOAL RUSH TV', 'NEON SPORTS', 'KICKFLIP AIR', 'TOP BIN COFFEE'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 700, align = 'center', font = 'Arial') {
  ctx.font = `${weight} ${size}px ${font}, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawStadium(ctx, S) {
  const p = S.pitch;
  const night = p.night;
  // Stands base.
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, night ? '#141a2e' : '#233a55');
  g.addColorStop(0.5, night ? '#0e1424' : '#1b2c44');
  g.addColorStop(1, night ? '#141a2e' : '#233a55');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Crowd.
  const dots = crowdDots(p);
  for (const d of dots) {
    ctx.fillStyle = d.c;
    ctx.globalAlpha = night ? 0.6 : 0.75;
    ctx.fillRect(d.x, d.y, d.r * 1.6, d.r * 1.6);
  }
  ctx.globalAlpha = 1;
  // Dim the stands slightly so the crowd reads as a crowd, not noise.
  ctx.fillStyle = night ? 'rgba(6,8,16,0.35)' : 'rgba(10,18,30,0.28)';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillRect(0, 664, W, 56);
  ctx.fillRect(0, 56, 76, 608);
  ctx.fillRect(1204, 56, 76, 608);
  // Floodlight glow at night.
  if (night) {
    for (const [lx, ly] of [[60, 30], [1220, 30], [60, 690], [1220, 690]]) {
      const rg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 240);
      rg.addColorStop(0, 'rgba(255,250,210,0.28)');
      rg.addColorStop(1, 'rgba(255,250,210,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(lx - 240, ly - 240, 480, 480);
    }
  }
  // Ad boards around the pitch.
  const boards = [
    { x: 82, y: 58, w: 1116, h: 10, horizontal: true },
    { x: 82, y: 652, w: 1116, h: 10, horizontal: true },
    { x: 78, y: 70, w: 10, h: 580, horizontal: false },
    { x: 1192, y: 70, w: 10, h: 580, horizontal: false },
  ];
  const boardColors = ['#e33b3b', '#2f6fe0', '#f2c230', '#12b5a5'];
  boards.forEach((b, i) => {
    ctx.fillStyle = boardColors[i % boardColors.length];
    ctx.fillRect(b.x, b.y, b.w, b.h);
  });
  ctx.save();
  ctx.font = '700 8px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 4; i += 1) {
    ctx.fillText(ADS[i], 110 + i * 280, 63);
    ctx.fillText(ADS[(i + 4) % ADS.length], 110 + i * 280, 657);
  }
  ctx.restore();
}

function drawPitch(ctx, S) {
  const p = S.pitch;
  // Mowing stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? p.grass1 : p.grass2;
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  if (p.neon) {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#00ffd5';
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.restore();
  }
  // Line markings.
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 2.5;
  ctx.fillStyle = p.line;
  const cx = PITCH.x + PITCH.w / 2, cy = PITCH.y + PITCH.h / 2;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath(); ctx.moveTo(cx, PITCH.y); ctx.lineTo(cx, PITCH.y + PITCH.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes + six-yard boxes + arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), cy - 150, 150, 300);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), cy - 92, 62, 184);
    ctx.beginPath(); ctx.arc(gx + dir * 150, cy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx + dir * 112, cy, 52, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93); ctx.stroke();
  }
  // Corner arcs.
  for (const [ax, ay, a0, a1] of [
    [PITCH.x, PITCH.y, 0, Math.PI / 2], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2, 0], [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, Math.PI * 1.5],
  ]) { ctx.beginPath(); ctx.arc(ax, ay, 14, a0, a1); ctx.stroke(); }
  // Goals with nets.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx + (dir < 0 ? -26 : 0), cy - GOAL_HALF, 26, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      const ny = cy - GOAL_HALF + (i * GOAL_HALF * 2) / 4;
      ctx.beginPath(); ctx.moveTo(gx, ny); ctx.lineTo(gx + dir * 26, ny); ctx.stroke();
    }
    for (let i = 0; i <= 3; i += 1) {
      const nx = gx + dir * (i * 26) / 3;
      ctx.beginPath(); ctx.moveTo(nx, cy - GOAL_HALF); ctx.lineTo(nx, cy + GOAL_HALF); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(gx, cy - GOAL_HALF); ctx.lineTo(gx, cy + GOAL_HALF); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, cy - GOAL_HALF); ctx.lineTo(gx + dir * 10, cy - GOAL_HALF); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, cy + GOAL_HALF); ctx.lineTo(gx + dir * 10, cy + GOAL_HALF); ctx.stroke();
  }
}

function drawPlayer(ctx, S, p) {
  const isControlled = p.controlled && S.phase === 'play';
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, 21, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 30); ctx.lineTo(p.x - 6, p.y - 20); ctx.lineTo(p.x + 6, p.y - 20); ctx.closePath(); ctx.fill();
  }
  const club = p.team === 0 ? PLAYER_TEAM : S.away;
  const diving = p.role === 'GK' && p.diveT > 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (diving) ctx.rotate(p.team === 0 ? -1.1 : 1.1);
  // Body.
  ctx.fillStyle = club.color;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Shirt stripe.
  ctx.strokeStyle = club.color2;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 8, -0.6, 0.6); ctx.stroke();
  // Number.
  ctx.font = '700 11px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 0.5);
  // Facing tick.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(Math.cos(p.face) * 13, Math.sin(p.face) * 13); ctx.lineTo(Math.cos(p.face) * 19, Math.sin(p.face) * 19); ctx.stroke();
  ctx.restore();
  if (p.flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBall(ctx, S) {
  const b = S.ball;
  const sp = Math.hypot(b.vx, b.vy);
  // Motion trail.
  if (sp > 240) {
    for (let i = 1; i <= 4; i += 1) {
      const f = i / 5;
      ctx.fillStyle = `rgba(255,255,255,${0.22 - f * 0.04})`;
      ctx.beginPath(); ctx.arc(b.x - (b.vx / sp) * i * 9, b.y - (b.vy / sp) * i * 9, 6 - i, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Shadow on the ground (offset by height).
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 7, 8 - Math.min(4, b.z / 30), 3.5 - Math.min(1.5, b.z / 60), 0, 0, Math.PI * 2); ctx.fill();
  const by = b.y - b.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(b.x, by, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(b.x - 2, by - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 3, by + 2.5, 1.6, 0, Math.PI * 2); ctx.fill();
}

function drawParticles(ctx, S) {
  for (const pt of S.particles) {
    const a = 1 - pt.t / pt.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot || 0);
    ctx.fillStyle = pt.color;
    if (pt.kind === 'confetti') ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
    else { ctx.beginPath(); ctx.arc(0, 0, pt.size, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function fmtClock(S) {
  const mins = Math.floor(S.clock / 2);
  const secs = Math.floor((S.clock % 2) * 30);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function drawHUD(ctx, S, ui) {
  const cy = PITCH.y + PITCH.h / 2;
  void cy;
  // Top scoreboard bar.
  const bw = 560, bx = (W - bw) / 2, by = 8;
  ctx.fillStyle = 'rgba(8,14,24,0.88)';
  roundRect(ctx, bx, by, bw, 46, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; roundRect(ctx, bx, by, bw, 46, 10); ctx.stroke();
  // Home chip.
  ctx.fillStyle = PLAYER_TEAM.color;
  roundRect(ctx, bx + 8, by + 8, 118, 30, 6); ctx.fill();
  text(ctx, 'STRIKERS', bx + 67, by + 24, 14, '#062b16', 800);
  // Away chip.
  ctx.fillStyle = S.away.color;
  roundRect(ctx, bx + bw - 126, by + 8, 118, 30, 6); ctx.fill();
  text(ctx, S.away.short, bx + bw - 67, by + 24, 14, '#ffffff', 800);
  // Score (points) big in the middle.
  text(ctx, `${S.homePts} — ${S.awayPts}`, W / 2, by + 18, 24, '#ffffff', 800);
  text(ctx, `goals ${S.homeGoals}–${S.awayGoals}   ·   ${fmtClock(S)}   ·   ${S.half === 1 ? '1ST HALF' : '2ND HALF'}`, W / 2, by + 38, 10, '#bcd2e8', 700);
  // Streak meter, right side.
  const mult = Math.max(1, Math.min(S.streak, 5));
  const sx = W - 218, sy = 8;
  ctx.fillStyle = 'rgba(8,14,24,0.88)';
  roundRect(ctx, sx, sy, 204, 46, 10); ctx.fill();
  ctx.strokeStyle = mult >= 3 ? '#ffd94d' : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = mult >= 3 ? 2 : 1;
  roundRect(ctx, sx, sy, 204, 46, 10); ctx.stroke();
  text(ctx, 'STREAK', sx + 14, sy + 15, 10, '#9fb4c8', 800, 'left');
  text(ctx, `×${mult}`, sx + 14, sy + 33, 20, mult >= 3 ? '#ffd94d' : '#ffffff', 800, 'left');
  text(ctx, `${S.streak} passes`, sx + 62, sy + 33, 11, '#cfe0f2', 700, 'left');
  // Streak pips.
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i < S.streak ? (i >= 3 ? '#ffd94d' : '#22e07a') : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(sx + 150 + i * 10, sy + 33, 4, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, `GOAL = ×${mult}`, sx + 102, sy + 15, 10, '#ffd94d', 800);
  // Left: mode + pitch + crowd.
  ctx.fillStyle = 'rgba(8,14,24,0.88)';
  roundRect(ctx, 14, 8, 204, 46, 10); ctx.fill();
  text(ctx, S.mode === 'cup' ? `MOMENTUM CUP · ${S.cupRound || ''}` : S.mode.toUpperCase(), 24, 23, 11, '#ffffff', 800, 'left');
  text(ctx, `${S.pitch.name} · ${S.pitch.weather} · ${S.pitch.crowd.toLocaleString('en-US')} fans`, 24, 39, 10, '#9fb4c8', 700, 'left');
  // Shot power bar while charging.
  if (S.shotPower > 0.05) {
    const pw = 220, px = (W - pw) / 2, py = 600;
    ctx.fillStyle = 'rgba(8,14,24,0.85)';
    roundRect(ctx, px - 10, py - 10, pw + 20, 34, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, px, py, pw, 14, 7); ctx.fill();
    const grad = ctx.createLinearGradient(px, 0, px + pw, 0);
    grad.addColorStop(0, '#22e07a'); grad.addColorStop(0.7, '#ffd94d'); grad.addColorStop(1, '#ff5a5a');
    ctx.fillStyle = grad;
    roundRect(ctx, px, py, pw * S.shotPower, 14, 7); ctx.fill();
    text(ctx, S.shotPower > 0.9 ? 'THUNDERBOLT!' : 'SHOT POWER', W / 2, py + 26, 10, '#ffffff', 800);
  }
  // Bottom hints.
  if (ui && ui.hints) {
    ctx.fillStyle = 'rgba(8,14,24,0.7)';
    roundRect(ctx, W / 2 - 330, H - 30, 660, 22, 8); ctx.fill();
    text(ctx, 'WASD / arrows — move    ·    SPACE / J — pass    ·    hold K / X — shoot (aim with mouse)    ·    SHIFT — sprint    ·    M — mute', W / 2, H - 19, 11, '#d7e5f2', 600);
  }
  // Medal popups.
  S.popups.forEach((pp, i) => {
    const a = pp.t < 0.3 ? pp.t / 0.3 : pp.t > 2.6 ? (3.2 - pp.t) / 0.6 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.fillStyle = 'rgba(20,16,4,0.92)';
    roundRect(ctx, 14, H - 66 - i * 36, 320, 30, 8); ctx.fill();
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 1.5; roundRect(ctx, 14, H - 66 - i * 36, 320, 30, 8); ctx.stroke();
    text(ctx, `★  ${pp.text}`, 26, H - 51 - i * 36, 12, '#ffd94d', 800, 'left');
    ctx.restore();
  });
  // Goal banner.
  if (S.banner && S.bannerT < 2.4) {
    const a = S.bannerT < 0.2 ? S.bannerT / 0.2 : S.bannerT > 1.9 ? (2.4 - S.bannerT) / 0.5 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    const scale = 1 + Math.max(0, 0.25 - S.bannerT * 0.4);
    ctx.translate(W / 2, 200);
    ctx.scale(scale, scale);
    ctx.font = '800 64px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(S.banner, 0, 0);
    ctx.fillStyle = S.banner.startsWith('CONCEDED') ? '#ff8a8a' : '#ffd94d';
    ctx.fillText(S.banner, 0, 0);
    ctx.restore();
  }
}

export function drawWeather(ctx, S) {
  if (S.pitch.rain) {
    ctx.strokeStyle = 'rgba(180,210,255,0.4)';
    ctx.lineWidth = 1;
    for (const d of S.rainDrops) {
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3, d.y + d.s * 2); ctx.stroke();
    }
  }
  if (S.pitch.snow) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const f of S.snowFlakes) { ctx.beginPath(); ctx.arc(f.x, f.y, f.s, 0, Math.PI * 2); ctx.fill(); }
  }
}

// Full match scene (no menus).
export function drawMatch(ctx, S, ui) {
  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  drawStadium(ctx, S);
  drawPitch(ctx, S);
  // Training targets.
  if (S.training) {
    for (const tg of S.training.targets) {
      const pulse = 1 + Math.sin(tg.t * 6) * 0.12;
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(tg.x, PITCH.y + PITCH.h / 2 + (tg.y - (PITCH.y + PITCH.h / 2)), tg.r * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,217,77,0.25)';
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * pulse, 0, Math.PI * 2); ctx.fill();
      text(ctx, `+${tg.pts}`, tg.x, tg.y, 13, '#ffd94d', 800);
    }
  }
  // Penalty aim marker.
  if (S.pen && S.pen.state === 'aim') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(S.pen.aimX, S.pen.aimY, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(S.pen.aimX - 20, S.pen.aimY); ctx.lineTo(S.pen.aimX + 20, S.pen.aimY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(S.pen.aimX, S.pen.aimY - 20); ctx.lineTo(S.pen.aimX, S.pen.aimY + 20); ctx.stroke();
    if (S.pen.power > 0.05) {
      ctx.fillStyle = 'rgba(8,14,24,0.85)';
      roundRect(ctx, W / 2 - 110, 620, 220, 20, 8); ctx.fill();
      ctx.fillStyle = '#ffd94d';
      roundRect(ctx, W / 2 - 100, 626, 200 * S.pen.power, 8, 4); ctx.fill();
    }
  }
  const sorted = [...S.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, S, p);
  drawBall(ctx, S);
  drawParticles(ctx, S);
  drawWeather(ctx, S);
  ctx.restore();
  drawHUD(ctx, S, ui);
}

// ---- menus ---------------------------------------------------------------
export function drawButton(ctx, x, y, w, h, label, opts = {}) {
  const hover = opts.hover;
  ctx.fillStyle = opts.color || (hover ? '#2fbf6e' : '#1d7a44');
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = opts.border || 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  text(ctx, label, x + w / 2, y + (opts.sub ? h / 2 - 7 : h / 2 + 1), opts.size || 17, opts.textColor || '#ffffff', 800);
  if (opts.sub) text(ctx, opts.sub, x + w / 2, y + h - 13, 11, '#cfe8d8', 600);
  return { x, y, w, h, id: opts.id };
}

export function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,12,20,0.82)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

export function drawTitleScreen(ctx, S, hoverId) {
  drawStadium(ctx, S);
  drawPitch(ctx, S);
  ctx.fillStyle = 'rgba(4,10,18,0.55)';
  ctx.fillRect(0, 0, W, H);
  // Title.
  ctx.save();
  ctx.translate(W / 2, 168);
  ctx.font = '800 84px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText('STREAK STRIKERS', 0, 0);
  const grad = ctx.createLinearGradient(-320, 0, 320, 0);
  grad.addColorStop(0, '#22e07a'); grad.addColorStop(0.5, '#eafff1'); grad.addColorStop(1, '#22e07a');
  ctx.fillStyle = grad;
  ctx.fillText('STREAK STRIKERS', 0, 0);
  ctx.restore();
  text(ctx, 'M O M E N T U M   C U P   S O C C E R', W / 2, 222, 20, '#ffd94d', 800);
  text(ctx, 'Chain passes to charge your goal — a 5-pass streak makes it worth 5×.', W / 2, 258, 17, '#ffffff', 700);
  text(ctx, '16 clubs  ·  4 modes  ·  40 medals  ·  6 pitches', W / 2, 284, 15, '#9fe8bd', 700);
  const btns = [];
  const bw = 300, bh = 58;
  MODES.forEach((m, i) => {
    const x = W / 2 - bw / 2, y = 322 + i * 70;
    btns.push(drawButton(ctx, x, y, bw, bh, m.name, { id: `mode-${m.id}`, hover: hoverId === `mode-${m.id}`, sub: m.desc, size: 18 }));
  });
  drawButton(ctx, W / 2 - 150, 612, 300, 40, `MEDALS  ·  ${S.career.medals.length} / 40 EARNED`, { id: 'medals', hover: hoverId === 'medals', color: '#3a2f10', size: 14 });
  text(ctx, 'Click a mode, or press 1–4.  M — mute.  Built for make.fun.', W / 2, 668, 12, '#8fa8c0', 600);
  return btns;
}

export function drawClubSelect(ctx, S, hoverId, title) {
  drawStadium(ctx, S);
  drawPitch(ctx, S);
  ctx.fillStyle = 'rgba(4,10,18,0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, title, W / 2, 64, 30, '#ffffff', 800);
  text(ctx, 'Pick your opponent — higher rating, tougher keeper, tighter defence.', W / 2, 96, 14, '#bcd2e8', 600);
  const btns = [];
  const cw = 272, ch = 62, gap = 16;
  CLUBS.forEach((c, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = W / 2 - (cw * 4 + gap * 3) / 2 + col * (cw + gap);
    const y = 132 + row * (ch + gap);
    ctx.fillStyle = 'rgba(8,14,24,0.9)';
    roundRect(ctx, x, y, cw, ch, 10); ctx.fill();
    ctx.strokeStyle = hoverId === `club-${i}` ? '#ffd94d' : c.color;
    ctx.lineWidth = hoverId === `club-${i}` ? 3 : 2;
    roundRect(ctx, x, y, cw, ch, 10); ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(x + 28, y + ch / 2, 15, 0, Math.PI * 2); ctx.fill();
    text(ctx, c.short, x + 28, y + ch / 2 + 1, 11, '#ffffff', 800);
    text(ctx, c.name, x + 52, y + 24, 15, '#ffffff', 800, 'left');
    text(ctx, `Rating ${c.rating}  ·  ${c.attack} ATT  ${c.defense} DEF`, x + 52, y + 44, 11, '#9fb4c8', 600, 'left');
    btns.push({ x, y, w: cw, h: ch, id: `club-${i}` });
  });
  btns.push(drawButton(ctx, W / 2 - 110, 648, 220, 40, '← BACK', { id: 'back', hover: hoverId === 'back', color: '#26303c', size: 14 }));
  return btns;
}

export function drawPitchSelect(ctx, S, hoverId, title) {
  drawStadium(ctx, S);
  drawPitch(ctx, S);
  ctx.fillStyle = 'rgba(4,10,18,0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, title, W / 2, 64, 30, '#ffffff', 800);
  text(ctx, 'Every pitch changes the ball: mud grips it, snow lets it slide, dust makes it bounce.', W / 2, 96, 14, '#bcd2e8', 600);
  const btns = [];
  const cw = 360, ch = 74, gap = 18;
  PITCHES.forEach((p, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = W / 2 - (cw * 3 + gap * 2) / 2 + col * (cw + gap);
    const y = 132 + row * (ch + gap);
    ctx.fillStyle = 'rgba(8,14,24,0.9)';
    roundRect(ctx, x, y, cw, ch, 10); ctx.fill();
    ctx.strokeStyle = hoverId === `pitch-${i}` ? '#ffd94d' : p.grass1;
    ctx.lineWidth = hoverId === `pitch-${i}` ? 3 : 2;
    roundRect(ctx, x, y, cw, ch, 10); ctx.stroke();
    ctx.fillStyle = p.grass1;
    roundRect(ctx, x + 14, y + 14, 46, 46, 8); ctx.fill();
    text(ctx, p.weather.split(' ')[0].toUpperCase().slice(0, 2), x + 37, y + 37, 15, '#ffffff', 800);
    text(ctx, p.name, x + 74, y + 26, 16, '#ffffff', 800, 'left');
    text(ctx, `${p.weather} · ${p.crowd.toLocaleString('en-US')} fans`, x + 74, y + 48, 12, '#9fb4c8', 600, 'left');
    btns.push({ x, y, w: cw, h: ch, id: `pitch-${i}` });
  });
  btns.push(drawButton(ctx, W / 2 - 110, 648, 220, 40, '← BACK', { id: 'back', hover: hoverId === 'back', color: '#26303c', size: 14 }));
  return btns;
}

export function drawMedalsScreen(ctx, S, hoverId) {
  drawStadium(ctx, S);
  drawPitch(ctx, S);
  ctx.fillStyle = 'rgba(4,10,18,0.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, `MEDALS  ·  ${S.career.medals.length} / 40`, W / 2, 52, 30, '#ffd94d', 800);
  const btns = [];
  const cw = 288, ch = 52, gap = 12;
  MEDALS.forEach((m, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 40 + col * (cw + gap), y = 92 + row * (ch + gap);
    const got = S.career.medals.includes(m.id);
    ctx.fillStyle = got ? 'rgba(40,32,4,0.95)' : 'rgba(8,14,24,0.85)';
    roundRect(ctx, x, y, cw, ch, 8); ctx.fill();
    ctx.strokeStyle = got ? '#ffd94d' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, cw, ch, 8); ctx.stroke();
    text(ctx, got ? '★' : '☆', x + 16, y + ch / 2, 16, got ? '#ffd94d' : '#5a6b7d', 800, 'left');
    text(ctx, got ? m.name : '???', x + 40, y + 18, 13, got ? '#ffffff' : '#7d8ea3', 800, 'left');
    text(ctx, got ? m.desc : 'Not earned yet', x + 40, y + 36, 10.5, got ? '#cfe0f2' : '#5a6b7d', 600, 'left');
  });
  btns.push(drawButton(ctx, W / 2 - 110, 664, 220, 40, '← BACK', { id: 'back', hover: hoverId === 'back', color: '#26303c', size: 14 }));
  return btns;
}

export function drawCupBracket(ctx, S, hoverId, cup) {
  drawStadium(ctx, S);
  drawPitch(ctx, S);
  ctx.fillStyle = 'rgba(4,10,18,0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'MOMENTUM CUP', W / 2, 64, 32, '#ffd94d', 800);
  text(ctx, 'Win three knockouts in a row to lift the cup. Lose once and you are out.', W / 2, 98, 14, '#bcd2e8', 600);
  const rounds = ['Quarter-final', 'Semi-final', 'Final'];
  const btns = [];
  rounds.forEach((r, i) => {
    const x = 120 + i * 360, y = 160;
    const done = cup.roundIndex > i;
    const current = cup.roundIndex === i;
    ctx.fillStyle = current ? 'rgba(40,32,4,0.95)' : 'rgba(8,14,24,0.9)';
    roundRect(ctx, x, y, 320, 190, 12); ctx.fill();
    ctx.strokeStyle = current ? '#ffd94d' : done ? '#22e07a' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, 320, 190, 12); ctx.stroke();
    text(ctx, r.toUpperCase(), x + 160, y + 30, 16, current ? '#ffd94d' : '#ffffff', 800);
    const opp = cup.opponents[i];
    if (opp) {
      ctx.fillStyle = opp.color;
      ctx.beginPath(); ctx.arc(x + 160, y + 84, 24, 0, Math.PI * 2); ctx.fill();
      text(ctx, opp.short, x + 160, y + 85, 13, '#ffffff', 800);
      text(ctx, opp.name, x + 160, y + 128, 16, '#ffffff', 800);
      text(ctx, `Rating ${opp.rating}`, x + 160, y + 152, 12, '#9fb4c8', 700);
    }
    text(ctx, done ? '✓ WON' : current ? 'NEXT' : '—', x + 160, y + 178, 13, done ? '#22e07a' : current ? '#ffd94d' : '#5a6b7d', 800);
  });
  if (cup.roundIndex < 3) {
    btns.push(drawButton(ctx, W / 2 - 180, 420, 360, 60, `PLAY ${rounds[cup.roundIndex].toUpperCase()}`, { id: 'cup-play', hover: hoverId === 'cup-play', size: 19 }));
  } else {
    text(ctx, '🏆  CUP CHAMPIONS — the Momentum Cup is yours!', W / 2, 440, 22, '#ffd94d', 800);
  }
  btns.push(drawButton(ctx, W / 2 - 110, 520, 220, 40, '← BACK', { id: 'back', hover: hoverId === 'back', color: '#26303c', size: 14 }));
  return btns;
}

export function drawOverlayCenter(ctx, lines, accent = '#ffffff') {
  drawPanel(ctx, W / 2 - 320, 170, 640, 300);
  lines.forEach((ln, i) => {
    text(ctx, ln.text, W / 2, 210 + i * 44, ln.size || 20, ln.color || accent, ln.weight || 700);
  });
}
