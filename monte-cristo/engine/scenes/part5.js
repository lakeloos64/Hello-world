// Part Five: the reckoning. Paris, 1838.
const C5 = '#0b090c';
Object.assign(PEOPLE, {
  bertuccio: { nose: 0.13, hook: 0.15, lip: 0.3, chin: 0.04, hair: 'curly', beard: 'stubble', mustache: 1, collar: 'plain' },
  judge: { nose: 0.13, hook: 0.1, lip: 0.2, chin: 0.0, hair: 'white', collar: 'robe', age: 0.8, hat: 'none' },
  turk: { nose: 0.14, hook: 0.2, lip: 0.3, chin: 0.03, hair: 'none', hat: 'turban', beard: 'full', collar: 'plain' },
  gendarme: { nose: 0.12, hook: 0.05, lip: 0.3, chin: 0.03, hair: 'short', mustache: 1, collar: 'military', hat: 'shako' },
  child: { nose: 0.06, hook: -0.1, lip: 0.45, chin: -0.03, hair: 'curly', collar: 'plain' },
  girl: { nose: 0.06, hook: -0.05, lip: 0.5, chin: -0.03, hair: 'long', collar: 'plain', fem: 1 },
  marquis: { nose: 0.14, hook: 0.15, lip: 0.15, chin: -0.03, hair: 'white', collar: 'cravat', age: 1 },
  marquise: { nose: 0.09, hook: 0.0, lip: 0.3, chin: -0.02, hair: 'bun', collar: 'lace', fem: 1, age: 1 },
  barrois: { nose: 0.12, hook: -0.05, lip: 0.2, chin: -0.04, hair: 'bald', collar: 'plain', age: 1 },
  villefort_mad: { nose: 0.15, hook: 0.45, lip: 0.12, chin: 0.04, hair: 'wild', collar: 'high', age: 0.6, gaunt: 0.5 },
  danglars_white: { nose: 0.1, hook: -0.05, lip: 0.35, chin: -0.05, hair: 'receding', collar: 'cravat', fat: 1, age: 0.6 },
});

// ------------------------------------------------------------ shared pieces
function fadeIn(t, t0, d = 0.6) { return smooth(clamp((t - t0) / d)); }
function turnFig(ctx, k, draw) {
  // turn a figure round: crossfade between facing right (k = 0) and facing left (k = 1)
  if (k <= 0.02) return draw(ctx, 1); if (k >= 0.98) return draw(ctx, -1);
  ghost(ctx, 1 - k, (h) => draw(h, 1)); ghost(ctx, k, (h) => draw(h, -1));
}
function digPose(t, amt = 1) {
  const ph = t * 3.2, s = Math.sin(ph);
  return pose({ lean: 0.32 + 0.14 * s * amt, head: 0.3, nua: 0.75 + 0.55 * s * amt, nfa: 0.5, fua: 0.9 + 0.5 * s * amt, ffa: 0.3 });
}
function dirtSpray(ctx, t, x, y, seed, a = 1) {
  const r = mulberry32(seed); ctx.save(); ctx.fillStyle = rgba('#2a1e14', 0.9 * a);
  for (let i = 0; i < 14; i++) {
    const per = 1 / 1.6, ph = ((t * 1.6 + r()) % 1), vx = (40 + r() * 120) * (r() < 0.5 ? -1 : 1), vy = -(180 + r() * 160);
    const k = ph * per * 1.4; const px = x + vx * k, py = y + vy * k + 600 * k * k;
    if (py > y + 10) continue; ctx.beginPath(); ctx.arc(px, py, 3 + r() * 4, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function babyBundle(ctx, x, y, s, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#e8dcc4'; ctx.beginPath(); ctx.ellipse(0, 0, 26, 14, -0.15, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d0b89a'; ctx.beginPath(); ctx.arc(-20, -4, 9, 0, TAU); ctx.fill();
  ctx.restore();
}
function railing(ctx, x0, x1, y, h, color, gap) {
  ctx.save(); ctx.fillStyle = color;
  ctx.fillRect(x0, y - h, x1 - x0, 6); ctx.fillRect(x0, y - 22, x1 - x0, 5);
  for (let x = x0; x <= x1; x += 22) {
    if (gap && x > gap[0] && x < gap[1]) continue;
    ctx.fillRect(x - 2.5, y - h - 6, 5, h + 6); ctx.beginPath(); ctx.moveTo(x - 6, y - h - 4); ctx.lineTo(x, y - h - 20); ctx.lineTo(x + 6, y - h - 4); ctx.fill();
  }
  ctx.restore();
}
function townHouse(ctx, x0, x1, base, color, lit, o = {}) {
  // a stone town house: two floors of tall windows; lit(row, col) gives each window's light (0..1)
  const w = x1 - x0, cols = o.cols || Math.max(3, Math.round(w / 170)), cw = w / cols;
  ctx.save(); ctx.fillStyle = color;
  ctx.fillRect(x0, base - 640, w, 640); ctx.fillRect(x0 - 18, base - 662, w + 36, 24);
  ctx.beginPath(); ctx.moveTo(x0 - 6, base - 662); ctx.lineTo(x0 + 50, base - 790); ctx.lineTo(x1 - 50, base - 790); ctx.lineTo(x1 + 6, base - 662); ctx.fill();
  for (let c = 0; c < cols; c += 2) ctx.fillRect(x0 + c * cw + cw / 2 - 26, base - 830, 52, 60);
  ctx.restore();
  const wins = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
    const wx = x0 + c * cw + cw / 2, wy = base - (r ? 330 : 610), ww = 74, wh = r ? 200 : 220;
    wins.push({ r, c, x: wx, y: wy, w: ww, h: wh });
    if (o.door !== undefined && r === 1 && c === o.door) continue;
    const L = lit(r, c);
    ctx.fillStyle = L > 0 ? rgba(mixc('#2a2a36', '#ffd08a', L)) : '#0c1018'; ctx.fillRect(wx - ww / 2, wy, ww, wh);
    if (L > 0) glow(ctx, wx, wy + wh / 2, 150, '#ffb860', 0.16 * L);
    ctx.fillStyle = color; ctx.fillRect(wx - 3, wy, 6, wh); ctx.fillRect(wx - ww / 2, wy + wh * 0.42, ww, 5); ctx.fillRect(wx - ww / 2 - 10, wy + wh, ww + 20, 10);
  }
  return wins;
}
function bareTree(ctx, x, y, h, seed, color) {
  const r = mulberry32(seed); ctx.save(); ctx.strokeStyle = color; ctx.lineCap = 'round';
  const br = (bx, by, len, ang, w, d) => {
    const x2 = bx + Math.sin(ang) * len, y2 = by - Math.cos(ang) * len;
    ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x2, y2); ctx.stroke();
    if (d > 0) { const n = 2 + (r() < 0.35 ? 1 : 0); for (let i = 0; i < n; i++) br(x2, y2, len * (0.64 + r() * 0.14), ang + (i - (n - 1) / 2) * 0.55 + (r() - 0.5) * 0.4, w * 0.64, d - 1); }
  };
  br(x, y, h * 0.34, (r() - 0.5) * 0.12, h * 0.045, 6);
  ctx.restore();
}
function mistBand(ctx, y, h, t, a, color = '#e8e0d8', speed = 8) {
  ctx.save(); ctx.globalAlpha = a;
  for (let i = 0; i < 6; i++) { const x = ((i * 420 + t * speed) % (W + 800)) - 400; const g = ctx.createRadialGradient(x, y, 0, x, y, 420); g.addColorStop(0, rgba(color, 0.8)); g.addColorStop(1, rgba(color, 0)); ctx.fillStyle = g; ctx.save(); ctx.translate(x, y); ctx.scale(1, h / 420); ctx.translate(-x, -y); ctx.fillRect(x - 420, y - 420, 840, 840); ctx.restore(); }
  ctx.restore();
}
function whiteFlash(ctx, t, t0, d = 0.7, a = 0.85) {
  const k = 1 - (t - t0) / d; if (t < t0 || k <= 0) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = rgba('#fff8ea', a * k * k); ctx.fillRect(0, 0, W, H); ctx.restore();
}
function shakeAt(ctx, t, t0, d = 0.6, amp = 14) {
  const k = 1 - (t - t0) / d; if (t < t0 || k <= 0) return;
  ctx.translate(Math.sin(t * 91) * amp * k, Math.cos(t * 77) * amp * k);
}

// ------------------------------------------------------------ Janina
function janinaFort(ctx, x, base, s, color, o = {}) {
  ctx.save(); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x - 560 * s, base + 4); ctx.quadraticCurveTo(x - 380 * s, base - 70 * s, x - 300 * s, base - 80 * s); ctx.lineTo(x + 380 * s, base - 85 * s); ctx.quadraticCurveTo(x + 500 * s, base - 50 * s, x + 600 * s, base + 4); ctx.closePath(); ctx.fill();
  const wy = base - 80 * s;
  ctx.fillRect(x - 300 * s, wy - 120 * s, 660 * s, 122 * s);
  for (let i = 0; i < 27; i++) ctx.fillRect(x - 300 * s + i * 24.6 * s, wy - 140 * s, 13 * s, 22 * s);
  for (const tx of [-300, 360]) { ctx.fillRect(x + tx * s - 44 * s, wy - 200 * s, 88 * s, 200 * s); for (let i = 0; i < 4; i++) ctx.fillRect(x + tx * s - 44 * s + i * 25 * s, wy - 218 * s, 13 * s, 20 * s); }
  ctx.beginPath(); ctx.ellipse(x + 30 * s, wy - 120 * s, 100 * s, 92 * s, 0, Math.PI, 0); ctx.fill();
  ctx.fillRect(x + 27 * s, wy - 246 * s, 6 * s, 40 * s);
  const mx = x + 210 * s; ctx.fillRect(mx - 13 * s, wy - 380 * s, 26 * s, 380 * s); ctx.fillRect(mx - 22 * s, wy - 310 * s, 44 * s, 10 * s);
  ctx.beginPath(); ctx.moveTo(mx - 14 * s, wy - 380 * s); ctx.lineTo(mx, wy - 450 * s); ctx.lineTo(mx + 14 * s, wy - 380 * s); ctx.fill();
  ctx.restore();
  cypress(ctx, x - 430 * s, base - 50 * s, 190 * s, color); cypress(ctx, x + 480 * s, base - 40 * s, 160 * s, color);
  if (o.windows) for (const [wx, wyy] of [[-200, -70], [-130, -70], [120, -70], [270, -70], [-300, -160], [360, -160]]) { ctx.fillStyle = rgba('#ffb860', o.windows); ctx.fillRect(x + wx * s - 5 * s, wy + wyy * s, 10 * s, 18 * s); }
}
SCENES.janina = (ctx, S) => {
  const t = S.t, name = S.at('name') ?? 14.7;
  const ali = wordAt(S, '0', 'Ali'), jan = wordAt(S, '0', 'Janina,'), betr = wordAt(S, '0', 'betrayed'), hand = wordAt(S, '0', 'handed'), sold = wordAt(S, '0', 'sold the'), fer = wordAt(S, 'name', 'Fernand.');
  beats(ctx, S, [
    [0, (g) => {
      // the fortress of Janina on its lake, at dusk
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [betr, 1.08, 980, 520]], true);
      vgrad(g, [[0, '#2a2246'], [0.55, '#b0605a'], [1, '#f2b070']], 0, 640);
      sun(g, 1520, 590, 60, '#ffd890', 0.8);
      ridge(g, 21, 560, 70, '#6a4a5a', { scale: 700 }); ridge(g, 22, 615, 46, '#4a3446', { scale: 500 });
      vgrad(g, [[0, '#c0785a'], [1, '#22182a']], 640, H + 10);
      g.save(); g.globalAlpha = 0.3; g.translate(0, 1280); g.scale(1, -1); janinaFort(g, 900, 640, 1.0, '#140c14'); g.restore();
      for (let i = 0; i < 22; i++) { const y = 660 + i * 18 + i * i * 0.6, x = 1520 + Math.sin(t * 1.3 + i) * 30; g.fillStyle = rgba('#ffd8a0', 0.25 * (1 - i / 22)); g.fillRect(x - 90 + i * 2, y, 180 - i * 4, 3); }
      janinaFort(g, 900, 640, 1.0, '#140c14', { windows: 0.8 });
      const a1 = fadeIn(t, ali - 0.1), a2 = fadeIn(t, jan - 0.1);
      if (a1 > 0) { g.save(); g.globalAlpha = a1; cameo(g, 330, 330, 210, 270, 'ali', { bg: 'eastern' }); g.restore(); text(g, 'Ali Pasha', 330, 520, { fam: 'Cinzel', size: 34, color: '#f6e2b8', alpha: a1, shadow: 'rgba(0,0,0,0.7)' }); }
      text(g, 'Janina', 900, 820, { fam: 'Cinzel', size: 52, ls: 14, color: '#f6e2b8', alpha: a2 * 0.9, shadow: 'rgba(0,0,0,0.7)' });
      g.restore();
    }],
    [betr - 0.6, (g) => {
      // night: the officer opens the gate to the Turks
      g.save(); camKeys(g, t, [[betr - 0.6, 1.06, 900, 560], [sold, 1.0, 960, 540]], true);
      vgrad(g, [[0, '#05060c'], [0.7, '#1a0e12'], [1, '#3a160c']], 0, H);
      glow(g, 760, 380, 800, '#ff6a2a', 0.4 + 0.1 * noise1(t * 5));
      smokePuffs(g, 700, 260, t, 5, 7, 300, 0.35, '#3a2a26');
      g.fillStyle = '#3a2016'; g.fillRect(-20, 250, W + 40, 700); for (let i = 0; i < 40; i++) g.fillRect(i * 50, 226, 30, 26);
      g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(stoneTexture('janwall', 960, 540, [200, 170, 150], 15, true), -20, 230, W + 40, 720); g.restore();
      radial(g, 760, 700, 900, [[0, '#ff8a3a', 0.35], [1, '#000000', 0]], 'lighter');
      const op = smooth(clamp((t - betr + 0.2) / (hand - betr + 0.5)));
      g.save(); g.beginPath(); archPath(g, 760, 470, 300, 470); g.clip();
      vgrad(g, [[0, '#ffb050'], [1, '#ff6a20']], 470, 940); bigFire(g, 760, 950, 280, 300, t, 9, 0.9);
      g.fillStyle = '#140a08'; const lw = 150 * (1 - op); g.fillRect(610, 470, lw, 470); g.fillRect(910 - lw, 470, lw, 470);
      g.restore();
      g.strokeStyle = '#1a0c08'; g.lineWidth = 22; g.beginPath(); archPath(g, 760, 470, 300, 470); g.stroke();
      g.fillStyle = '#120806'; g.fillRect(-20, 940, W + 40, 200);
      for (let i = 0; i < 7; i++) {
        const x = 1500 + i * 150 - 260 * Math.max(0, t - betr + 0.3); if (x > 2060) continue;
        const a = clamp((x - 700) / 160); if (a <= 0) continue;
        ghost(g, a, (h) => figure(h, x, 945, 380, { who: 'turk', outfit: 'soldier', color: '#050304', dir: -1, pose: walkPose(t * 5.5 + i * 0.7, 0.7), prop: 'musket', rim: { dx: -2, dy: -1, color: '#ff9a4a', a: 0.5 }, t }));
      }
      figure(g, 520, 945, 400, { who: 'fernand', outfit: 'soldier', hat: 'bicorne', color: '#050304', dir: 1, pose: pose({ nua: 1.9, nfa: 0.3, fua: 0.9 + 0.5 * Math.sin(t * 5), ffa: 0.6 }), prop: 'lantern', rim: { dx: 2, dy: -1, color: '#ff9a4a', a: 0.6 }, t });
      g.restore();
    }],
    [sold - 0.5, (g) => {
      // a market: the officer takes the money; the pasha's wife and daughter are led away
      g.save(); camKeys(g, t, [[sold - 0.5, 1.0, 960, 540], [name - 0.5, 1.06, 900, 560]], true);
      vgrad(g, [[0, '#d89058'], [1, '#f6d6a0']], 0, 720);
      g.fillStyle = '#5a3a2a'; g.fillRect(-20, 180, W + 40, 540);
      for (let i = 0; i < 6; i++) { g.save(); g.fillStyle = '#f0c890'; g.beginPath(); archPath(g, 170 + i * 320, 300, 220, 420); g.fill(); g.restore(); }
      g.fillStyle = '#3a2418'; g.fillRect(-20, 720, W + 40, 400);
      const ink = '#24140e', pay = smooth(clamp((t - sold - 0.1) / 1.0)), M = [1040, 690];
      const PF = pose({}); armsTo(900, 960, 440, PF, 1, [lerp(930, M[0] - 8, pay), lerp(830, M[1], pay)], null);
      figure(g, 900, 960, 440, { who: 'fernand', outfit: 'soldier', hat: 'bicorne', color: ink, dir: 1, pose: PF, t });
      const PM = pose({ lean: 0.06 }); armsTo(1180, 960, 430, PM, -1, [M[0] + 8, M[1] + 2], null);
      figure(g, 1180, 960, 430, { who: 'turk', outfit: 'robe', color: ink, dir: -1, pose: PM, t });
      g.fillStyle = '#6a4a2a'; g.beginPath(); g.ellipse(M[0], M[1] + 22, 20, 24, 0, 0, TAU); g.fill(); g.fillRect(M[0] - 6, M[1], 12, 8);
      const k = Math.max(0, t - sold + 0.5), gx = 560 - 55 * k, mx = gx + 170, cx = gx + 290;
      const gd = figure(g, gx, 960, 420, { who: 'turk', outfit: 'soldier', color: ink, dir: -1, pose: walkPose(t * 3.6, 0.45), prop: 'musket', t });
      const mo = figure(g, mx, 960, 380, { who: 'lady', outfit: 'dress', hat: 'veil', color: ink, dir: -1, pose: mixPose(walkPose(t * 3.6 + 1, 0.35), pose({ nua: 0.7, nfa: 0.5, fua: 0.7, ffa: 0.5, head: 0.2 }), 0.7), t });
      figure(g, cx, 960, 230, { who: 'girl', outfit: 'dress', color: ink, dir: -1, pose: mixPose(walkPose(t * 4.6, 0.5), pose({ nua: 1.2, nfa: 0.2 }), 0.5), t });
      g.save(); g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.moveTo(gd.farHand[0], gd.farHand[1]); g.quadraticCurveTo((gd.farHand[0] + mo.nearHand[0]) / 2, Math.max(gd.farHand[1], mo.nearHand[1]) + 30, mo.nearHand[0], mo.nearHand[1]); g.stroke(); g.restore();
      g.restore();
    }],
    [name - 0.5, (g) => {
      // the officer's name, then and now
      radial(g, 720, 420, 1100, [[0, '#5a1a14'], [0.6, '#1c0806'], [1, '#050202']]);
      paperTex(g, 0.06);
      const o = smooth(clamp((t - fer - 0.6) / 0.9));
      g.save(); g.globalAlpha = 1 - o; profile(g, 700, 400, 270, 'fernand', '#0a0505'); g.restore();
      if (o > 0) { g.save(); g.globalAlpha = o; profile(g, 700, 400, 270, 'fernand_old', '#0a0505'); g.restore(); }
      text(g, 'Fernand', 1340, 540, { fam: 'Cinzel', size: 96, ls: 10, color: '#e0b860', alpha: fadeIn(t, fer - 0.2), shadow: 'rgba(0,0,0,0.8)', blur: 14 });
      text(g, 'now the Count de Morcerf', 1340, 615, { size: 42, style: 'italic', color: '#f0dcb0', alpha: o });
    }],
  ], 0.6);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ the House of Peers
function peersHall(ctx, t, o = {}) {
  radial(ctx, 960, 260, 1500, [[0, '#4a3a2a'], [0.6, '#1c140e'], [1, '#060404']]);
  paperTex(ctx, 0.05);
  const r = mulberry32(5), rise = o.rise || 0, turn = o.turn || 0;
  for (let row = 0; row < 4; row++) {
    const sc = 0.8 + row * 0.18, y = 470 + row * 90, col = rgba(mixc('#2a1e16', '#0b0807', row / 3));
    ctx.fillStyle = col;
    const n = Math.ceil(W / (92 * sc)) + 1;
    for (let i = 0; i < n; i++) {
      const x = -30 + i * 92 * sc + (row % 2) * 40 + r() * 12, up = rise * (0.6 + 0.8 * r()) * 14 * sc, tx = turn * (r() - 0.3) * 8;
      if (o.gapX && Math.abs(x - o.gapX[0]) < o.gapX[1]) continue;
      ctx.beginPath(); ctx.ellipse(x, y + 26 * sc - up, 30 * sc, 22 * sc, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.arc(x + tx, y - 6 * sc - up, 14 * sc, 0, TAU); ctx.fill();
    }
    ctx.fillRect(-20, y + 24 * sc, W + 40, 30 * sc);
  }
}
function presidentDesk(g, t, hit) {
  g.save(); g.beginPath(); g.rect(-100, -100, W + 200, 512); g.clip();
  figure(g, 960, 560, 300, { who: 'judge', outfit: 'robe', hat: 'none', color: '#100a08', dir: 1, pose: pose({ sit: 1, nua: 0.6 + 1.6 * hit, nfa: 1.0 - 0.6 * hit }), t });
  g.restore();
  g.fillStyle = '#120b08'; g.fillRect(740, 420, 440, 150); g.fillRect(700, 402, 520, 22);
  g.strokeStyle = rgba('#3a2a1c', 0.6); g.lineWidth = 3;
  for (let i = 0; i < 4; i++) g.strokeRect(760 + i * 102, 440, 86, 110);
}
SCENES.chamber = (ctx, S) => {
  const t = S.t, ts = S.at('testify') ?? 8.2, gu = S.at('guilty') ?? 17.4;
  const house = wordAt(S, '0', 'House'), veiled = wordAt(S, '0', 'veiled'), soldW = wordAt(S, 'testify', 'sold'), here = wordAt(S, 'testify', 'Here'), leaves = wordAt(S, 'guilty', 'leaves');
  const gasp = ts + 6.0;
  beats(ctx, S, [
    [0, (g) => {
      // the story in the papers
      radial(g, 960, 540, 1200, [[0, '#3a2c20'], [1, '#080604']]);
      const k = E.out(clamp((t - 0.2) / 1.2));
      g.save(); g.translate(960, 540); g.rotate((1 - k) * 5.5); g.scale(0.15 + 0.85 * k, 0.15 + 0.85 * k);
      g.drawImage(parchment('paper5', 1100, 720, 57, { base: '#ece2cc' }), -550, -360);
      text(g, 'PARIS  ·  1838', 0, -290, { fam: 'Cinzel', size: 34, ls: 10, color: '#3a2a1a' });
      g.fillStyle = '#3a2a1a'; g.fillRect(-500, -270, 1000, 4); g.fillRect(-500, -255, 1000, 1.5);
      text(g, 'THE BETRAYAL AT JANINA', 0, -170, { fam: 'IM Fell English', size: 74, color: '#1e140c' });
      text(g, 'A French officer sold the fortress,', 0, -100, { size: 38, style: 'italic', color: '#3a2a1a' });
      text(g, 'and the pasha’s wife and daughter', 0, -56, { size: 38, style: 'italic', color: '#3a2a1a' });
      for (let c = 0; c < 3; c++) for (let l = 0; l < 9; l++) { g.fillStyle = rgba('#5a4a3a', 0.35); g.fillRect(-490 + c * 335, 10 + l * 30, 300 - (l * 37) % 70, 9); }
      g.restore();
    }],
    [house - 0.6, (g) => {
      // the inquiry: Fernand at the tribune; a veiled woman comes in
      g.save(); camKeys(g, t, [[house - 0.6, 1.0, 960, 540], [ts - 0.4, 1.06, 820, 560]], true);
      peersHall(g, t);
      presidentDesk(g, t, 0);
      g.fillStyle = '#0b0807'; g.fillRect(-20, 930, W + 40, 200);
      const op = smooth(clamp((t - veiled + 0.8) / 0.6)); door(g, 110, 400, 220, 540, op, '#f0e0c0', {});
      figure(g, 1240, 940, 450, { who: 'fernand_old', outfit: 'soldier', color: C5, dir: -1, pose: pose({ nua: 0.4, nfa: 1.2, head: 0.05 }), rim: { dx: -2, dy: -1, color: '#ffd8a0', a: 0.4 }, t });
      g.fillStyle = '#140c08'; g.fillRect(1090, 700, 120, 240); g.fillRect(1070, 690, 160, 18);
      const ent = clamp((t - veiled + 0.3) / 2.2);
      if (op > 0.3) figure(g, lerp(220, 620, E.out(ent)), 940, 400, { who: 'haydee', outfit: 'dress', hat: 'veil', color: C5, dir: 1, pose: ent < 1 ? walkPose(t * 4.2, 0.4) : pose({ nua: 0.2, nfa: 0.9, fua: 0.15, ffa: 1.0 }), t });
      g.restore();
    }],
    [ts - 0.4, (g) => {
      // Haydée speaks
      g.save(); camKeys(g, t, [[ts - 0.4, 1.0, 960, 540], [gu - 0.4, 1.08, 960, 520]], true);
      g.save(); g.translate(960, 300); g.scale(1.35, 1.35); g.translate(-960, -300); peersHall(g, t, { rise: smooth(clamp((t - gasp + 0.2) / 0.5)), gapX: [960, 0] }); g.restore();
      g.fillStyle = rgba('#000000', 0.35); g.fillRect(-20, -20, W + 40, H + 40);
      const pt = win(t, soldW - 0.3, here - 0.2, 0.3, 0.3), paper = fadeIn(t, here - 0.2, 0.4);
      const PH = pose({ head: -0.05 });
      if (paper > 0) Object.assign(PH, { nua: 2.2 * paper, nfa: 0.25 });
      else Object.assign(PH, { nua: 0.25 + 1.45 * pt, nfa: 0.05 + 0.7 * (1 - pt), fua: 0.15, ffa: 1.0 });
      figure(g, 560, 1020, 620, { who: 'haydee', outfit: 'dress', color: C5, dir: 1, pose: PH, prop: paper > 0.5 ? 'letter' : null, rim: { dx: 3, dy: -2, color: '#ffe0b0', a: 0.6 }, t });
      const rec = smooth(clamp((t - soldW) / 0.6));
      figure(g, 1330, 1020, 640, { who: 'fernand_old', outfit: 'soldier', color: C5, dir: -1, pose: pose({ lean: -0.1 * rec, head: -0.1 * rec + 0.2 * fadeIn(t, here + 0.5, 1.0), nua: 0.3 + 0.4 * rec, nfa: 1.4 * rec }), rim: { dx: -3, dy: -2, color: '#ffe0b0', a: 0.5 }, t });
      g.restore();
    }],
    [gu - 0.4, (g) => {
      // guilty: he walks out
      g.save(); camKeys(g, t, [[gu - 0.4, 1.0, 960, 540], [S.dur, 1.04, 900, 540]], true);
      peersHall(g, t, { turn: fadeIn(t, leaves, 0.8) });
      const hit = Math.max(0, Math.sin(clamp((t - gu + 0.3) / 0.5) * Math.PI));
      presidentDesk(g, t, hit);
      g.fillStyle = '#0b0807'; g.fillRect(-20, 930, W + 40, 200);
      const go = clamp((t - leaves + 1.0) / 3.2), op = 1 - smooth(clamp((t - leaves - 2.4) / 0.6));
      door(g, 110, 400, 220, 540, op, '#f0e0c0', {});
      if (go < 0.98) figure(g, lerp(1100, 200, E.inOut(go)), 940, 450, { who: 'fernand_old', outfit: 'soldier', color: C5, dir: go > 0 ? -1 : 1, pose: go > 0 ? mixPose(walkPose(t * 4, 0.5), pose({ head: 0.45 }), 0.4) : pose({ head: 0.4 }), t });
      g.fillStyle = '#140c08'; g.fillRect(1090, 700, 120, 240); g.fillRect(1070, 690, 160, 18);
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ the Opera
function operaHall(ctx, t, react = 0) {
  radial(ctx, 960, 380, 1400, [[0, '#6a2a1e'], [0.6, '#2a0e0a'], [1, '#080303']]);
  const r = mulberry32(12);
  for (let tier = 0; tier < 3; tier++) {
    const y = 120 + tier * 300;
    ctx.fillStyle = '#1a0806'; ctx.fillRect(-20, y, W + 40, 230);
    for (let i = 0; i < 8; i++) {
      const x = -80 + i * 280;
      for (let s2 = 0; s2 < 2; s2++) { const hx = x + 100 + s2 * 90 + react * (960 - x) * 0.012, hy = y + 150; ctx.fillStyle = '#0a0302'; ctx.beginPath(); ctx.ellipse(hx, hy + 30, 34, 24, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.arc(hx, hy - 4 - react * 6 * r(), 15, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#4a2c14'; ctx.fillRect(x, y - 20, 28, 260);
      ctx.fillStyle = '#b08a40'; ctx.fillRect(x, y + 180, 280, 30); ctx.fillStyle = '#7a5a24'; for (let d = 0; d < 9; d++) { ctx.beginPath(); ctx.arc(x + 20 + d * 30, y + 195, 6, 0, TAU); ctx.fill(); }
    }
  }
}
SCENES.opera = (ctx, S) => {
  const t = S.t, ch = S.at('ch') ?? 0.6, glove = ch + 6.4, gasp = ch + 6.8;
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 540], [3.2, 1.12, 960, 560], [glove, 1.16, 980, 560], [S.dur, 1.2, 980, 560]], true);
  operaHall(ctx, t, smooth(clamp((t - gasp) / 0.6)));
  // the Count's box, close in front
  ctx.fillStyle = '#2a0806'; ctx.fillRect(480, 230, 1060, 560);
  glow(ctx, 1150, 520, 500, '#ff9a60', 0.18);
  const ent = clamp((t - 2.2) / 2.0), stand = smooth(clamp((t - 4.2) / 0.8));
  const throwK = clamp((t - glove + 0.8) / 0.8), arm = throwK < 0.6 ? lerp(0.3, 2.4, smooth(throwK / 0.6)) : lerp(2.4, 1.0, smooth((throwK - 0.6) / 0.4));
  figure(ctx, lerp(380, 760, E.out(ent)) - 120, 1010, 520, { who: 'gent', outfit: 'coat', color: C5, dir: 1, pose: ent < 1 ? walkPose(t * 4, 0.4) : pose({}), t });
  const al = figure(ctx, lerp(420, 860, E.out(ent)), 1010, 540, { who: 'albert', outfit: 'coat', color: C5, dir: 1, pose: ent < 1 ? walkPose(t * 4.2, 0.45) : pose({ nua: arm, nfa: 0.25, lean: 0.06 * throwK }), rim: { dx: 2, dy: -1, color: '#ffb080', a: 0.5 }, t });
  figure(ctx, 1240, 1010, 560, { who: 'count', outfit: 'coat', color: C5, dir: -1, pose: mixPose(pose({ sit: 1, nua: 0.5, nfa: 1.0 }), pose({ head: 0.05, nua: 0.1 }), stand), rim: { dx: -2, dy: -1, color: '#ffb080', a: 0.5 }, t });
  // the glove
  if (t > glove - 0.2) {
    const k = clamp((t - glove + 0.2) / 0.45), x0 = al.nearHand[0], y0 = al.nearHand[1], x = lerp(x0, 1130, k), y = lerp(y0, 770, k) - Math.sin(k * Math.PI) * 60;
    ctx.save(); ctx.translate(x, y); ctx.rotate(k * 7); ctx.fillStyle = '#ece0c8'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 10, 0, 0, TAU); ctx.fill(); for (let f = 0; f < 4; f++) ctx.fillRect(10, -8 + f * 4.5, 14 - f, 3.5); ctx.restore();
  }
  // the gilded front of the box, and its curtain
  ctx.fillStyle = '#c09a4a'; ctx.fillRect(440, 780, 1140, 60); ctx.fillStyle = '#8a6a2a'; for (let d = 0; d < 28; d++) { ctx.beginPath(); ctx.arc(470 + d * 40, 810, 9, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#2a0a08'; ctx.fillRect(440, 840, 1140, 260);
  ctx.fillStyle = '#c09a4a'; ctx.fillRect(420, 200, 60, 900); ctx.fillRect(1540, 200, 60, 900);
  ctx.fillStyle = '#7a1414'; ctx.beginPath(); ctx.moveTo(420, 190); ctx.lineTo(1600, 190); ctx.lineTo(1600, 260); for (let i = 0; i <= 6; i++) { const x = 1600 - i * 197; ctx.quadraticCurveTo(x - 98, 330, x - 197, 260); } ctx.closePath(); ctx.fill();
  ctx.restore();
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ the plea (an animated peak)
SCENES.plea = (ctx, S) => {
  const t = S.t, ed = S.at('edmond') ?? 5.3, nm = S.at('name') ?? 8.3, hus = S.at('husband') ?? 12.4, no = S.at('no') ?? 18.5, live = S.at('live') ?? 24.5, dec = S.at('decide') ?? 27.5;
  const fourteen = wordAt(S, 'husband', 'Fourteen'), swear = wordAt(S, 'no', 'swear'), kill = wordAt(S, 'decide', 'kill');
  beats(ctx, S, [
    [0, (g) => {
      // night: a veiled woman at the Count's door
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [4.4, 1.08, 1000, 560]], true);
      vgrad(g, [[0, '#04060c'], [1, '#18202e']], 0, H); stars(g, 9, 60, t, 420, 0.5); moon(g, 1650, 240, 36, 0.8);
      const wins = townHouse(g, 260, 1660, 900, '#0b0c12', (r, c) => (r === 0 && (c === 2 || c === 5)) ? 0.85 : (r === 1 && c === 6 ? 0.5 : 0), { cols: 8, door: 4 });
      const dw = wins.find(w => w.r === 1 && w.c === 4), op = smooth(clamp((t - 3.0) / 0.5));
      door(g, dw.x - 55, 900 - 300, 110, 300, op, '#ffd9a0', {});
      g.fillStyle = '#07080c'; g.fillRect(-20, 900, W + 40, 200);
      railing(g, 260, 1660, 900, 90, '#05060a', [dw.x - 80, dw.x + 80]);
      streetLamp(g, 140, 905, 0.9, t, '#05060a', 1);
      const k = clamp((t - 0.3) / 2.9), x = lerp(-60, dw.x, E.inOut(k)), a = 1 - smooth(clamp((t - 3.4) / 0.6));
      ghost(g, a, (h) => figure(h, x, 900, 300, { who: 'mercedes_old', outfit: 'cloak', hat: 'veil', color: '#020205', dir: 1, pose: walkPose(t * 4.2, 0.45), t }));
      g.restore();
    }],
    [4.4, (g) => {
      // inside: the Count at the fire; she says his old name
      g.save(); camKeys(g, t, [[4.4, 1.0, 960, 540], [nm, 1.0, 960, 540], [nm + 2.8, 1.18, 1180, 520]], true);
      salon(g, t, { windows: [330], night: true, warm: 0.85, lx: 1500, chandelier: false });
      fireplace(g, 1560, 900, 300, 250, t);
      const veil = win(t, ed - 0.7, ed + 0.3, 0.35, 0.35);
      const PM = pose({ head: -0.05, nua: 0.45, nfa: 2.0, fua: 0.4, ffa: 2.0 });
      if (veil > 0.02) armsTo(520, 900, 400, PM, 1, lerp2([600, 660], headAt(520, 900, 400, PM, 1, 0, 1.5, -2.0), veil), lerp2([590, 670], headAt(520, 900, 400, PM, 1, 0, -2.5, -2.5), veil));
      figure(g, 520, 900, 400, { who: 'mercedes_old', outfit: 'dress', color: C5, dir: 1, pose: PM, rim: { dx: 2, dy: -1, color: '#ffb070', a: 0.5 }, t });
      const turn = smooth(clamp((t - nm - 1.0) / 0.7));
      const cDraw = (h, d) => figure(h, 1260, 900, 440, { who: 'count', outfit: 'coat', color: C5, dir: d, pose: pose({ head: d > 0 ? 0.25 : 0.05, nua: 0.1, nfa: 0.3 }), rim: { dx: 3 * d, dy: -1, color: '#ffb060', a: 0.7 }, t });
      turnFig(g, turn, cDraw);
      const mem = win(t, nm + 0.4, nm + 3.0, 0.6, 0.8) * 0.4;
      ghost(g, mem, (h) => figure(h, 1265, 900, 420, { who: 'edmond', outfit: 'sailor', color: '#3a2a1a', dir: -1, pose: pose({}), t }));
      g.restore();
    }],
    [hus - 0.4, (g) => {
      // face to face
      g.save(); camKeys(g, t, [[hus - 0.4, 1.0, 960, 540], [no - 0.4, 1.05, 960, 540]], true);
      salon(g, t, { windows: [330], night: true, warm: 0.8, lx: 1500, chandelier: false });
      const bars = win(t, fourteen - 0.2, no - 0.2, 0.6, 0.8);
      if (bars > 0) { g.save(); g.globalAlpha = bars; g.fillStyle = rgba('#d8e4f0', 0.25); g.fillRect(860, 180, 620, 560); g.fillStyle = rgba('#05060a', 0.75); for (let i = 0; i < 6; i++) g.fillRect(900 + i * 100, 180, 26, 560); g.fillRect(860, 430, 620, 22); g.restore(); }
      glow(g, 1700, 700, 700, '#ff9a40', 0.3);
      figure(g, 690, 1000, 560, { who: 'mercedes_old', outfit: 'dress', color: C5, dir: 1, pose: pose({ head: -0.1, nua: 0.45, nfa: 2.0, fua: 0.4, ffa: 2.05 }), rim: { dx: 2, dy: -2, color: '#ffc080', a: 0.5 }, t });
      figure(g, 1230, 1000, 600, { who: 'count', outfit: 'coat', color: C5, dir: -1, pose: pose({ head: 0.05 + 0.1 * bars, nua: 0.08, nfa: 0.7, fua: 0.05, ffa: 0.2 }), rim: { dx: -3, dy: -2, color: '#ffc080', a: 0.7 }, t });
      g.restore();
    }],
    [no - 0.3, (g) => {
      // she falls to her knees; he lifts her up
      g.save(); camKeys(g, t, [[no - 0.3, 1.0, 960, 540], [live, 1.06, 980, 560], [dec - 0.4, 1.1, 980, 560]], true);
      salon(g, t, { windows: [330], night: true, warm: 0.8, lx: 1500, chandelier: false });
      glow(g, 1700, 700, 700, '#ff9a40', 0.3);
      const kn = smooth(clamp((t - swear + 0.2) / 0.8)) * (1 - smooth(clamp((t - live - 0.9) / 1.2)));
      const take = smooth(clamp((t - live + 0.3) / 0.8));
      const cx = lerp(1230, 1080, take), mx = lerp(690, 800, smooth(clamp((t - no) / 1.2)));
      const PM = pose({ kneel: kn, head: -0.25 * kn - 0.05 });
      const PC = pose({ head: 0.05 + 0.28 * kn, lean: 0.08 * take });
      if (take > 0.02) {
        const M = [lerp(mx + 120, (mx + cx) / 2, take), lerp(lerp(700, 760, kn), 700, 1 - kn)];
        armsTo(mx, 1000, 560, PM, 1, [M[0] - 8, M[1]], [M[0] - 14, M[1] + 8]);
        armsTo(cx, 1000, 600, PC, -1, [M[0] + 8, M[1] - 2], [M[0] + 14, M[1] + 6]);
      } else Object.assign(PM, { nua: 0.45 + 0.8 * kn, nfa: 2.0 - 1.4 * kn, fua: 0.4 + 0.75 * kn, ffa: 2.0 - 1.3 * kn });
      figure(g, mx, 1000, 560, { who: 'mercedes_old', outfit: 'dress', color: C5, dir: 1, pose: PM, rim: { dx: 2, dy: -2, color: '#ffc080', a: 0.5 }, t });
      figure(g, cx, 1000, 600, { who: 'count', outfit: 'coat', color: C5, dir: -1, pose: PC, rim: { dx: -3, dy: -2, color: '#ffc080', a: 0.7 }, t });
      g.restore();
    }],
    [dec - 0.5, (g) => {
      // alone, he writes through the night; the candle goes out at dawn
      g.save(); camKeys(g, t, [[dec - 0.5, 1.0, 960, 540], [S.dur, 1.08, 900, 540]], true);
      const dawn = smooth(clamp((t - dec) / (S.dur - dec)));
      radial(g, 820, 560, 1300, [[0, mixc('#3a2c1e', '#4a4a58', dawn)], [0.6, '#141010'], [1, '#040304']]);
      archWindow(g, 760, 170, 320, 560, (h) => { vgrad(h, [[0, mixc('#060a16', '#5a6a90', dawn)], [1, mixc('#141c30', '#f0c0a0', dawn)]], 170, 730); stars(h, 3, 30, t, 600, 0.6 * (1 - dawn)); roofline(h, 12, 730, 20, 120, '#05060a', 600, 920); }, { color: C5, frame: 18 });
      desk(g, 520, 1120, 770);
      const out = clamp((t - kill + 0.2) / 0.5);
      if (out < 1) candle(g, 880, 770, 1.3, t, 1 - out, 4);
      else { g.fillStyle = '#e8dcc0'; g.fillRect(874, 736, 12, 34); }
      if (t > kill - 0.2) for (let i = 0; i < 6; i++) { const k = (t - kill + 0.2) * 0.6 - i * 0.12; if (k < 0 || k > 1) continue; g.fillStyle = rgba('#c8c0b8', 0.25 * (1 - k)); g.beginPath(); g.arc(880 + Math.sin(k * 6 + i) * 14, 730 - k * 200, 8 + k * 26, 0, TAU); g.fill(); }
      g.fillStyle = '#efe4cc'; g.fillRect(960, 760, 120, 10);
      chairSide(g, 1215, 1000, 1, C5, -1);
      const P = pose({ sit: 1, lean: 0.22, head: 0.3 });
      armsTo(1200, 1000, 440, P, -1, [1030 + 18 * Math.sin(t * 2.6), 762 + 3 * Math.sin(t * 5.2)], [1090, 768]);
      const h = figure(g, 1200, 1000, 440, { who: 'count', outfit: 'coat', color: C5, dir: -1, pose: P, rim: { dx: -2, dy: -1, color: rgba(mixc('#ffb060', '#c8d4f0', dawn)), a: 0.6 }, t });
      quill(g, h.nearHand[0] - 2, h.nearHand[1] + 2, 0.42, -0.7, C5);
      g.restore();
    }],
  ], 0.7);
  vignette(ctx, 0.5);
};
function lerp2(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; }

// ------------------------------------------------------------ the duel at dawn
SCENES.duel = (ctx, S) => {
  const t = S.t, sorry = S.at('sorry') ?? 12.9;
  const arrives = wordAt(S, '0', 'arrives'), steps = wordAt(S, '0', 'steps'), apol = wordAt(S, '0', 'apologizes.');
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 540], [steps, 1.05, 960, 560], [sorry, 1.16, 980, 560], [S.dur, 1.2, 980, 560]], true);
  vgrad(ctx, [[0, '#6a7a92'], [0.6, '#d0b8aa'], [1, '#f0d6bc']], 0, 860);
  sun(ctx, 1380, 650, 70, '#fff0d0', 0.45);
  ridge(ctx, 31, 760, 40, '#8a8e9a', { scale: 260 });
  for (const [x, h, s] of [[520, 420, 3], [760, 380, 4], [1160, 400, 5], [1450, 360, 6]]) bareTree(ctx, x, 800, h, s, '#7a7a86');
  mistBand(ctx, 790, 70, t, 0.5);
  vgrad(ctx, [[0, '#5a524c'], [1, '#1c1816']], 840, H + 10);
  for (const [x, h, s] of [[110, 900, 7], [330, 760, 8], [1700, 820, 9], [1880, 900, 10]]) bareTree(ctx, x, 980, h, s, '#1a1618');
  carriage(ctx, 230, 860, 0.55, t, { dir: 1, horses: 1, color: '#3a3438' });
  carriage(ctx, 1640, 862, 0.55, t, { dir: -1, horses: 1, color: '#3a3438' });
  // the pistol case
  ctx.fillStyle = '#1a1416'; ctx.fillRect(930, 860, 8, 100); ctx.fillRect(982, 860, 8, 100); ctx.fillRect(900, 846, 120, 18);
  ctx.fillStyle = '#2a1e1a'; ctx.fillRect(904, 820, 112, 26); ctx.strokeStyle = '#c8b090'; ctx.lineWidth = 2; ctx.strokeRect(914, 826, 40, 12); ctx.strokeRect(964, 826, 40, 12);
  const ink = '#141014', rim = (d) => ({ dx: 2 * d, dy: -2, color: '#ffe8d0', a: 0.4 });
  const gasp = smooth(clamp((t - sorry - 5.2) / 0.5));
  figure(ctx, 330, 980, 400, { who: 'gent', outfit: 'coat', hat: 'top', color: ink, dir: 1, pose: pose({ lean: 0.05 * gasp, nua: 0.1 + 0.6 * gasp, nfa: 0.4 }), t });
  figure(ctx, 470, 980, 410, { who: 'gent', outfit: 'coat', hat: 'top', color: ink, dir: 1, pose: pose({ head: 0.1 * gasp, nua: 0.05, nfa: 0.2 }), t });
  // Albert steps forward and bows
  const fw = clamp((t - steps) / 1.8), bow = smooth(clamp((t - apol + 0.4) / 0.8)), ax = lerp(620, 830, E.inOut(fw));
  const PA = fw > 0 && fw < 1 ? walkPose(t * 4.4, 0.5) : pose({ lean: 0.3 * bow - 0.15 * fadeIn(t, sorry + 1, 1.0) * bow, head: 0.25 * bow, nua: 0.1 - 0.05 * bow, nfa: 0.3 - 0.15 * bow });
  const al = figure(ctx, ax, 980, 430, { who: 'albert', outfit: 'coat', hat: bow > 0.3 ? 'none' : 'top', color: ink, dir: 1, pose: PA, rim: rim(1), t });
  if (bow > 0.3) topHat(ctx, al.nearHand[0] + 2, al.nearHand[1] + 2, 1.15, Math.PI * 0.92, ink);
  // the Count and his two seconds arrive
  const ar = clamp((t - arrives + 1.2) / 3.0), off = lerp(700, 0, E.out(ar)), walking = ar > 0 && ar < 1;
  const nod = smooth(clamp((t - sorry - 3.8) / 0.8));
  figure(ctx, 1260 + off, 980, 450, { who: 'count_hat', outfit: 'cloak', hat: 'top', color: ink, dir: -1, pose: walking ? walkPose(t * 4.2, 0.5) : pose({ head: 0.25 * nod, nua: 0.1 }), rim: rim(-1), t });
  figure(ctx, 1420 + off, 980, 430, { who: 'maximilien', outfit: 'coat', hat: 'top', color: ink, dir: -1, pose: walking ? walkPose(t * 4.2 + 1, 0.5) : pose({ lean: 0.05 * gasp, head: 0.1 * gasp }), t });
  figure(ctx, 1560 + off, 980, 420, { who: 'gent', outfit: 'coat', hat: 'top', color: ink, dir: -1, pose: walking ? walkPose(t * 4.2 + 2, 0.5) : pose({ nua: 0.5 * gasp, nfa: 0.5 }), t });
  mistBand(ctx, 1010, 60, t, 0.25, '#e8e0d8', 14);
  ctx.restore();
  vignette(ctx, 0.45);
};

// ------------------------------------------------------------ "Edmond Dantès!" (an animated peak)
function revealRoom(g, t) {
  salon(g, t, { windows: [960], night: true, warm: 0.85, lx: 1100, cx: 600 });
  // a curtained doorway on the right
  g.fillStyle = '#060404'; g.fillRect(1500, 330, 230, 600);
  g.fillStyle = '#4a1210'; g.beginPath(); g.moveTo(1490, 310); g.quadraticCurveTo(1540, 600, 1510, 930); g.lineTo(1470, 930); g.lineTo(1470, 310); g.fill();
  g.beginPath(); g.moveTo(1740, 310); g.quadraticCurveTo(1690, 600, 1720, 930); g.lineTo(1760, 930); g.lineTo(1760, 310); g.fill();
  g.fillStyle = '#2a0a08'; g.fillRect(1460, 300, 310, 30);
}
SCENES.reveal = (ctx, S) => {
  const t = S.t, who = S.at('who') ?? 6.3, look = S.at('look') ?? 11.4, ed = S.at('ed') ?? 22.1;
  const lookW = wordAt(S, 'look', 'Look'), faceW = wordAt(S, 'look', 'face'), riser = look + 5.0;
  const sailor = (h, x, d, P, rimA = 0.7) => figure(h, x, 930, 450, { who: 'count', outfit: 'sailor', hat: 'cap', color: C5, dir: d, pose: P, rim: { dx: 3 * d, dy: -2, color: '#ffe8c0', a: rimA }, t });
  beats(ctx, S, [
    [0, (g) => {
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [who, 1.06, 900, 540], [look, 1.0, 960, 540], [lookW, 1.0, 960, 540], [faceW - 0.3, 1.25, 1120, 500]], true);
      revealRoom(g, t);
      const op = smooth(clamp((t - 1.0) / 0.35)); door(g, 90, 330, 230, 600, op, '#ffe0b0', {});
      // Fernand storms in, shouts, then paces
      const inK = clamp((t - 1.2) / 2.2);
      let fx = lerp(200, 700, E.out(inK)), fd = 1, FP;
      const shout = win(t, who - 0.2, who + 2.2, 0.25, 0.4);
      if (inK < 1) FP = walkPose(t * 5.2, 0.7);
      else if (t < who + 2.8) FP = pose({ lean: 0.12 * shout, nua: 0.2 + 1.25 * shout, nfa: 0.1, fua: 0.4 + 0.3 * shout, ffa: 1.6 * shout, head: -0.08 * shout });
      else if (t < look - 0.4) { const ph = (t - who - 2.8) * 1.5; fx = 700 + 130 * Math.sin(ph); fd = Math.cos(ph) >= 0 ? 1 : -1; FP = walkPose(t * 4.6, 0.55); }
      else { fx = 700 + 130 * Math.sin((look - 0.4 - who - 2.8) * 1.5); FP = pose({ head: 0.02, lean: -0.08 * fadeIn(t, lookW, 0.6) }); }
      figure(g, fx, 930, 440, { who: 'fernand_old', outfit: 'soldier', color: C5, dir: fd, pose: FP, rim: { dx: 2 * fd, dy: -1, color: '#ffd8a0', a: 0.5 }, t });
      // the Count goes out through the curtain and comes back as the sailor he was
      const leave = clamp((t - who - 2.0) / 1.3), back = clamp((t - look + 0.6) / 1.8);
      if (t < who + 2.0) figure(g, 1250, 930, 450, { who: 'count', outfit: 'coat', color: C5, dir: -1, pose: pose({ nua: 0.1, head: 0.02 }), rim: { dx: -3, dy: -2, color: '#ffd8a0', a: 0.6 }, t });
      else if (leave < 1) { const x = lerp(1250, 1640, leave); ghost(g, 1 - smooth(clamp((x - 1500) / 130)), (h) => figure(h, x, 930, 450, { who: 'count', outfit: 'coat', color: C5, dir: 1, pose: walkPose(t * 4.4, 0.5), t })); }
      if (back > 0) {
        lightShaft(g, 1100, -20, 180, 1130, 930, 420, '#fff0d0', 0.3 * smooth(back), t);
        const x = lerp(1640, 1130, E.out(back));
        ghost(g, smooth(clamp((1620 - x) / 100)), (h) => sailor(h, x, -1, back < 1 ? walkPose(t * 4.2, 0.45) : pose({ head: -0.05 }), 0.5 + 0.4 * back));
      }
      g.restore();
    }],
    [faceW - 0.3, (g) => {
      // his face, and the face of the young man Fernand sent to prison
      radial(g, 960, 480, 1150, [[0, '#5a4028'], [0.6, '#1c140c'], [1, '#040302']]);
      paperTex(g, 0.06);
      profile(g, 560, 440, 250, 'fernand_old', '#0a0705');
      const k = clamp((t - riser) / (ed - riser)), fl = Math.pow(k, 1.2) * (0.5 + 0.5 * Math.sin(TAU * Math.max(0, t - riser) * (0.6 + 2.6 * k)));
      const mem = t > ed - 0.8 ? 1 : fl;
      glow(g, 1360, 450, 420, '#ffe2b0', 0.18 + 0.45 * mem);
      g.save(); g.translate(1360, 440); g.scale(-1, 1);
      g.globalAlpha = 1 - mem; profile(g, 0, 0, 250, 'count', '#0a0705');
      if (mem > 0) { g.globalAlpha = mem; profile(g, 0, 0, 250, 'edmond', '#0a0705'); }
      g.restore();
    }],
    [ed - 0.35, (g) => {
      // he knows him
      g.save(); shakeAt(g, t, ed, 0.7, 16); camKeys(g, t, [[ed - 0.35, 1.04, 960, 540], [S.dur, 1.0, 960, 540]], true);
      revealRoom(g, t);
      door(g, 90, 330, 230, 600, 1, '#ffe0b0', {});
      lightShaft(g, 1100, -20, 180, 1130, 930, 420, '#fff0d0', 0.3, t);
      sailor(g, 1130, -1, pose({ head: -0.05 }), 0.9);
      const rec = smooth(clamp((t - ed + 0.1) / 0.3)), flee = clamp((t - ed - 0.9) / 1.4);
      if (flee <= 0) figure(g, 760 - 40 * rec, 930, 440, { who: 'fernand_old', outfit: 'soldier', color: C5, dir: 1, pose: pose({ lean: -0.22 * rec, head: -0.2 * rec, nua: 0.2 + 2.1 * rec, nfa: 0.5, fua: 0.2 + 1.8 * rec, ffa: 0.6 }), rim: { dx: 2, dy: -1, color: '#ffd8a0', a: 0.5 }, t });
      else figure(g, lerp(720, 120, E.in(flee)), 930, 440, { who: 'fernand_old', outfit: 'soldier', color: C5, dir: -1, pose: walkPose(t * 6.5, 0.9), t });
      g.restore();
      whiteFlash(g, t, ed, 0.7, 0.8);
    }],
  ], 0.5);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ Fernand's end
SCENES.fernandEnd = (ctx, S) => {
  const t = S.t, wnd = wordAt(S, 'shot', 'window,'), wk = wordAt(S, 'shot', 'walk out'), carr = wordAt(S, 'shot', 'carriage'), shotT = S.dur - 2.0;
  beats(ctx, S, [
    [0, (g) => {
      // he stumbles home through the dark
      g.save(); camKeys(g, t, [[0, 1.05, 900, 560], [wnd, 1.0, 960, 540]], true);
      vgrad(g, [[0, '#0a1020'], [1, '#1c2436']], 0, H); moon(g, 360, 130, 40, 0.8);
      g.fillStyle = '#1e2638'; g.fillRect(-20, 200, W + 40, 740);
      g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(stoneTexture('fewall', 960, 400, [190, 196, 214], 23, true), -20, 200, W + 40, 740); g.restore();
      radial(g, 1500, 640, 620, [[0, '#ffc070', 0.42], [0.5, '#ff9a40', 0.12], [1, '#000000', 0]], 'lighter');
      streetLamp(g, 1500, 940, 1.05, t, '#05060a', 1);
      g.fillStyle = '#0a0c12'; g.fillRect(-20, 940, W + 40, 200);
      radial(g, 1500, 950, 420, [[0, '#ffc070', 0.22], [1, '#000000', 0]], 'lighter');
      const x = lerp(300, 1200, clamp(t / 4.0));
      figure(g, x, 940, 430, { who: 'fernand_old', outfit: 'soldier', color: '#020204', dir: 1, pose: mixPose(walkPose(t * 3.4, 0.5), pose({ lean: 0.22 + 0.06 * Math.sin(t * 2.1), head: 0.4, fua: -0.6, ffa: 0.2 }), 0.5), rim: { dx: 2, dy: -1, color: '#ffd9a0', a: 0.25 + 0.4 * clamp(1 - Math.abs(x - 1500) / 600) }, t });
      g.restore();
    }],
    [wnd - 0.6, (g) => {
      // from his window he watches them leave
      g.save(); camKeys(g, t, [[wnd - 0.6, 1.0, 960, 540], [shotT - 2.4, 1.0, 960, 540], [S.dur, 1.28, 760, 420]], true);
      vgrad(g, [[0, '#06080f'], [1, '#1a2030']], 0, H); stars(g, 7, 50, t, 300, 0.5);
      const lit = t < shotT ? 1 : Math.max(0, 1 - (t - shotT) / 0.25);
      const wins = townHouse(g, 300, 1500, 960, '#0c0d14', (r, c) => (r === 0 && c === 2) ? 0.95 * lit : (r === 1 && c === 4 ? 0.4 : 0), { cols: 7, door: 3 });
      const w0 = wins.find(w => w.r === 0 && w.c === 2), dw = wins.find(w => w.r === 1 && w.c === 3);
      if (lit > 0.05) { g.save(); g.beginPath(); g.rect(w0.x - w0.w / 2, w0.y, w0.w, w0.h); g.clip(); figure(g, w0.x - 4, w0.y + w0.h + 70, 250, { who: 'fernand_old', outfit: 'soldier', color: '#0a0806', dir: 1, pose: pose({ head: 0.3 }), t }); g.restore(); }
      if (t > shotT && t < shotT + 0.15) { glow(g, w0.x, w0.y + 100, 200, '#fff6e0', 0.9); g.fillStyle = '#fff6e0'; g.fillRect(w0.x - w0.w / 2, w0.y, w0.w, w0.h); }
      const op = win(t, wk - 0.6, carr - 0.6, 0.4, 0.4); door(g, dw.x - 55, 960 - 300, 110, 300, op, '#ffd9a0', {});
      g.fillStyle = '#07080c'; g.fillRect(-20, 960, W + 40, 200);
      railing(g, 300, 1500, 960, 80, '#05060a', [dw.x - 80, dw.x + 80]);
      const go = clamp((t - carr) / 4.0), cxp = lerp(1700, 2500, E.in(go));
      carriage(g, cxp, 965, 0.7, t, { dir: 1, horses: 1, trot: go > 0 ? 1.6 : 0, dist: cxp, color: '#05060a', window: rgba('#ffcf80', 0.35) });
      const wkK = clamp((t - wk + 0.2) / 3.2), into = 1 - smooth(clamp((t - carr + 0.9) / 0.6));
      if (wkK > 0 && into > 0) {
        const x = lerp(dw.x, 1560, E.inOut(wkK));
        ghost(g, into, (h) => { figure(h, x, 962, 270, { who: 'mercedes_old', outfit: 'cloak', color: '#05060a', dir: 1, pose: walkPose(t * 4, 0.45), t }); figure(h, x - 90, 962, 290, { who: 'albert', outfit: 'coat', hat: 'top', color: '#05060a', dir: 1, pose: walkPose(t * 4 + 1.2, 0.45), prop: 'lantern', t }); });
      }
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ the prosecutor's secret: Auteuil
function villa(ctx, x, base, s, color, lit = 0, day = 0) {
  ctx.save(); ctx.fillStyle = color;
  ctx.fillRect(x - 260 * s, base - 380 * s, 520 * s, 380 * s);
  ctx.beginPath(); ctx.moveTo(x - 290 * s, base - 380 * s); ctx.lineTo(x, base - 520 * s); ctx.lineTo(x + 290 * s, base - 380 * s); ctx.fill();
  ctx.fillRect(x + 140 * s, base - 520 * s, 40 * s, 90 * s);
  ctx.restore();
  for (const [wx, wy, L] of [[-160, -320, lit], [0, -320, lit * 0.3], [160, -320, 0], [-160, -170, 0], [160, -170, lit * 0.5]]) {
    ctx.fillStyle = day ? rgba('#3a4250', 0.9) : (L > 0 ? rgba(mixc('#2a2a36', '#ffd08a', L)) : '#0c1018');
    ctx.fillRect(x + wx * s - 30 * s, base + wy * s, 60 * s, 100 * s);
    if (!day && L > 0) glow(ctx, x + wx * s, base + (wy + 50) * s, 130 * s, '#ffb860', 0.18 * L);
  }
  ctx.fillStyle = color; ctx.fillRect(x - 40 * s, base - 170 * s, 80 * s, 170 * s);
}
function gardenSet(g, t, o = {}) {
  const day = o.day || 0;
  if (day) { vgrad(g, [[0, '#8ab0d0'], [1, '#e8e4d0']], 0, 760); sun(g, 1600, 180, 60, '#fff8e0', 0.6); }
  else { vgrad(g, [[0, '#060a14'], [1, '#22304a']], 0, 760); stars(g, 13, 70, t, 420, 0.6); radial(g, 360, 200, 520, [[0, '#9ab0d0', 0.22], [1, '#000000', 0]], 'lighter'); moon(g, 360, 200, 44, 0.9); }
  const ink = day ? '#3a3a30' : '#05070b';
  g.fillStyle = day ? '#e8e4d0' : '#22304a'; g.fillRect(1100, 700, 200, 210);
  g.fillStyle = ink; g.fillRect(1600, 640, W - 1580, 26); for (let x = 1600; x < W + 20; x += 60) g.fillRect(x, 620, 30, 24);
  g.fillStyle = day ? '#7a6e5a' : '#18202e'; g.fillRect(1600, 666, W - 1580, 240);
  if (!day) { g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(stoneTexture('gwall', 600, 120, [200, 205, 220], 31, true), 1600, 666, 1180, 240); g.restore(); }
  villa(g, 1450, 900, 1.0, day ? '#cfc4ae' : '#0a0c12', o.lit || 0, day);
  g.fillStyle = ink; g.fillRect(-20, 640, 1180, 26); for (let x = -20; x < 1160; x += 60) g.fillRect(x, 620, 30, 24);
  g.fillStyle = day ? '#7a6e5a' : '#18202e'; g.fillRect(-20, 666, 1180, 240);
  if (!day) { g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(stoneTexture('gwall', 600, 120, [200, 205, 220], 31, true), -20, 666, 1180, 240); g.restore(); }
  g.fillStyle = day ? '#5a6a3a' : '#0c111a'; g.fillRect(-20, 900, W + 40, 200);
  umbrellaPine(g, 520, 900, 520, ink, 4);
}
SCENES.auteuil = (ctx, S) => {
  const t = S.t, af = S.at('affair') ?? 5.0, be = S.at('bertuccio') ?? 21.6;
  const child = wordAt(S, 'affair', 'child'), aut = wordAt(S, 'affair', 'Auteuil.'), box = wordAt(S, 'affair', 'box,'), bur = wordAt(S, 'affair', 'buried'), alive = wordAt(S, 'affair', 'Alive.');
  const saw = wordAt(S, 'bertuccio', 'saw'), stab = wordAt(S, 'bertuccio', 'stabbed'), dug = wordAt(S, 'bertuccio', 'dug'), breath = wordAt(S, 'bertuccio', 'breathing.'), works = wordAt(S, 'bertuccio', 'works'), bought = wordAt(S, 'bertuccio', 'bought');
  const HOLE = [760, 920];
  beats(ctx, S, [
    [0, (g) => {
      radial(g, 900, 480, 1100, [[0, '#2a3440'], [0.6, '#0c1016'], [1, '#030405']]);
      g.save(); g.globalAlpha = 0.8; profile(g, 856, 418, 260, 'villefort_old', '#8aa0b8'); g.restore();
      profile(g, 860, 420, 260, 'villefort_old', '#06080a');
      text(g, 'The prosecutor', 1420, 560, { fam: 'Cinzel', size: 52, ls: 6, color: '#c8d4e0', alpha: fadeIn(t, 0.8, 0.8) });
    }],
    [af - 0.4, (g) => {
      // twenty years ago: a secret, and a child
      g.save(); camKeys(g, t, [[af - 0.4, 1.0, 960, 540], [aut - 1.0, 1.08, 980, 540]], true);
      radial(g, 1000, 500, 1200, [[0, '#7a5a3a'], [0.6, '#2a1c10'], [1, '#070503']]);
      paperTex(g, 0.08);
      drapes(g, t, '#1a0e08');
      g.fillStyle = '#150d08'; g.fillRect(1180, 700, 460, 80); g.fillRect(1600, 560, 40, 220); g.fillRect(1180, 780, 30, 160); g.fillRect(1610, 780, 30, 160);
      const hold = fadeIn(t, child - 0.2, 0.8);
      const PW = pose({ sit: 1, head: 0.2 + 0.2 * hold, nua: 0.3 + 0.7 * hold, nfa: 0.6 + 0.9 * hold, fua: 0.3 + 0.6 * hold, ffa: 0.6 + 1.0 * hold });
      const w = figure(g, 1330, 960, 420, { who: 'lady', outfit: 'dress', color: '#120a06', dir: -1, pose: PW, t });
      if (hold > 0) babyBundle(g, w.nearHand[0] - 4, w.nearHand[1] - 6, 1.1, hold);
      figure(g, 900, 960, 460, { who: 'villefort', outfit: 'coat', color: '#120a06', dir: 1, pose: pose({ head: 0.1, nua: 0.1, fua: -0.1 }), t });
      text(g, 'Twenty years ago', 300, 200, { size: 44, style: 'italic', color: '#f0dcb0', alpha: fadeIn(t, af, 0.8) * (1 - fadeIn(t, child, 0.8)) });
      g.restore();
    }],
    [aut - 0.6, (g) => {
      // the garden at Auteuil: the box, the spade; then Bertuccio
      g.save(); camKeys(g, t, [[aut - 0.6, 1.0, 960, 540], [bur, 1.1, 860, 580], [be, 1.0, 960, 540], [stab, 1.1, 820, 580], [works - 0.6, 1.05, 860, 560]], true);
      gardenSet(g, t, { lit: 0.8 });
      text(g, 'Auteuil', 1450, 300, { fam: 'Cinzel', size: 48, ls: 12, color: '#d8e0f0', alpha: win(t, aut - 0.4, aut + 2.4, 0.5, 0.6) });
      const carry = clamp((t - box + 0.8) / 2.0), digK = t > bur - 0.4 && t < alive + 0.3, fell = t > stab + 0.25;
      const vx = lerp(1380, HOLE[0] + 90, E.inOut(carry));
      // the hole and the mound
      const dug1 = clamp((t - bur + 0.4) / 2.0), filled = clamp((t - alive + 0.6) / 0.8), dug2 = clamp((t - dug + 0.2) / 1.6);
      const holeD = dug1 * (1 - filled) + dug2;
      if (holeD > 0) { g.fillStyle = '#020305'; g.beginPath(); g.ellipse(HOLE[0], HOLE[1], 80, 14 * holeD, 0, 0, TAU); g.fill(); }
      if (dug1 > 0) { g.fillStyle = '#0d1016'; g.beginPath(); g.ellipse(HOLE[0] - 130, HOLE[1] + 2, 60, 22 * dug1, 0, Math.PI, 0); g.fill(); }
      // Villefort: carries the box out, digs, buries it
      if (!fell) {
        let PV = pose({}), prop = null;
        if (t < box - 0.8) PV = pose({ nua: 0.1 });
        else if (carry < 1) { PV = walkPose(t * 4.2, 0.45); armsTo(vx, 920, 420, PV, -1, [vx - 70, 790], [vx - 60, 800]); }
        else if (digK) { PV = digPose(t, 1); prop = 'spade'; }
        else PV = pose({ head: 0.35, nua: 0.3, prop: 'spade' });
        const f = figure(g, vx, 920, 420, { who: 'villefort', outfit: 'coat', color: '#030407', dir: -1, pose: PV, prop: prop || (t > bur ? 'spade' : null), t });
        if (carry < 1 && t > box - 0.8) { g.fillStyle = '#1a140e'; g.fillRect(f.nearHand[0] - 40, f.nearHand[1] - 10, 70, 34); }
        if (digK) dirtSpray(g, t, HOLE[0] + 10, HOLE[1] - 4, 3, 1);
      } else lying(g, vx - 30, 935, 420, { who: 'villefort', outfit: 'coat', color: '#030407', pose: pose({ nua: 1.4, nfa: 0.2, fua: 2.4, ffa: 0.3 }), t }, -1);
      // the box under the earth: still alive
      if (t > alive - 0.4 && t < dug + 1.2) { const hb = Math.pow(Math.max(0, Math.sin((t - alive) * 5.0)), 6); glow(g, HOLE[0], HOLE[1] + 10, 90, '#ffcf80', 0.55 * hb * fadeIn(t, alive - 0.4, 0.5)); }
      // Bertuccio watches from the wall, strikes, then digs the child out
      const peek = fadeIn(t, be + 0.2, 1.0), jump = clamp((t - stab + 0.7) / 0.6);
      if (t < stab - 0.7) { if (peek > 0) { g.save(); g.beginPath(); g.rect(-20, 0, 1200, 646); g.clip(); figure(g, 260, 646 + 300 * (1 - peek) + 200, 360, { who: 'bertuccio', outfit: 'coat', color: '#020305', dir: 1, pose: pose({ head: 0.1 }), t }); g.restore(); } }
      else {
        const bx = t < stab + 0.4 ? lerp(300, vx - 110, E.inOut(jump)) : (t < dug - 0.2 ? vx - 110 : lerp(vx - 110, HOLE[0] - 120, clamp((t - dug + 0.2) / 0.6)));
        let PB = jump < 1 ? walkPose(t * 7, 0.8) : pose({ lean: 0.2, nua: 1.4, nfa: 0.1 }), prop = jump >= 1 && t < stab + 1.2 ? 'knife' : null;
        const lift = fadeIn(t, breath - 0.4, 0.8);
        if (t > dug - 0.2 && lift <= 0) { PB = digPose(t, 1); prop = 'spade'; }
        else if (lift > 0) { PB = pose({ head: 0.1 - 0.2 * lift, nua: 0.6 + 0.8 * lift, nfa: 0.9 - 0.3 * lift, fua: 0.6 + 0.8 * lift, ffa: 0.9 - 0.3 * lift }); }
        const b = figure(g, bx, 920, 400, { who: 'bertuccio', outfit: 'coat', color: '#020305', dir: 1, pose: PB, prop, propColor: '#b8c4d4', t });
        if (prop === 'knife') { const gl = win(t, stab - 0.15, stab + 0.35, 0.1, 0.3); if (gl > 0) { glow(g, b.nearHand[0] + 24, b.nearHand[1] - 6, 70, '#e8f0ff', 0.6 * gl); } }
        if (t > dug - 0.2 && lift <= 0) dirtSpray(g, t, HOLE[0], HOLE[1] - 4, 8, 1);
        if (lift > 0) { const bp = [b.nearHand[0] + 6, b.nearHand[1] - 8]; babyBundle(g, bp[0], bp[1], 1.0, 1); glow(g, bp[0], bp[1], 120, '#ffd890', 0.25 + 0.25 * Math.max(0, Math.sin((t - breath) * 4))); }
      }
      g.restore();
    }],
    [works - 0.4, (g) => {
      // today: Bertuccio works for the Count, and the Count owns the house
      g.save(); camKeys(g, t, [[works - 0.4, 1.0, 960, 540], [S.dur, 1.06, 1100, 560]], true);
      gardenSet(g, t, { day: 1 });
      g.fillStyle = '#2a2620'; g.fillRect(1050, 760, 14, 160); g.fillRect(1220, 760, 14, 160); for (let i = 0; i < 7; i++) g.fillRect(1070 + i * 22, 780, 5, 130);
      const kk = fadeIn(t, bought - 0.3, 0.7);
      const PC = pose({ nua: 0.2 + 0.9 * kk, nfa: 0.6 });
      const c = figure(g, 1310, 960, 470, { who: 'count_hat', outfit: 'cloak', hat: 'top', color: '#1a1612', dir: -1, pose: PC, t });
      if (kk > 0) { g.save(); g.translate(c.nearHand[0] - 6, c.nearHand[1] - 4); g.rotate(-0.4); g.fillStyle = '#d8b25a'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); g.fillRect(6, -3, 30, 6); g.fillRect(28, 3, 5, 8); g.restore(); sparkles(g, t, 21, 3, [c.nearHand[0] - 40, c.nearHand[1] - 40, 80, 60], kk, '#fff4c0', 12); }
      figure(g, 1480, 960, 440, { who: 'bertuccio', outfit: 'coat', color: '#1a1612', dir: -1, pose: pose({ head: 0.05 }), t });
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ the poisoner
SCENES.poison = (ctx, S) => {
  const t = S.t, hel = S.at('heloise') ?? 9.0, val = S.at('valentine') ?? 19.7, cho = S.at('choice') ?? 38.4;
  const par = wordAt(S, '0', 'parents.'), serv = wordAt(S, '0', 'servant.'), pois = wordAt(S, '0', 'poisoner.');
  const valW = wordAt(S, 'heloise', 'Valentine,'), max = wordAt(S, 'valentine', 'Maximilien,'), watch = wordAt(S, 'valentine', 'watches'), pill = wordAt(S, 'valentine', 'pill'), dead = wordAt(S, 'valentine', 'dead.'), mourn = wordAt(S, 'valentine', 'mourns'), asks = wordAt(S, 'valentine', 'asks'), month = wordAt(S, 'valentine', 'month.');
  const court = wordAt(S, 'choice', 'court,'), choiceW = wordAt(S, 'choice', 'choice:'), scaff = wordAt(S, 'choice', 'scaffold.');
  const bottle5 = (g, x, y, s, a = 1) => { g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(s, s); g.fillStyle = '#2a6a3a'; g.beginPath(); g.moveTo(-14, 0); g.lineTo(-14, -40); g.quadraticCurveTo(-14, -54, -5, -58); g.lineTo(-5, -72); g.lineTo(5, -72); g.lineTo(5, -58); g.quadraticCurveTo(14, -54, 14, -40); g.lineTo(14, 0); g.closePath(); g.fill(); g.fillStyle = '#1a140e'; g.fillRect(-6, -80, 12, 9); g.restore(); glow(g, x, y - 34 * s, 90 * s, '#5aff8a', 0.25 * a); };
  beats(ctx, S, [
    [0, (g) => {
      // the dead of the house, one after another
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [pois - 0.5, 1.05, 960, 540]], true);
      radial(g, 960, 460, 1300, [[0, '#4a3a2c'], [0.6, '#18120c'], [1, '#050403']]);
      paperTex(g, 0.06);
      [['marquis', 520, par - 1.4], ['marquise', 960, par - 0.6], ['barrois', 1400, serv - 0.3]].forEach(([k, x, w0]) => {
        cameo(g, x, 400, 230, 290, k, { bg: 'warm' });
        const c = fadeIn(t, w0, 0.6);
        if (c > 0) { g.save(); g.globalAlpha = c; g.strokeStyle = '#050403'; g.lineWidth = 16; g.beginPath(); g.moveTo(x - 115, 270); g.lineTo(x - 60, 290); g.moveTo(x + 115, 270); g.lineTo(x + 60, 290); g.stroke(); g.fillStyle = rgba('#000000', 0.45); g.beginPath(); g.ellipse(x, 400, 115, 145, 0, 0, TAU); g.fill(); g.restore(); }
      });
      const b = fadeIn(t, pois - 0.4, 0.6);
      if (b > 0) bottle5(g, 960, 860, 1.6, b);
      g.restore();
    }],
    [hel - 0.5, (g) => {
      // Héloïse at her table, her little son at play; Valentine at the door
      g.save(); camKeys(g, t, [[hel - 0.5, 1.0, 960, 540], [valW - 0.8, 1.04, 1000, 540]], true);
      salon(g, t, { windows: [], warm: 0.7, lx: 700, chandelier: false });
      g.fillStyle = C5; g.fillRect(420, 720, 380, 20); g.fillRect(440, 740, 20, 200); g.fillRect(760, 740, 20, 200);
      g.fillStyle = '#2a2418'; g.beginPath(); g.ellipse(610, 520, 90, 120, 0, 0, TAU); g.fill(); g.strokeStyle = C5; g.lineWidth = 12; g.stroke();
      wineGlass(g, 560, 720, 1.1, C5); bottle5(g, 680, 720, 0.7, 1);
      const drop = (t * 0.8) % 1;
      if (t > hel + 1) { g.fillStyle = '#5aff8a'; g.beginPath(); g.arc(565, 660 + drop * 30, 3, 0, TAU); g.fill(); }
      const PH = pose({ sit: 1, lean: 0.12, head: 0.2 }); armsTo(860, 960, 440, PH, -1, [600 + 6 * Math.sin(t * 2), 680], [690, 710]);
      chairSide(g, 875, 960, 1, C5, -1);
      figure(g, 860, 960, 440, { who: 'heloise', outfit: 'dress', color: C5, dir: -1, pose: PH, rim: { dx: -2, dy: -1, color: '#ffd090', a: 0.5 }, t });
      // Édouard rolls a hoop
      const hx = 1180 + Math.sin(t * 0.9) * 120;
      g.save(); g.strokeStyle = C5; g.lineWidth = 5; g.beginPath(); g.arc(hx + 70, 880, 54, 0, TAU); g.stroke(); g.restore();
      figure(g, hx, 940, 220, { who: 'child', outfit: 'coat', color: C5, dir: Math.cos(t * 0.9) >= 0 ? 1 : -1, pose: walkPose(t * 5, 0.6), t });
      const op = fadeIn(t, valW - 0.6, 0.5); door(g, 1560, 360, 230, 580, op, '#fff2d8', {});
      if (op > 0.2) figure(g, 1660, 940, 420, { who: 'valentine', outfit: 'dress', color: C5, dir: -1, pose: pose({ nua: 0.2, nfa: 0.8, fua: 0.15, ffa: 0.9 }), t });
      g.restore();
    }],
    [val - 0.5, (g) => {
      // Valentine and Maximilien at the garden gate; the Count watches over her
      g.save(); camKeys(g, t, [[val - 0.5, 1.0, 960, 540], [watch - 0.4, 1.04, 1000, 520]], true);
      vgrad(g, [[0, '#2a3a5a'], [0.6, '#b07a6a'], [1, '#f0c090']], 0, 780);
      ridge(g, 41, 700, 50, '#5a4a5a', { scale: 600 });
      g.fillStyle = '#0c0a0e'; g.fillRect(-20, 560, 860, 30); g.fillRect(1080, 560, 860, 30); g.fillRect(-20, 590, 860, 360); g.fillRect(1080, 590, 860, 360);
      umbrellaPine(g, 1400, 600, 420, '#0c0a0e', 5); cypress(g, 300, 590, 300, '#0c0a0e');
      g.fillStyle = '#08070a'; g.fillRect(-20, 940, W + 40, 200);
      for (let i = 0; i < 11; i++) g.fillRect(850 + i * 22, 520, 6, 420); g.fillRect(840, 520, 240, 10); g.fillRect(840, 720, 240, 8);
      const touch = win(t, val + 1.5, watch + 1.5, 0.6, 0.6);
      const PV = pose({ head: -0.05 }), PX = pose({ head: 0.05 });
      armsTo(760, 950, 420, PV, 1, [lerp(800, 940, touch), lerp(800, 700, touch)], null);
      armsTo(1150, 950, 450, PX, -1, [lerp(1110, 965, touch), lerp(800, 705, touch)], null);
      figure(g, 760, 950, 420, { who: 'valentine', outfit: 'dress', color: C5, dir: 1, pose: PV, rim: { dx: 2, dy: -1, color: '#ffc090', a: 0.5 }, t });
      figure(g, 1150, 950, 450, { who: 'maximilien', outfit: 'soldier', color: C5, dir: -1, pose: PX, rim: { dx: -2, dy: -1, color: '#ffc090', a: 0.5 }, t });
      for (let i = 0; i < 11; i++) { g.fillStyle = '#08070a'; g.fillRect(850 + i * 22, 520, 6, 420); }
      const cw = fadeIn(t, watch - 0.2, 1.0);
      if (cw > 0) ghost(g, cw, (h) => figure(h, 1620, 600, 300, { who: 'count_hat', outfit: 'cloak', hat: 'top', color: '#06050a', dir: -1, pose: pose({ head: 0.15 }), t }));
      g.restore();
    }],
    [pill - 1.6, (g) => {
      // at night he gives her a pill that will make her seem dead
      g.save(); camKeys(g, t, [[pill - 1.6, 1.05, 960, 560], [dead, 1.12, 900, 580]], true);
      const cold = fadeIn(t, dead - 0.3, 0.8);
      radial(g, 900, 560, 1200, [[0, mixc('#3a2c28', '#1c2638', cold)], [0.6, '#120e10'], [1, '#040304']]);
      g.fillStyle = '#100a0c'; g.fillRect(600, 700, 720, 120); g.fillRect(560, 560, 50, 380); g.fillRect(600, 820, 720, 40);
      g.fillStyle = '#e4dccc'; g.beginPath(); g.ellipse(680, 690, 70, 26, 0, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.rect(560, 560, 152, 200); g.clip(); g.translate(690, 650); g.rotate(-1.35); profile(g, 0, 0, 70, 'valentine', '#120c0c'); g.restore();
      g.fillStyle = '#d4ccbc'; g.beginPath(); g.moveTo(704, 742); g.lineTo(704, 668); g.quadraticCurveTo(716, 650, 760, 652); g.quadraticCurveTo(1000, 640, 1320, 704); g.lineTo(1320, 742); g.closePath(); g.fill();
      g.strokeStyle = rgba('#a89c88', 0.8); g.lineWidth = 3; g.beginPath(); g.moveTo(706, 668); g.quadraticCurveTo(716, 652, 760, 654); g.stroke();
      const op = fadeIn(t, pill - 1.4, 0.6);
      g.fillStyle = rgba('#ffd8a0', 0.8 * op * (1 - cold)); g.fillRect(1500, 330, 170, 520);
      const PC = pose({ lean: 0.3, head: 0.35 }); const give = win(t, pill - 0.6, dead - 0.4, 0.4, 0.4);
      armsTo(1080, 930, 470, PC, -1, [lerp(1000, 760, give), lerp(760, 660, give)], null);
      const c = figure(g, 1080, 930, 470, { who: 'count', outfit: 'coat', color: C5, dir: -1, pose: PC, rim: { dx: -2, dy: -1, color: '#ffd8a0', a: 0.5 * (1 - cold) }, t });
      if (give > 0.3) { g.fillStyle = '#fff8e8'; g.beginPath(); g.arc(c.nearHand[0] - 6, c.nearHand[1] - 6, 5, 0, TAU); g.fill(); glow(g, c.nearHand[0] - 6, c.nearHand[1] - 6, 40, '#ffffff', 0.5 * give); }
      g.restore();
    }],
    [mourn - 0.5, (g) => {
      // the grave; Maximilien; the Count asks him to wait
      g.save(); camKeys(g, t, [[mourn - 0.5, 1.0, 960, 540], [asks, 1.08, 1000, 560]], true);
      vgrad(g, [[0, '#3a4256'], [0.6, '#8a7a84'], [1, '#c8a890']], 0, 820);
      for (const [x, h, s] of [[260, 600, 11], [1700, 560, 12]]) bareTree(g, x, 900, h, s, '#141218');
      for (const [x, w, hh] of [[180, 80, 140], [420, 60, 110], [1500, 70, 130], [1760, 90, 160]]) { g.fillStyle = '#1a1820'; g.fillRect(x - w / 2, 900 - hh, w, hh); g.beginPath(); g.arc(x, 900 - hh, w / 2, Math.PI, 0); g.fill(); }
      g.fillStyle = '#14121a'; g.fillRect(-20, 900, W + 40, 200);
      g.fillStyle = '#1e1c24'; g.fillRect(820, 560, 300, 340); g.beginPath(); g.moveTo(800, 560); g.lineTo(970, 470); g.lineTo(1140, 560); g.fill();
      text(g, 'VALENTINE', 970, 660, { fam: 'Cinzel', size: 34, ls: 6, color: '#8a8494' });
      for (let i = 0; i < 9; i++) { g.fillStyle = ['#c8a0a8', '#e8dcc8', '#b08aa0'][i % 3]; g.beginPath(); g.arc(840 + i * 32, 892 - (i % 2) * 8, 10, 0, TAU); g.fill(); }
      figure(g, 700, 905, 400, { who: 'maximilien', outfit: 'soldier', color: '#0a080c', dir: 1, pose: pose({ kneel: 1, head: 0.55, lean: 0.25, nua: 0.6, nfa: 1.6, fua: 0.5, ffa: 1.7 }), t });
      const ap = clamp((t - asks + 2.4) / 2.0), x = lerp(-120, 520, E.out(ap)), rest = fadeIn(t, asks - 0.3, 0.6);
      const PC = ap < 1 ? walkPose(t * 4.2, 0.45) : pose({ head: 0.25 });
      if (ap >= 1) armsTo(x, 905, 460, PC, 1, [lerp(x + 60, 640, rest), lerp(760, 640, rest)], null);
      figure(g, x, 905, 460, { who: 'count_hat', outfit: 'cloak', hat: 'top', color: '#0a080c', dir: 1, pose: PC, t });
      const m = fadeIn(t, month - 0.4, 0.6);
      for (let i = 0; i < 5; i++) { const ph = i / 4; moon(g, 1260 + i * 110, 220, 26, m * 0.9); g.save(); g.globalAlpha = m; g.fillStyle = '#3a4256'; g.beginPath(); g.arc(1260 + i * 110 + 52 * (1 - ph) * (i < 4 ? 1 : 0), 220, 26, 0, TAU); g.fill(); g.restore(); }
      g.restore();
    }],
    [cho - 0.5, (g) => {
      // Villefort knows: he holds up the bottle and gives her the choice
      g.save(); camKeys(g, t, [[cho - 0.5, 1.0, 960, 540], [choiceW, 1.1, 960, 520], [S.dur, 1.14, 960, 520]], true);
      salon(g, t, { windows: [1600], warm: 0.6, lx: 900, chandelier: false });
      const hold = win(t, cho + 0.6, court + 0.4, 0.4, 0.4), point = win(t, choiceW - 0.2, scaff + 1.5, 0.3, 0.5);
      const PV = pose({ head: -0.05 });
      if (hold > 0.02) armsTo(760, 960, 480, PV, 1, [lerp(800, 900, hold), lerp(820, 560, hold)], null); else Object.assign(PV, { nua: 0.15 + 1.4 * point, nfa: 0.1 });
      const v = figure(g, 760, 960, 480, { who: 'villefort_old', outfit: 'coat', color: C5, dir: 1, pose: PV, rim: { dx: 2, dy: -1, color: '#d8c8b0', a: 0.4 }, t });
      if (hold > 0.02) bottle5(g, v.nearHand[0] + 4, v.nearHand[1] + 20, 0.9, 1);
      else { g.fillStyle = C5; g.fillRect(1000, 760, 200, 18); g.fillRect(1090, 778, 20, 160); bottle5(g, 1100, 760, 0.8, 1); }
      const shrink = fadeIn(t, cho + 0.8, 0.8);
      figure(g, 1260, 960, 440, { who: 'heloise', outfit: 'dress', color: C5, dir: -1, pose: pose({ lean: -0.12 * shrink, head: -0.1 * shrink + 0.3 * fadeIn(t, scaff, 1.0), nua: 0.3 + 1.6 * shrink, nfa: 1.2, fua: 0.3 + 1.2 * shrink, ffa: 1.3 }), rim: { dx: -2, dy: -1, color: '#d8c8b0', a: 0.4 }, t });
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ Caderousse's end
SCENES.caderousseEnd = (ctx, S) => {
  const t = S.t, stab = wordAt(S, '0', 'stabbed'), bene = wordAt(S, '0', 'Benedetto.'), before = wordAt(S, '0', 'Before'), told = wordAt(S, '0', 'told');
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 540], [stab, 1.06, 900, 580], [before, 1.0, 960, 560], [S.dur, 1.14, 900, 600]], true);
  vgrad(ctx, [[0, '#04060a'], [1, '#121a24']], 0, H);
  ctx.fillStyle = '#0a0d14'; ctx.fillRect(900, 80, 1100, 860);
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.6; ctx.drawImage(stoneTexture('wall5', 960, 540, [120, 130, 150], 9, true), 900, 80, 1100, 860); ctx.restore();
  ctx.fillStyle = rgba('#ffcf80', 0.5); ctx.fillRect(1150, 260, 110, 170); ctx.fillStyle = '#0a0d14'; ctx.fillRect(1202, 260, 6, 170);
  ctx.strokeStyle = '#1a140e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(1180, 430); ctx.lineTo(1180, 940); ctx.moveTo(1230, 430); ctx.lineTo(1230, 940); ctx.stroke();
  for (let y = 460; y < 940; y += 40) { ctx.beginPath(); ctx.moveTo(1180, y); ctx.lineTo(1230, y); ctx.stroke(); }
  ctx.fillStyle = '#05070a'; ctx.fillRect(-20, 940, W + 40, 200);
  const down = clamp((t - 0.3) / 3.4), fallen = t > stab + 0.3;
  if (!fallen) figure(ctx, 1205, lerp(560, 940, down), 380, { who: 'caderousse', outfit: 'coat', color: '#030405', dir: t < 3.7 ? 1 : -1, pose: t < 3.7 ? pose({ nua: 2.6 + 0.3 * Math.sin(t * 6), nfa: 0.2, fua: 2.5 - 0.3 * Math.sin(t * 6), ffa: 0.2, nth: 0.3 * Math.sin(t * 6), fth: -0.3 * Math.sin(t * 6) }) : pose({ head: 0.1 }), t });
  else lying(ctx, 1180, 950, 380, { who: 'caderousse', outfit: 'coat', color: '#030405', pose: pose({ nua: 1.2, nfa: 0.4 }), t }, -1);
  // Benedetto waits in the dark, strikes, and runs
  const lunge = clamp((t - stab + 0.6) / 0.5), run = clamp((t - stab - 0.6) / 2.2);
  if (run < 1) figure(ctx, run > 0 ? lerp(1040, -150, E.in(run)) : lerp(760, 1040, E.out(lunge)), 940, 400, { who: 'benedetto', outfit: 'coat', hat: 'top', color: '#020304', dir: run > 0 ? -1 : 1, pose: run > 0 ? walkPose(t * 7, 0.9) : pose({ lean: 0.2 * lunge, nua: 0.3 + 1.2 * lunge, nfa: 0.1 }), prop: run > 0 ? null : 'knife', t });
  // the Count, in his priest's robe, kneels beside him with a lantern
  const kn = fadeIn(t, before - 0.8, 1.0);
  if (kn > 0) {
    const x = lerp(1700, 1010, E.out(clamp((t - before + 1.6) / 1.6)));
    ctx.fillStyle = '#1a140e'; ctx.fillRect(900, 914, 24, 30); glow(ctx, 912, 920, 220 * kn, '#ffb860', 0.45 * kn); ctx.fillStyle = rgba('#ffd890', kn); ctx.fillRect(904, 920, 16, 16);
    ghost(ctx, kn, (h) => figure(h, x, 940, 440, { who: 'busoni', outfit: 'cassock', color: '#030405', dir: -1, pose: pose({ kneel: fadeIn(t, before + 0.2, 0.8), lean: 0.3, head: 0.4, nua: 0.8, nfa: 0.6 }), rim: { dx: -2, dy: -1, color: '#ffb860', a: 0.5 }, t }));
    const mem = win(t, told + 0.2, S.dur, 0.8, 0.5) * 0.35;
    ghost(ctx, mem, (h) => figure(h, x + 30, 940, 430, { who: 'edmond', outfit: 'sailor', color: '#4a3a2a', dir: -1, pose: pose({}), t }));
  }
  rain(ctx, t, 260, 0.3);
  ctx.restore();
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ the trial
function scalesIcon(g, x, y, s, color) {
  // the scales of justice: post, beam, two hanging pans
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 3;
  g.fillRect(-4, 0, 8, 150); g.fillRect(-34, 146, 68, 10); g.beginPath(); g.arc(0, -4, 9, 0, TAU); g.fill();
  g.fillRect(-110, 14, 220, 7);
  for (const sx of [-1, 1]) {
    const px = sx * 100;
    g.beginPath(); g.moveTo(px, 20); g.lineTo(px - 34, 84); g.moveTo(px, 20); g.lineTo(px + 34, 84); g.stroke();
    g.beginPath(); g.moveTo(px - 42, 84); g.quadraticCurveTo(px, 116, px + 42, 84); g.closePath(); g.fill();
  }
  g.restore();
}
function courtroom(g, t, o = {}) {
  radial(g, 960, 300, 1500, [[0, '#4a3a2a'], [0.6, '#1a130d'], [1, '#050403']]);
  paperTex(g, 0.05);
  g.fillStyle = '#3a1612'; g.fillRect(700, 60, 520, 300); g.fillStyle = '#150d08'; g.fillRect(690, 50, 540, 20);
  scalesIcon(g, 960, 120, 1.0, '#d8b25a');
  g.fillStyle = '#120b07'; g.fillRect(-20, 900, W + 40, 200);
}
SCENES.court = (ctx, S) => {
  const t = S.t, j1 = S.at('1') ?? 5.6, fa = S.at('father') ?? 8.1, j3 = S.at('3') ?? 13.0, vf = S.at('vf') ?? 15.05, adm = S.at('admit') ?? 20.4;
  const vfw = wordAt(S, 'vf', 'Villefort.'), denyW = wordAt(S, 'admit', 'admits'), gasp = vf + 3.6;
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 540], [j1 - 0.4, 1.22, 960, 460], [fa - 0.4, 1.26, 1420, 560], [vf - 0.4, 1.0, 960, 540], [adm - 0.4, 1.0, 960, 540], [adm + 0.8, 1.3, 480, 560], [S.dur, 1.34, 470, 560]], true);
  courtroom(ctx, t);
  // the judge at his high bench; the gavel at the start and before the end
  const gv = Math.max(Math.max(0, Math.sin(clamp((t - 0.2) / 0.6) * Math.PI)), Math.max(0, Math.sin(clamp((t - adm + 1.3) / 0.6) * Math.PI)));
  ctx.save(); ctx.beginPath(); ctx.rect(-100, -100, W + 200, 572); ctx.clip();
  figure(ctx, 960, 640, 330, { who: 'judge', outfit: 'robe', hat: 'none', color: '#0e0906', dir: -1, pose: pose({ sit: 1, lean: 0.12 * win(t, j1 - 0.3, j3 + 1.4, 0.4, 0.4), nua: 0.6 + 1.5 * gv, nfa: 1.0 - 0.5 * gv }), t });
  ctx.restore();
  ctx.fillStyle = '#1a100a'; ctx.fillRect(700, 470, 520, 220); ctx.fillRect(680, 455, 560, 22);
  ctx.strokeStyle = rgba('#3a2a1c', 0.6); ctx.lineWidth = 3; for (let i = 0; i < 4; i++) ctx.strokeRect(722 + i * 122, 494, 106, 170);
  // the prosecutor
  const rise = fadeIn(t, adm - 0.2, 0.8), hand = fadeIn(t, denyW - 0.4, 0.8), turnV = fadeIn(t, vfw, 0.4);
  figure(ctx, 380, 940, 470, { who: 'villefort_old', outfit: 'robe', color: '#0a0705', dir: 1, pose: pose({ lean: -0.06 * turnV + 0.1 * rise, head: 0.1 * turnV + 0.3 * rise, nua: 0.1 + 1.0 * hand, nfa: 0.3 + 0.4 * hand }), rim: { dx: 2, dy: -1, color: '#ffd8a0', a: 0.4 }, t });
  ctx.fillStyle = '#1a100a'; ctx.fillRect(160, 700, 420, 240); ctx.fillRect(140, 690, 460, 18);
  // the accused between two gendarmes
  const talk = win(t, fa, fa + 4.5, 0.4, 0.4), pnt = win(t, vfw - 0.3, adm + 2.5, 0.25, 0.6);
  figure(ctx, 1420, 940, 450, { who: 'gendarme', outfit: 'soldier', color: '#0a0705', dir: -1, pose: pose({ head: 0.1 * pnt }), prop: 'musket', t });
  figure(ctx, 1560, 940, 460, { who: 'benedetto', outfit: 'coat', color: '#0a0705', dir: -1, pose: pose({ lean: 0.05 * pnt, nua: Math.max(0.2 + 0.7 * talk, 1.45 * pnt), nfa: 0.4 * (1 - pnt) + 0.05, head: -0.05 }), rim: { dx: -2, dy: -1, color: '#ffd8a0', a: 0.45 }, t });
  figure(ctx, 1710, 940, 450, { who: 'gendarme', outfit: 'soldier', color: '#0a0705', dir: -1, pose: pose({}), prop: 'musket', t });
  ctx.fillStyle = '#1a100a'; ctx.fillRect(1330, 720, 470, 220); ctx.fillRect(1310, 710, 510, 18);
  // the public, seen from behind
  const r = mulberry32(31), g2 = fadeIn(t, gasp, 0.4);
  ctx.fillStyle = '#050302';
  for (let i = 0; i < 16; i++) { const x = 40 + i * 122 + r() * 30, up = g2 * (6 + 14 * r()), tx = -g2 * 10 * (0.5 + r()); ctx.beginPath(); ctx.ellipse(x, 1090 - up, 58, 44, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.arc(x + tx, 1030 - up, 26, 0, TAU); ctx.fill(); }
  ctx.restore();
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ Villefort's house
SCENES.villefortHome = (ctx, S) => {
  const t = S.t, boy = S.at('boy') ?? 8.2, late = wordAt(S, '0', 'late.'), sees = wordAt(S, 'boy', 'sees'), shaken = wordAt(S, 'boy', 'shaken.');
  const room = (g, cool) => {
    radial(g, 1300, 520, 1200, [[0, mixc('#3a3a4a', '#2a3448', cool)], [0.6, '#10121a'], [1, '#030305']]);
    g.fillStyle = '#d8dce8'; g.globalAlpha = 0.18; g.fillRect(1500, 220, 220, 420); g.globalAlpha = 1;
    g.fillStyle = '#0a0b10'; g.fillRect(1250, 760, 520, 90); g.beginPath(); g.moveTo(1250, 760); g.quadraticCurveTo(1260, 640, 1330, 640); g.lineTo(1330, 760); g.fill(); g.fillRect(1260, 850, 20, 90); g.fillRect(1740, 850, 20, 90);
    g.fillStyle = '#c8ccd8'; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(1340, 760); g.quadraticCurveTo(1550, 700, 1760, 770); g.lineTo(1700, 880); g.quadraticCurveTo(1500, 840, 1360, 860); g.fill(); g.globalAlpha = 1;
    g.fillStyle = '#06070a'; g.fillRect(-20, 940, W + 40, 200);
  };
  const toy = (g, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#5a3a24'; g.fillRect(-30, -40, 60, 22); g.beginPath(); g.moveTo(24, -40); g.lineTo(40, -70); g.lineTo(52, -62); g.lineTo(36, -36); g.fill(); g.fillRect(-26, -18, 8, 18); g.fillRect(18, -18, 8, 18); g.fillRect(-36, 0, 72, 6); g.restore(); };
  const glassDown = (g, x, y) => { g.save(); g.translate(x, y); g.rotate(1.45); wineGlass(g, 0, 0, 1.0, '#0a0b10'); g.restore(); g.fillStyle = rgba('#8aa8c8', 0.35); g.beginPath(); g.ellipse(x + 40, y + 4, 40, 6, 0, 0, TAU); g.fill(); };
  beats(ctx, S, [
    [0, (g) => {
      // he runs up the stairs
      g.save(); camKeys(g, t, [[0, 1.05, 900, 560], [late, 1.0, 960, 540]], true);
      radial(g, 960, 400, 1300, [[0, '#3a3028'], [0.6, '#141010'], [1, '#040303']]);
      g.fillStyle = '#0a0806'; g.beginPath(); g.moveTo(200, 1100); for (let i = 0; i < 12; i++) { const x = 200 + i * 120, y = 1000 - i * 60; g.lineTo(x, y); g.lineTo(x + 120, y); } g.lineTo(1800, 1100); g.fill();
      g.strokeStyle = '#0a0806'; g.lineWidth = 10; g.beginPath(); g.moveTo(200, 800); g.lineTo(1640, 80); g.stroke(); for (let i = 0; i < 24; i++) { g.lineWidth = 5; g.beginPath(); g.moveTo(230 + i * 60, 1000 - i * 30 - 6); g.lineTo(230 + i * 60, 800 - i * 30 + 15); g.stroke(); }
      const k = clamp((t - 0.2) / 3.6), x = lerp(260, 1400, k), y = lerp(1000, 430, k);
      figure(g, x, y, 380, { who: 'villefort_old', outfit: 'coat', color: '#020202', dir: 1, pose: mixPose(walkPose(t * 7.5, 1.0), pose({ lean: 0.3 }), 0.35), t });
      g.restore();
    }],
    [late - 0.4, (g) => {
      // the doorway: he is too late
      g.save(); camKeys(g, t, [[late - 0.4, 1.0, 960, 540], [boy - 0.6, 1.05, 1100, 560]], true);
      room(g, 0);
      toy(g, 1110, 940, 1.2); glassDown(g, 1240, 930);
      g.fillStyle = '#16120e'; g.fillRect(-20, 0, 760, H); g.fillStyle = '#0c0a08'; g.fillRect(700, 120, 60, 820);
      const sink = fadeIn(t, late + 2.2, 1.2);
      figure(g, 860, 940, 460, { who: 'villefort_old', outfit: 'coat', color: '#020203', dir: 1, pose: pose({ kneel: sink, head: 0.1 + 0.5 * sink, lean: 0.2 * sink, nua: 0.3 + 0.4 * sink, nfa: 1.2 * sink }), t });
      g.restore();
    }],
    [boy - 0.4, (g) => {
      // the Count comes in; he sees the boy
      g.save(); camKeys(g, t, [[boy - 0.4, 1.0, 960, 540], [sees - 0.3, 1.0, 960, 540], [sees + 0.2, 1.4, 1150, 820], [sees + 1.4, 1.4, 1150, 820], [sees + 2.0, 1.0, 960, 540]], true);
      room(g, fadeIn(t, sees, 1.0));
      toy(g, 1110, 940, 1.2); glassDown(g, 1240, 930);
      g.fillStyle = '#16120e'; g.fillRect(-20, 0, 760, H); g.fillStyle = '#0c0a08'; g.fillRect(700, 120, 60, 820);
      figure(g, 900, 940, 460, { who: 'villefort_old', outfit: 'coat', color: '#020203', dir: 1, pose: pose({ kneel: 1, head: 0.6, lean: 0.2, nua: 0.7, nfa: 1.2 }), t });
      const ent = clamp((t - boy - 0.2) / 2.0), back = fadeIn(t, sees + 0.6, 0.8), kneel = fadeIn(t, shaken - 1.2, 1.2);
      const x = lerp(300, 700, E.out(ent)) - 60 * back;
      const PC = ent < 1 ? walkPose(t * 4.4, 0.5) : pose({ lean: -0.12 * back + 0.3 * kneel, head: 0.1 + 0.4 * kneel, kneel });
      if (ent >= 1 && back > 0) armsTo(x, 940, 470, PC, 1, headAt(x, 940, 470, PC, 1, 0, 4.0 + kneel, -3.5), null);
      figure(g, x, 940, 470, { who: 'count', outfit: 'coat', color: '#020203', dir: 1, pose: PC, rim: { dx: 2, dy: -1, color: '#b8c8e0', a: 0.5 }, t });
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.55);
};

// ------------------------------------------------------------ Villefort in the garden
SCENES.villefortMad = (ctx, S) => {
  const t = S.t;
  ctx.save(); camKeys(ctx, t, [[0, 1.3, 860, 640], [S.dur, 1.0, 960, 540]], true);
  gardenSet(ctx, t, { lit: 0.2 });
  const r = mulberry32(17);
  for (let i = 0; i < 9; i++) { const x = 120 + i * 190 + r() * 60, y = 930 + r() * 60; ctx.fillStyle = '#020305'; ctx.beginPath(); ctx.ellipse(x, y, 50 + r() * 30, 10, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#0d1016'; ctx.beginPath(); ctx.ellipse(x - 70, y, 40, 18, 0, Math.PI, 0); ctx.fill(); }
  figure(ctx, 900, 960, 460, { who: 'villefort_mad', outfit: 'coat', color: '#020305', dir: -1, pose: digPose(t * 1.4, 1.2), prop: 'spade', rim: { dx: -2, dy: -1, color: '#9ab0d0', a: 0.5 }, t });
  dirtSpray(ctx, t * 1.4, 760, 950, 5, 1);
  ctx.restore();
  vignette(ctx, 0.55);
};

// ------------------------------------------------------------ Danglars runs
SCENES.danglarsFlight = (ctx, S) => {
  const t = S.t, five = wordAt(S, '0', 'five'), rome = wordAt(S, '0', 'Rome.'), luigi = wordAt(S, '0', 'Luigi');
  beats(ctx, S, [
    [0, (g) => {
      // a coach racing through the night
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [five, 1.05, 960, 560]], true);
      vgrad(g, [[0, '#04060c'], [1, '#1a2232']], 0, 760); moon(g, 1500, 200, 40, 0.8); stars(g, 5, 50, t, 400, 0.5);
      const off = (t * 420) % 1400;
      ridge(g, 51, 700, 60, '#0c1220', { scale: 500, x: off * 0.2 });
      for (let i = 0; i < 6; i++) { const x = ((i * 380 - t * 520) % 2280 + 2280) % 2280 - 180; bareTree(g, x, 860, 360, 30 + i, '#05070c'); }
      g.fillStyle = '#05070c'; g.fillRect(-20, 860, W + 40, 300);
      carriage(g, 900, 900, 1.05, t, { dir: 1, trot: 2.4, horses: 2, dist: t * 420, window: rgba('#ffcf80', 0.55), lamp: true, color: '#020306' });
      const k = fadeIn(t, five - 0.2, 0.6);
      if (k > 0) { g.save(); g.globalAlpha = k; g.translate(720, 590); g.rotate(-0.08); g.fillStyle = '#efe4cc'; g.fillRect(-150, -40, 300, 80); g.strokeStyle = '#3a2a1a'; g.lineWidth = 2; g.strokeRect(-140, -30, 280, 60); text(g, '5 000 000 F', 0, 14, { fam: 'IM Fell English', size: 40, color: '#2a1a10', alpha: k }); g.restore(); }
      g.restore();
    }],
    [five + 1.6, (g) => {
      // from Paris toward Rome
      const view = { lon: 7.6, lat: 45.3, s: 92 };
      const pr = drawMap(g, view, t);
      const pts = [[2.35, 48.86], [4.83, 45.76], [7.68, 45.07], [9.19, 44.41], [11.25, 43.77], [12.5, 41.9]].map(p => pr(p[0], p[1]));
      const rp = clamp((t - five - 1.8) / (rome - five - 1.0));
      const head = routeLine(g, pts, rp);
      mapPin(g, pts[0][0], pts[0][1], 'Paris', fadeIn(t, five + 1.6, 0.5), { size: 36 });
      mapPin(g, pts[5][0], pts[5][1], 'Rome', smooth(clamp(rp * 2 - 1)), { size: 36, dx: 40, dy: 10, align: 'left' });
      if (head && rp < 1) carriage(g, head[0], head[1] + 6, 0.12, t, { dir: 1, trot: 2.4, horses: 1, dist: t * 200, color: '#2e1f0e' });
      compass(g, 1700, 860, 90, 0.8);
    }],
    [luigi - 0.6, (g) => {
      // bandits wait above the road
      g.save(); camKeys(g, t, [[luigi - 0.6, 1.0, 960, 540], [S.dur, 1.08, 1100, 520]], true);
      vgrad(g, [[0, '#2a2236'], [0.6, '#a0605a'], [1, '#e8a070']], 0, 760);
      ridge(g, 61, 620, 120, '#4a3442', { scale: 400 }); ridge(g, 62, 720, 90, '#2a1c26', { scale: 300 });
      g.fillStyle = '#140c12'; g.beginPath(); g.moveTo(-20, 900); g.lineTo(-20, 1100); g.lineTo(W + 20, 1100); g.lineTo(W + 20, 880); g.quadraticCurveTo(960, 940, -20, 900); g.fill();
      rockBlob(g, 1300, 760, 300, 160, 22); rockBlob(g, 1700, 720, 260, 200, 23);
      const r = mulberry32(4);
      for (let i = 0; i < 5; i++) { const x = 1180 + i * 130 + r() * 30, y = 640 - (i % 2) * 40; figure(g, x, y, 220, { who: 'bandit', outfit: 'cloak', hat: i % 2 ? 'bicorne' : 'cap', color: '#0c070c', dir: -1, pose: pose({ crouch: i % 2 ? 0.4 : 0, head: 0.15 }), prop: 'musket', t }); }
      const cx = lerp(-300, 640, clamp((t - luigi + 0.6) / 4.0));
      carriage(g, cx, 930, 0.6, t, { dir: 1, trot: 1.8, horses: 2, dist: cx, color: '#0c070c', window: rgba('#ffcf80', 0.4) });
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ Danglars in the cell, and the Count
function cellSet(g, t, o = {}) {
  radial(g, 760, 500, 1200, [[0, '#4a3a2a'], [0.6, '#1a120c'], [1, '#050302']]);
  g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(stoneTexture('cell5', 960, 540, [200, 180, 160], 71, true), -20, -20, W + 40, H + 40); g.restore();
  const day = o.day ?? 0.5;
  g.fillStyle = rgba(mixc('#2a3448', '#ffe0a8', day), 0.9); g.fillRect(420, 170, 150, 90);
  bars(g, 420, 170, 150, 90, 4, '#050302', 8);
  lightShaft(g, 495, 210, 120, 600, 930, 300, mixc('#8aa0c0', '#ffe0a8', day), 0.12 + 0.2 * day, t);
  g.fillStyle = '#080503'; g.fillRect(-20, 930, W + 40, 200);
  g.fillStyle = '#5a4a2a'; g.beginPath(); g.ellipse(500, 940, 220, 30, 0, Math.PI, 0); g.fill();
}
SCENES.danglarsCell = (ctx, S) => {
  const t = S.t;
  if (S.P.phase === 'count') return danglarsCount(ctx, S);
  const ch = S.at('chicken') ?? 9.5, bd = S.at('2') ?? 12.4, st = S.at('steps') ?? 15.4;
  const begs = wordAt(S, '0', 'begs'), chick = wordAt(S, '0', 'chicken'), pays = wordAt(S, 'steps', 'pays,'), cnt = wordAt(S, 'steps', 'Count');
  const roast = (g, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#c8c0b0'; g.beginPath(); g.ellipse(0, 10, 50, 12, 0, 0, TAU); g.fill(); g.fillStyle = '#a0602a'; g.beginPath(); g.ellipse(0, -8, 34, 22, 0, 0, TAU); g.fill(); g.fillRect(24, -20, 22, 8); g.fillRect(-46, -16, 22, 8); g.restore(); glow(g, x, y - 10 * s, 80 * s, '#ffcf80', 0.3); };
  beats(ctx, S, [
    [0, (g) => {
      // locked in, hungry; food is for sale
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [chick - 0.4, 1.1, 1060, 560]], true);
      cellSet(g, t);
      const go = clamp((t - begs + 0.4) / 1.2);
      const dx = lerp(520, 960, E.inOut(go));
      const PD = go <= 0 ? pose({ sit: 1, lean: 0.35, head: 0.4, nua: 0.7, nfa: 1.4, fua: 0.6, ffa: 1.5 }) : go < 1 ? walkPose(t * 4, 0.45) : pose({ lean: 0.1 });
      if (go >= 1) armsTo(dx, 935, 430, PD, 1, [1080, 600], [1080, 700]);
      figure(g, dx, 935, 430, { who: 'danglars_old', outfit: 'coat', color: C5, dir: 1, pose: PD, stout: 0.8, rim: { dx: 2, dy: -1, color: '#ffc080', a: 0.4 }, t });
      g.fillStyle = '#050302'; g.fillRect(1080, 160, 40, 780); g.fillRect(1100, 160, 820, 40);
      bars(g, 1100, 200, 300, 730, 6, '#050302', 14);
      const hold = fadeIn(t, chick - 0.3, 0.5);
      const PB = pose({ sit: 1 - hold, nua: 0.3 + 1.3 * hold, nfa: 0.4 });
      const b = figure(g, 1540, 935, 420, { who: 'bandit', outfit: 'sailor', hat: 'cap', color: C5, dir: -1, pose: PB, rim: { dx: -2, dy: -1, color: '#ffc080', a: 0.4 }, t });
      if (hold > 0) { roast(g, b.nearHand[0] - 10, b.nearHand[1] - 14, 1.1); g.save(); g.globalAlpha = hold; g.translate(1530, 420); g.rotate(0.05); g.fillStyle = '#efe4cc'; g.fillRect(-110, -36, 220, 72); text(g, '100 000 F', 0, 14, { fam: 'IM Fell English', size: 40, color: '#2a1a10', alpha: hold }); g.restore(); }
      g.restore();
    }],
    [ch - 0.3, (g) => {
      // "For a chicken?" "That's the price."
      g.save(); camKeys(g, t, [[ch - 0.3, 1.0, 960, 540], [bd, 1.06, 1000, 540]], true);
      cellSet(g, t, { day: 0.6 });
      const outr = win(t, ch, bd, 0.3, 0.4);
      figure(g, 760, 1010, 600, { who: 'danglars_old', outfit: 'coat', color: C5, dir: 1, pose: pose({ lean: -0.05 * outr, nua: 0.4 + 1.7 * outr, nfa: 0.6, fua: 0.4 + 1.5 * outr, ffa: 0.7 }), stout: 0.8, rim: { dx: 2, dy: -1, color: '#ffc080', a: 0.5 }, t });
      g.fillStyle = '#050302'; bars(g, 940, 140, 240, 940, 4, '#050302', 18);
      const palm = fadeIn(t, bd + 0.3, 0.5);
      const b = figure(g, 1330, 1010, 580, { who: 'bandit', outfit: 'sailor', hat: 'cap', color: C5, dir: -1, pose: pose({ nua: 0.3 + 1.0 * palm, nfa: 0.4 - 0.3 * palm, head: 0.05 }), rim: { dx: -2, dy: -1, color: '#ffc080', a: 0.5 }, t });
      roast(g, 1500, 760, 1.2); g.fillStyle = C5; g.fillRect(1440, 772, 130, 12); g.fillRect(1495, 784, 14, 160);
      g.restore();
    }],
    [st - 0.4, (g) => {
      // day after day he pays; then the Count steps out of the dark
      g.save(); camKeys(g, t, [[st - 0.4, 1.0, 960, 540], [cnt - 0.3, 1.0, 960, 540], [S.dur, 1.12, 1300, 540]], true);
      const cyc = clamp((t - st) / (cnt - st - 0.4)), day = 0.5 + 0.5 * Math.sin(cyc * TAU * 3 - Math.PI / 2);
      cellSet(g, t, { day: t < cnt - 0.4 ? day : 0.1 });
      // chalk marks on the wall, one for each day
      const marks = Math.floor(cyc * 12); g.strokeStyle = rgba('#e8e0d0', 0.6); g.lineWidth = 3;
      for (let i = 0; i < marks; i++) { const gx = 240 + Math.floor(i / 5) * 70 + (i % 5) * 10; g.beginPath(); if (i % 5 === 4) { g.moveTo(gx - 44, 420); g.lineTo(gx + 4, 470); } else { g.moveTo(gx, 410); g.lineTo(gx, 480); } g.stroke(); }
      const pay = Math.max(0, Math.sin(cyc * TAU * 3)) * (t < cnt - 0.4 ? 1 : 0);
      const PD = pose({ lean: 0.1, nua: 0.4 + 0.8 * pay, nfa: 0.3 });
      const d = figure(g, 900, 935, 430, { who: 'danglars_old', outfit: 'coat', color: C5, dir: 1, pose: PD, stout: 0.8, t });
      if (pay > 0.3) { g.fillStyle = '#efe4cc'; g.fillRect(d.nearHand[0] - 4, d.nearHand[1] - 12, 40, 24); }
      const stack = Math.round(10 * (1 - cyc));
      for (let i = 0; i < stack; i++) { g.fillStyle = i % 2 ? '#d8ccb0' : '#c8bc9e'; g.fillRect(560, 922 - i * 7, 90, 7); }
      g.fillStyle = '#050302'; g.fillRect(1080, 160, 40, 780); g.fillRect(1100, 160, 820, 40); bars(g, 1100, 200, 300, 730, 6, '#050302', 14);
      figure(g, 1500, 935, 420, { who: 'bandit', outfit: 'sailor', hat: 'cap', color: C5, dir: -1, pose: pose({ nua: 0.3 + 0.9 * pay, nfa: 0.4 }), t });
      const c = fadeIn(t, cnt - 0.2, 1.4);
      if (c > 0) { glow(g, 1700, 600, 300, '#ffb060', 0.3 * c); ghost(g, c, (h) => figure(h, lerp(1880, 1720, c), 935, 470, { who: 'count_hat', outfit: 'cloak', hat: 'top', color: '#030202', dir: -1, pose: pose({ head: 0.05 }), rim: { dx: -3, dy: -1, color: '#ffc080', a: 0.7 * c }, t })); }
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.5);
};
function danglarsCount(ctx, S) {
  const t = S.t, wh = S.at('white') ?? 17.0;
  const sold = wordAt(S, 'iam', 'sold'), fath = wordAt(S, 'iam', 'father'), starv = wordAt(S, 'iam', 'starvation,'), forg = wordAt(S, 'iam', 'forgives'), edm = wordAt(S, 'iam', 'Edmond'), sees = wordAt(S, 'white', 'sees'), water = wordAt(S, 'white', 'water');
  beats(ctx, S, [
    [0, (g) => {
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [edm - 0.5, 1.1, 1150, 520], [wh - 0.6, 1.14, 1150, 520]], true);
      cellSet(g, t, { day: 0.1 });
      torch(g, 1820, 520, 1.0, t, 1);
      g.fillStyle = '#050302'; g.fillRect(1080, 160, 40, 780); g.fillRect(1100, 160, 820, 40);
      figure(g, 820, 935, 430, { who: 'danglars_old', outfit: 'coat', color: C5, dir: 1, pose: pose({ kneel: 1, lean: 0.2 + 0.1 * fadeIn(t, edm, 0.5), head: 0.35 + 0.2 * fadeIn(t, edm, 0.5), nua: 0.9, nfa: 0.9, fua: 0.8, ffa: 1.0 }), stout: 0.8, t });
      // memories behind him, in shadow
      const m1 = win(t, sold - 0.4, fath - 0.6, 0.6, 0.6), m2 = win(t, fath - 0.4, starv - 0.4, 0.6, 0.6), m3 = win(t, edm - 0.2, wh, 0.3, 0.8);
      glow(g, 420, 520, 340, '#ffd8a0', 0.14 * m1); ghost(g, 0.3 * m1, (h) => { figure(h, 420, 640, 260, { who: 'edmond', outfit: 'sailor', color: '#f0c890', dir: 1, pose: pose({ head: 0.3, nua: 0.6, nfa: 0.6, fua: 0.6, ffa: 0.6 }), t }); figure(h, 300, 640, 270, { who: 'gendarme', outfit: 'soldier', color: '#f0c890', dir: 1, pose: pose({}), prop: 'musket', t }); figure(h, 540, 640, 270, { who: 'gendarme', outfit: 'soldier', color: '#f0c890', dir: 1, pose: pose({}), prop: 'musket', t }); });
      glow(g, 400, 540, 300, '#ffd8a0', 0.14 * m2); ghost(g, 0.3 * m2, (h) => { h.fillStyle = '#f0c890'; h.fillRect(330, 540, 200, 12); h.fillRect(420, 552, 16, 90); figure(h, 300, 640, 250, { who: 'father', outfit: 'coat', color: '#f0c890', dir: 1, pose: pose({ sit: 1, lean: 0.4, head: 0.6, nua: 1.0, nfa: 1.2 }), t }); });
      // the Count: his open hand, then the man he used to be
      const forgive = fadeIn(t, forg - 0.2, 0.8);
      const PC = pose({ head: 0.12, nua: 0.15 + 0.9 * forgive, nfa: 0.2 });
      figure(g, 1300, 935, 480, { who: 'count_hat', outfit: 'cloak', hat: 'top', color: '#030202', dir: -1, pose: PC, rim: { dx: -3, dy: -1, color: '#ffc080', a: 0.7 }, t });
      if (forgive > 0) glow(g, 1180, 640, 260, '#ffe0a0', 0.25 * forgive);
      ghost(g, 0.5 * m3, (h) => figure(h, 1300, 935, 470, { who: 'edmond', outfit: 'sailor', color: '#5a4026', dir: -1, pose: pose({}), t }));
      g.restore();
      whiteFlash(g, t, edm + 0.3, 0.6, 0.35);
    }],
    [wh - 0.5, (g) => {
      // free; a stream at dawn; the face in the water
      g.save(); camKeys(g, t, [[wh - 0.5, 1.0, 960, 540], [water - 0.6, 1.0, 960, 540], [water + 0.8, 1.35, 900, 760], [S.dur, 1.4, 900, 760]], true);
      vgrad(g, [[0, '#7a8aa8'], [0.6, '#e8c0a8'], [1, '#f6dcc0']], 0, 700);
      ridge(g, 71, 640, 70, '#8a8494', { scale: 500 }); ridge(g, 72, 690, 50, '#5a5262', { scale: 400 });
      g.fillStyle = '#3a3430'; g.fillRect(-20, 700, W + 40, 120);
      vgrad(g, [[0, '#9ab0c8'], [1, '#4a5a70']], 820, H + 10);
      for (let i = 0; i < 18; i++) { g.fillStyle = rgba('#e8f0f8', 0.25); g.fillRect(((i * 210 + t * 40) % (W + 200)) - 100, 840 + (i % 6) * 40, 120, 3); }
      for (let i = 0; i < 30; i++) { g.strokeStyle = '#2a2620'; g.lineWidth = 3; const x = 40 + i * 64; g.beginPath(); g.moveTo(x, 820); g.quadraticCurveTo(x + 10, 760, x + 6 + Math.sin(t + i) * 6, 720 - (i % 3) * 20); g.stroke(); }
      const kneelK = fadeIn(t, sees - 1.6, 1.0);
      figure(g, 860, 822, 380, { who: 'danglars_white', outfit: 'coat', color: '#14100e', dir: 1, pose: pose({ kneel: kneelK, lean: 0.6 * kneelK, head: 0.5 * kneelK, nua: 0.8 * kneelK, nfa: 0.4, fua: 0.9 * kneelK, ffa: 0.4 }), stout: 0.8, t });
      // the reflection: his hair has gone white
      const rf = fadeIn(t, water - 0.4, 0.9);
      if (rf > 0) {
        g.save(); g.beginPath(); g.rect(500, 826, 1000, 400); g.clip();
        g.globalAlpha = 0.85 * rf; g.translate(1010, 935); g.scale(1, -1); g.rotate(0.15);
        profile(g, 0, 0, 120, 'danglars_white', '#f4f2ee');
        g.beginPath(); g.moveTo(-200, -8); g.lineTo(-14, -8); g.lineTo(6, -48); g.lineTo(200, -48); g.lineTo(200, 400); g.lineTo(-200, 400); g.closePath(); g.clip();
        profile(g, 0, 0, 120, 'danglars_white', '#1a2230');
        g.restore();
        for (let i = 0; i < 5; i++) { g.fillStyle = rgba('#e8f0f8', 0.3 * rf); g.fillRect(900 + Math.sin(t * 2 + i) * 20, 880 + i * 22, 220, 2); }
      }
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.5);
}
