/* common.js — shared scenes: sea fortress, titles, cards, quotes, maps, webs, credits. */
'use strict';

// estimated time (shot-local) at which `word` is spoken inside line `id`
function wordAt(S, id, word, frac = 0) {
  const l = S.L(id); if (!l) return 1e9;
  const i = l.text.indexOf(word); if (i < 0) return l.start;
  return l.start + l.dur * clamp((i + word.length * frac) / l.text.length);
}
function camera(ctx, S, z0, z1, cx = W / 2, cy = H / 2, dx = 0, dy = 0) {
  const k = E.sine(S.p); const z = lerp(z0, z1, k);
  ctx.translate(cx + dx * k, cy + dy * k); ctx.scale(z, z); ctx.translate(-cx, -cy);
}
function shake(ctx, S, amt, t0, dur = 0.8) {
  const k = clamp((S.t - t0) / dur); if (k <= 0 || k >= 1) return;
  const a = amt * (1 - k); ctx.translate(noise1(S.t * 40) * a, noise1(S.t * 40 + 9) * a);
}

// ------------------------------------------------------------ sea + Chateau d'If
const TOD = {
  night: { sky: [[0, '#04070f'], [0.55, '#0b1730'], [1, '#22385a']], sea: ['#1b3350', '#040a14'], castle: '#05070d', ridge: '#0a1222', cloud: '#5a6f93', cloudA: 0.35 },
  day: { sky: [[0, '#3f78b0'], [0.6, '#9cc3e0'], [1, '#e7e6da']], sea: ['#3f7fa6', '#0f3550'], castle: '#5f574b', ridge: '#8aa0b4', cloud: '#ffffff', cloudA: 0.75 },
  golden: { sky: [[0, '#26305e'], [0.45, '#b06a5a'], [0.8, '#efae6c'], [1, '#f8d79a']], sea: ['#c98a5c', '#1c2440'], castle: '#1a1420', ridge: '#5a4060', cloud: '#ffc79a', cloudA: 0.55 },
  dawn: { sky: [[0, '#1d2a52'], [0.5, '#7d6a8f'], [0.85, '#f0a88a'], [1, '#ffd9a8']], sea: ['#a08aa0', '#16203a'], castle: '#191826', ridge: '#4a4566', cloud: '#ffd1c0', cloudA: 0.5 },
  storm: { sky: [[0, '#05070b'], [0.6, '#151c26'], [1, '#2a3440']], sea: ['#1d2a36', '#04080c'], castle: '#030406', ridge: '#0a0f15', cloud: '#2b3542', cloudA: 0.8 },
};
function seaScene(ctx, S, tod, o = {}) {
  const T = TOD[tod] || TOD.night, t = S.t;
  const hy = o.hy || 640;
  vgrad(ctx, T.sky, 0, hy + 2);
  if (tod === 'night' || tod === 'storm') stars(ctx, 11, tod === 'storm' ? 40 : 260, t, hy - 40, tod === 'storm' ? 0.3 : 1);
  if (tod === 'night') moon(ctx, o.moonX || 1450, o.moonY || 210, 46);
  if (tod === 'golden') sun(ctx, 1520, hy - 40, 52);
  if (tod === 'dawn') sun(ctx, 1500, hy - 10, 46, '#ffe3b0', 0.9);
  if (tod === 'day') glow(ctx, 1650, 80, 500, '#fff6dc', 0.5);
  clouds(ctx, S.seed % 997, t, { n: 7, y0: 70, y1: hy - 180, color: T.cloud, alpha: T.cloudA, speed: tod === 'storm' ? 40 : 6, w: 820 });
  // distant coast (Marseille hills) on the left
  ridge(ctx, 3, hy + 2, 70, T.ridge, { scale: 260, x1: 760, shape: x => smooth(clamp((760 - x) / 600)) });
  const light = tod === 'night' ? { x: o.moonX || 1450, color: '#f3efd9', a: 0.9 } : tod === 'golden' ? { x: 1520, color: '#ffe0a0', a: 0.9 } : tod === 'dawn' ? { x: 1500, color: '#ffe3c0', a: 0.7 } : tod === 'day' ? { x: 1650, color: '#ffffff', a: 0.5 } : null;
  sea(ctx, t, hy, { top: T.sea[0], bot: T.sea[1], light, rough: tod === 'storm' ? 3 : 1, speed: tod === 'storm' ? 2 : 1 });
  return hy;
}
SCENES.seaFortress = (ctx, S) => {
  const tod = S.P.tod || 'night', T = TOD[tod];
  const [z0, z1] = S.P.push || [1, 1.1];
  ctx.save(); camera(ctx, S, z0, z1, 1060, 560);
  const hy = seaScene(ctx, S, tod);
  chateauIf(ctx, 1060, hy + 6, 1.05, T.castle, { lit: tod === 'night' ? 3 : 0 });
  if (tod === 'day' || tod === 'golden') {
    // sunlit face of the stone
    ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.restore();
    for (let i = 0; i < 4; i++) { const r = mulberry32(i + 5); const bx = (S.t * 40 + r() * W) % (W + 200) - 100, by = 200 + r() * 200; ctx.strokeStyle = rgba(tod === 'day' ? '#222' : '#2a1a20', 0.8); ctx.lineWidth = 2.5; ctx.beginPath(); const f = Math.sin(S.t * 6 + i) * 8; ctx.moveTo(bx - 16, by - f); ctx.quadraticCurveTo(bx - 6, by - 6, bx, by); ctx.quadraticCurveTo(bx + 6, by - 6, bx + 16, by - f); ctx.stroke(); }
  }
  // foreground swell
  waveBand(ctx, S.t, H - 70, 14, 160, 0.9, rgba(T.sea[1], 0.9), 2);
  ctx.restore();
  if (tod === 'night') { fogBand(ctx, 560, 120, S.t, '#8899bb', 0.12, 8); }
};

// ------------------------------------------------------------ stone wall + tally marks
function stoneTexture(key, w, h, base = [44, 39, 34], seed = 1, blocks = true) {
  return cached(key, w, h, (g) => {
    const im = g.createImageData(w, h); const d = im.data;
    const r = mulberry32(seed);
    // block layout
    const rows = []; let y = 0; while (y < h) { const bh = 70 + r() * 60; const cols = []; let x = -r() * 80; while (x < w) { const bw = 110 + r() * 120; cols.push([x, bw, 0.75 + r() * 0.45]); x += bw; } rows.push([y, bh, cols]); y += bh; }
    for (let yy = 0; yy < h; yy++) {
      const row = rows.find(rw => yy >= rw[0] && yy < rw[0] + rw[1]);
      for (let xx = 0; xx < w; xx++) {
        let shade = 1, mortar = 0;
        if (blocks && row) {
          const c = row[2].find(cl => xx >= cl[0] && xx < cl[0] + cl[1]);
          shade = c ? c[2] : 1;
          const ey = Math.min(yy - row[0], row[0] + row[1] - yy), ex = c ? Math.min(xx - c[0], c[0] + c[1] - xx) : 10;
          const e = Math.min(ey, ex); mortar = e < 3 ? 1 : e < 7 ? (7 - e) / 4 : 0;
        }
        const n = fbm2(xx / 60, yy / 60, 4) * 0.5 + 0.5, n2 = noise2(xx / 6, yy / 6) * 0.5 + 0.5;
        let v = (0.55 + n * 0.5 + n2 * 0.12) * shade * (1 - mortar * 0.55);
        const i = (yy * w + xx) * 4;
        d[i] = base[0] * v; d[i + 1] = base[1] * v; d[i + 2] = base[2] * v; d[i + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
  });
}
SCENES.wallTally = (ctx, S) => {
  const t = S.t;
  const tex = stoneTexture('wall1', 1100, 620, [58, 52, 46], 3);
  ctx.save(); camera(ctx, S, 1.25, 1.05, 900, 540, -120, 0);
  ctx.drawImage(tex, 0, 0, 1100, 620, -60, -40, W + 120, H + 80);
  // tally marks
  const r = mulberry32(42); const total = 120; const shown = Math.floor(total * E.out(clamp(t / (S.dur * 0.85))));
  ctx.strokeStyle = 'rgba(225,215,195,0.75)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  for (let i = 0; i < shown; i++) {
    const g = Math.floor(i / 5), j = i % 5;
    const gx = 260 + (g % 8) * 180 + (r() - .5) * 6, gy = 230 + Math.floor(g / 8) * 170 + (r() - .5) * 6;
    ctx.beginPath();
    if (j < 4) { ctx.moveTo(gx + j * 24, gy); ctx.lineTo(gx + j * 24 + (r() - .5) * 6, gy + 90); }
    else { ctx.moveTo(gx - 12, gy + 70); ctx.lineTo(gx + 96, gy + 18); }
    ctx.stroke();
  }
  ctx.restore();
  // moonlight shaft
  lightRays(ctx, 260, -80, 1.05, 0.25, 1500, '#9fb7e0', 0.22, 5, t);
  radial(ctx, 700, 520, 900, [[0, '#000', 0], [1, '#000', 0.7]]);
};

// ------------------------------------------------------------ teaser montage
SCENES.teaser = (ctx, S) => {
  const t = S.t; const t0 = S.at(0) || 0.5;
  const a1 = t0 + 1.5, a2 = t0 + 3.2;
  if (t < a1) {
    // two guards on the rampart swing a sack out over the sea, against a low moon
    vgrad(ctx, TOD.night.sky, 0, 702); stars(ctx, 4, 160, t, 620, 0.8);
    glow(ctx, 830, 330, 560, '#8ea6d6', 0.28); moon(ctx, 830, 330, 118);
    sea(ctx, t, 700, { top: '#162b44', bot: '#03070d', light: { x: 830, color: '#e8ecf6', a: 0.8, width: 260 } });
    ctx.save(); const z = 1 + t * 0.012; ctx.translate(800, 450); ctx.scale(z, z); ctx.translate(-800, -450);
    const tr = 0.55, ty = 0.862, gx = 600, gy = 290;
    const sw = t < tr ? Math.sin(Math.min(1, t / tr) * Math.PI * 1.5 - Math.PI * 0.5) : 1;
    const arm = t < tr ? 1.25 + 0.65 * sw : 2.3 + 0.2 * smooth(clamp((t - tr) / 0.4));
    const lean = t < tr ? 0.12 * sw : 0.22;
    const C = '#020307', rim = { dx: 2.5, dy: -1, color: '#a9bde6', a: 0.55 };
    figure(ctx, 455, 432, 215, { outfit: 'soldier', hat: 'cap', color: C, dir: 1, rim, pose: pose({ nua: arm, nfa: 0.25, fua: arm - 0.15, ffa: 0.2, lean }) });
    const h2 = figure(ctx, 545, 432, 220, { outfit: 'soldier', hat: 'cap', color: C, dir: 1, rim, pose: pose({ nua: arm + 0.1, nfa: 0.2, fua: arm - 0.1, ffa: 0.2, lean: lean + 0.05 }) });
    rampart(ctx, 640, 428, 740, C, { lit: '#5a6f9c' });
    let sx, sy, sa;
    if (t < tr) { sx = h2.nearHand[0] + 26; sy = h2.nearHand[1] + 14; sa = 0.2 + sw * 0.3; }
    else { const T = Math.min(t - tr, ty); sx = gx + 480 * T; sy = gy - 300 * T + 900 * T * T; sa = 0.5 + T * 3.2; }
    const hit = t - tr - ty, ix = gx + 480 * ty;
    if (hit < 0) sackShape(ctx, sx, sy, sa, 0.85, { light: '#6d7488', dark: '#151925', rope: '#05060a' });
    if (hit > -0.02) {
      const k = clamp(hit / 0.9);
      for (let i = 0; i < 3; i++) { const rk = clamp((hit - i * 0.18) / 1.2); if (rk <= 0) continue; ctx.strokeStyle = rgba('#cfe0f5', 0.5 * (1 - rk)); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(ix, 708, 40 + rk * 240, 6 + rk * 22, 0, 0, TAU); ctx.stroke(); }
      splash(ctx, ix, 704, k, 1.1, '#dfe9f6', 5);
      if (hit < 0.25) glow(ctx, ix, 700, 220, '#dfe9ff', (0.25 - hit) * 2.4);
    }
    ctx.restore();
  } else if (t < a2) {
    const k = (t - a1) / (a2 - a1);
    fillAll(ctx, '#0b0703');
    glow(ctx, W / 2, 640, 900, '#ff9a2a', 0.6); glow(ctx, W / 2, 640, 300, '#ffe6a0', 0.6);
    const r = mulberry32(7);
    for (let i = 0; i < 220; i++) { const x = W / 2 + (r() - .5) * 1400, y = 620 + Math.pow(r(), 0.6) * 460 - Math.abs(x - W / 2) * 0.2; const s = 18 + r() * 22; ctx.fillStyle = rgba(mixc('#8a5a12', '#ffe08a', r()), 1); ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.45, r() * 0.4, 0, TAU); ctx.fill(); }
    sparkles(ctx, t, 3, 50, [300, 380, 1320, 500], 1);
    ctx.fillStyle = `rgba(0,0,0,${0.4 * (1 - k)})`; ctx.fillRect(0, 0, W, H);
  } else {
    const k = (t - a2) / (S.dur - a2);
    fillAll(ctx, '#040306');
    // doorway of light with a man in a top hat and cloak
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(1 + k * 0.08, 1 + k * 0.08); ctx.translate(-W / 2, -H / 2);
    radial(ctx, W / 2, 470, 900, [[0, '#fff2d6', 0.9], [0.25, '#d9a660', 0.5], [1, '#000', 0]]);
    ctx.fillStyle = '#f6e2b8'; ctx.fillRect(W / 2 - 170, 150, 340, 760);
    lightRays(ctx, W / 2, 500, Math.PI / 2, 1.6, 900, '#ffdca0', 0.14, 9, t);
    figure(ctx, W / 2, 905, 640, { outfit: 'cloak', hat: 'top', pose: pose({ nua: 0.05, fua: -0.05 }), color: '#060406', t, dir: 1 });
    ctx.restore();
  }
};

// ------------------------------------------------------------ title cards
function ornamentRule(ctx, cx, y, w, p, color = PAL.gold) {
  const k = E.inOut(p); if (k <= 0) return;
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 30, y); ctx.lineTo(cx - 30 - w * k, y); ctx.moveTo(cx + 30, y); ctx.lineTo(cx + 30 + w * k, y); ctx.stroke();
  ctx.globalAlpha = k; ctx.beginPath(); ctx.moveTo(cx, y - 12); ctx.lineTo(cx + 12, y); ctx.lineTo(cx, y + 12); ctx.lineTo(cx - 12, y); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(cx - 30 - w * k, y, 4, 0, TAU); ctx.arc(cx + 30 + w * k, y, 4, 0, TAU); ctx.fill();
  ctx.restore();
}
SCENES.titleCard = (ctx, S) => {
  const t = S.t, P = S.P;
  if (P.variant === 'waithope') {
    seaScene(ctx, S, 'dawn', { hy: 700 });
    ctx.fillStyle = 'rgba(10,8,20,0.25)'; ctx.fillRect(0, 0, W, H);
    textReveal(ctx, 'Wait and Hope', W / 2, 520, clamp((t - 0.4) / 2.4), { fam: 'Pinyon Script', size: 190, color: '#fff3d6', shadow: 'rgba(255,190,120,0.8)', blur: 40, spread: 0.35, rise: 0 });
    ornamentRule(ctx, W / 2, 610, 300, clamp((t - 1.8) / 1.6), PAL.paleGold);
    return;
  }
  // night sea, deep and quiet
  ctx.save(); camera(ctx, S, 1.08, 1.0);
  seaScene(ctx, S, 'night', { hy: 760, moonX: 1500, moonY: 230 });
  chateauIf(ctx, 1500, 772, 0.42, '#04060b', { lit: 2 });
  ctx.restore();
  ctx.fillStyle = 'rgba(2,4,10,0.45)'; ctx.fillRect(0, 0, W, H);
  radial(ctx, W / 2, 470, 900, [[0, '#000', 0.5], [1, '#000', 0]]);
  text(ctx, 'ALEXANDRE DUMAS', W / 2, 300, { fam: 'Cinzel', size: 34, ls: 14, color: PAL.paleGold, alpha: smooth(clamp((t - 0.4) / 1.2)) });
  const p1 = clamp((t - 0.6) / 2.6);
  textReveal(ctx, 'THE COUNT', W / 2, 460, p1, { fam: 'Cinzel', size: 120, weight: 700, ls: 18, color: '#f3dc9a', shadow: 'rgba(255,200,110,0.55)', blur: 30, spread: 0.5 });
  textReveal(ctx, 'OF', W / 2, 545, clamp((t - 1.6) / 1.4), { fam: 'Cormorant Garamond', size: 60, style: 'italic', color: '#e9d7a8', spread: 0.6 });
  textReveal(ctx, 'MONTE CRISTO', W / 2, 680, clamp((t - 1.8) / 2.6), { fam: 'Cinzel', size: 132, weight: 700, ls: 18, color: '#f3dc9a', shadow: 'rgba(255,200,110,0.55)', blur: 30, spread: 0.5 });
  ornamentRule(ctx, W / 2, 750, 380, clamp((t - 3.0) / 2.0));
  text(ctx, P.year || '1844', W / 2, 820, { fam: 'Cormorant Garamond', size: 40, style: 'italic', ls: 4, color: PAL.cream, alpha: smooth(clamp((t - 4.0) / 1.2)) });
  sparkles(ctx, t, 21, 16, [300, 360, 1320, 340], smooth(clamp((t - 2) / 2)) * 0.7, '#ffe9b0', 10);
  const out = smooth(clamp((t - (S.dur - 1.2)) / 1.2)); if (out > 0) { ctx.fillStyle = `rgba(0,0,0,${out * 0.6})`; ctx.fillRect(0, 0, W, H); }
};
const MOTIFS = {
  ship: (g) => { ship(g, 0, 60, 0.42, 0, { color: 'rgba(0,0,0,0)', sailColor: 'rgba(0,0,0,0)' }); },
};
function motifIcon(ctx, kind, x, y, s, p, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3 / s * 1.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalAlpha = p;
  ctx.beginPath();
  if (kind === 'ship') { ctx.moveTo(-60, 20); ctx.lineTo(60, 20); ctx.lineTo(45, 40); ctx.lineTo(-45, 40); ctx.closePath(); ctx.moveTo(-30, 20); ctx.lineTo(-30, -50); ctx.moveTo(10, 20); ctx.lineTo(10, -70); ctx.moveTo(-50, -38); ctx.quadraticCurveTo(-34, -20, -50, 6); ctx.lineTo(-10, 6); ctx.quadraticCurveTo(-24, -20, -10, -38); ctx.closePath(); ctx.moveTo(-10, -58); ctx.quadraticCurveTo(10, -30, -10, 4); ctx.lineTo(34, 4); ctx.quadraticCurveTo(18, -30, 34, -58); ctx.closePath(); }
  else if (kind === 'bars') { ctx.rect(-55, -60, 110, 110); for (let i = -35; i <= 35; i += 23) { ctx.moveTo(i, -60); ctx.lineTo(i, 50); } ctx.moveTo(-55, -10); ctx.lineTo(55, -10); }
  else if (kind === 'chest') { ctx.rect(-60, -10, 120, 60); ctx.moveTo(-60, -10); ctx.quadraticCurveTo(0, -60, 60, -10); ctx.moveTo(-10, 5); ctx.rect(-10, 5, 20, 18); ctx.moveTo(-60, 20); ctx.lineTo(60, 20); }
  else if (kind === 'hat') { ctx.rect(-35, -60, 70, 65); ctx.moveTo(-60, 5); ctx.lineTo(60, 5); ctx.moveTo(-35, -8); ctx.lineTo(35, -8); }
  else if (kind === 'scales') { ctx.moveTo(0, -60); ctx.lineTo(0, 45); ctx.moveTo(-30, 45); ctx.lineTo(30, 45); ctx.moveTo(-60, -40); ctx.lineTo(60, -40); ctx.moveTo(-60, -40); ctx.lineTo(-78, 0); ctx.lineTo(-42, 0); ctx.closePath(); ctx.moveTo(60, -40); ctx.lineTo(42, 0); ctx.lineTo(78, 0); ctx.closePath(); }
  else if (kind === 'sail') { ctx.moveTo(-50, 40); ctx.lineTo(50, 40); ctx.moveTo(0, 40); ctx.lineTo(0, -60); ctx.quadraticCurveTo(40, -20, 0, 30); ctx.moveTo(-4, -50); ctx.quadraticCurveTo(-40, -10, -4, 30); }
  ctx.stroke(); ctx.restore();
}
const PART_BG = {
  ship: ['#0f2338', '#04080e', '#d9b56a'], bars: ['#1d1a18', '#050404', '#c9a56a'], chest: ['#2a1f0e', '#070502', '#f0c868'],
  hat: ['#1b1626', '#050308', '#d0b27a'], scales: ['#2a0c0c', '#070202', '#e0a070'], sail: ['#2a2346', '#0a0814', '#f3d08a'],
};
SCENES.partTitle = (ctx, S) => {
  const t = S.t, P = S.P; const [c1, c2, gold] = PART_BG[P.motif] || PART_BG.ship;
  radial(ctx, W / 2, H / 2, 1300, [[0, c1], [1, c2]]);
  dust(ctx, t, 5, 70, [0, 0, W, H], gold, 0.35, 1.8);
  const a = smooth(clamp((t - 0.2) / 1.0)) * smooth(clamp((S.dur - t) / 0.8));
  ctx.save(); ctx.globalAlpha = a;
  motifIcon(ctx, P.motif, W / 2, 330, 1.1, smooth(clamp((t - 0.3) / 1.2)), rgba(gold, 0.9));
  text(ctx, P.num.toUpperCase(), W / 2, 500, { fam: 'Cinzel', size: 40, ls: 16, color: gold });
  ornamentRule(ctx, W / 2, 535, 160, clamp((t - 0.5) / 1.2), gold);
  textReveal(ctx, P.name, W / 2, 660, clamp((t - 0.6) / 1.8), { fam: 'Cormorant Garamond', size: 120, weight: 500, style: 'italic', color: '#f7ead0', shadow: 'rgba(0,0,0,0.6)', blur: 20, spread: 0.45 });
  text(ctx, P.sub, W / 2, 740, { fam: 'Cinzel', size: 30, ls: 8, color: rgba('#e8dcc0', 0.85), alpha: smooth(clamp((t - 1.6) / 1.0)) });
  ctx.restore();
};

// ------------------------------------------------------------ newspaper / book intro
function paperSheet(key, w, h, seed, title, date) {
  return cached(key, w, h, (g) => {
    g.fillStyle = '#efe6cf'; g.fillRect(0, 0, w, h);
    const r = mulberry32(seed);
    for (let i = 0; i < 40; i++) { radial(g, r() * w, r() * h, 60 + r() * 160, [[0, '#c9b48a', 0.18], [1, '#c9b48a', 0]]); }
    g.fillStyle = '#1a140e';
    g.font = `400 44px 'IM Fell English SC'`; g.textAlign = 'center'; g.fillText('JOURNAL DES DÉBATS', w / 2, 80);
    g.font = `italic 400 20px 'IM Fell English'`; g.fillText('POLITIQUES ET LITTÉRAIRES', w / 2, 108);
    g.fillRect(30, 122, w - 60, 3); g.fillRect(30, 128, w - 60, 1);
    if (date) { g.font = `italic 400 22px 'IM Fell English'`; g.textAlign = 'right'; g.fillText(date, w - 36, 152); g.textAlign = 'left'; g.fillText('Paris', 36, 152); g.textAlign = 'center'; }
    const cols = 4, cw = (w - 60) / cols;
    for (let c = 0; c < cols; c++) for (let y = 172; y < h * 0.62; y += 11) { const len = cw - 20 - (r() < 0.1 ? r() * 60 : 0); g.fillStyle = rgba('#3a2e22', 0.45 + r() * 0.2); g.fillRect(30 + c * cw + 8, y, len, 3.5); }
    g.fillStyle = '#1a140e'; g.fillRect(30, h * 0.64, w - 60, 2);
    g.font = `400 18px 'IM Fell English SC'`; g.fillText('FEUILLETON', w / 2, h * 0.64 + 30);
    g.font = `400 38px 'IM Fell English'`; g.fillText(title, w / 2, h * 0.64 + 76);
    for (let c = 0; c < cols; c++) for (let y = h * 0.64 + 100; y < h - 30; y += 11) { g.fillStyle = rgba('#3a2e22', 0.45 + r() * 0.2); g.fillRect(30 + c * cw + 8, y, cw - 20, 3.5); }
  });
}
SCENES.newspaper = (ctx, S) => {
  const t = S.t;
  radial(ctx, W / 2, H / 2, 1200, [[0, '#3a2616'], [1, '#0d0805']]);
  // wood grain
  ctx.save(); ctx.globalAlpha = 0.18; for (let y = 0; y < H; y += 6) { ctx.fillStyle = y % 12 ? '#1a0f08' : '#4a301c'; ctx.fillRect(0, y + Math.sin(y * 0.05) * 3, W, 3); } ctx.restore();
  const l1 = S.at(1) || S.dur * 0.6;
  const dates = ['28 août 1844', '15 octobre 1844', '2 mars 1845', '20 juin 1845', '15 janvier 1846'];
  if (t < l1 + 0.5) {
    for (let i = 0; i < dates.length; i++) {
      const st = 0.4 + i * 1.6; const k = E.out(clamp((t - st) / 1.4)); if (k <= 0) continue;
      const r = mulberry32(i + 3);
      const x = 380 + i * 290 + (1 - k) * 600, y = 560 + (r() - .5) * 60, rot = (r() - .5) * 0.18;
      const pg = paperSheet('paper' + i, 620, 860, i + 1, 'LE COMTE DE MONTE-CRISTO', dates[i]);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = k;
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
      ctx.drawImage(pg, -310 * 0.85, -430 * 0.85, 620 * 0.85, 860 * 0.85); ctx.shadowColor = 'transparent';
      ctx.restore();
    }
  }
  // the newspapers become a book
  const kb = E.inOut(clamp((t - l1 + 0.6) / 1.6));
  if (kb > 0) {
    ctx.save(); ctx.globalAlpha = kb;
    const bx = W / 2, by = 560, bw = 520, bh = 700, th = 150;
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 30;
    ctx.fillStyle = '#3d0f12'; ctx.fillRect(bx - bw / 2, by - bh / 2, bw, bh); ctx.shadowColor = 'transparent';
    // page block edge
    ctx.fillStyle = '#e8d9b0'; ctx.fillRect(bx + bw / 2 - 4, by - bh / 2 + 10, 26, bh - 20);
    for (let i = 0; i < 26; i += 3) { ctx.fillStyle = rgba('#b49a6a', 0.5); ctx.fillRect(bx + bw / 2 - 4 + i, by - bh / 2 + 10, 1, bh - 20); }
    ctx.fillStyle = '#2c0a0c'; ctx.fillRect(bx + bw / 2 + 20, by - bh / 2, 18, bh);
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.strokeRect(bx - bw / 2 + 30, by - bh / 2 + 30, bw - 60, bh - 60);
    ctx.lineWidth = 1; ctx.strokeRect(bx - bw / 2 + 42, by - bh / 2 + 42, bw - 84, bh - 84);
    text(ctx, 'LE COMTE', bx, by - 120, { fam: 'Cinzel', size: 54, weight: 700, color: PAL.gold2, ls: 4 });
    text(ctx, 'DE', bx, by - 60, { fam: 'Cormorant Garamond', size: 40, style: 'italic', color: PAL.gold2 });
    text(ctx, 'MONTE-CRISTO', bx, by, { fam: 'Cinzel', size: 50, weight: 700, color: PAL.gold2, ls: 3 });
    ornamentRule(ctx, bx, by + 60, 90, 1, PAL.gold);
    text(ctx, 'ALEXANDRE DUMAS', bx, by + 200, { fam: 'Cinzel', size: 26, color: PAL.gold2, ls: 6 });
    ctx.restore();
    glow(ctx, bx - 100, by - 200, 500, '#ffd9a0', 0.12 * kb);
    text(ctx, '117 chapters · 1,200+ pages', W / 2, 1000, { size: 34, style: 'italic', color: PAL.cream, alpha: smooth(clamp((t - l1 - 1.5) / 1.0)) });
  }
};
SCENES.contents = (ctx, S) => {
  const t = S.t;
  radial(ctx, W / 2, H / 2, 1200, [[0, '#2b2117'], [1, '#080604']]);
  dust(ctx, t, 8, 50, [0, 0, W, H], '#f0d8a0', 0.3, 1.6);
  text(ctx, 'THE STORY IN SIX PARTS', W / 2, 190, { fam: 'Cinzel', size: 40, ls: 12, color: PAL.gold2, alpha: smooth(clamp(t / 0.8)) });
  ornamentRule(ctx, W / 2, 230, 260, clamp((t - 0.3) / 1.2));
  const parts = S.P.parts;
  parts.forEach(([num, name], i) => {
    const st = 0.8 + i * 0.9; const a = E.out(clamp((t - st) / 0.9)); if (a <= 0) return;
    const col = i < 3 ? 0 : 1, row = i % 3;
    const x = col ? 1060 : 300, y = 400 + row * 190;
    ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * -30, 0);
    text(ctx, ['I', 'II', 'III', 'IV', 'V', 'VI'][i], x, y, { fam: 'Cinzel', size: 64, weight: 700, color: PAL.gold, align: 'left' });
    text(ctx, num.toUpperCase(), x + 130, y - 34, { fam: 'Cinzel', size: 24, ls: 6, color: rgba('#e8d8b8', 0.75), align: 'left' });
    text(ctx, name, x + 130, y + 14, { size: 58, style: 'italic', weight: 500, color: '#f7ead0', align: 'left' });
    ctx.restore();
  });
};

// ------------------------------------------------------------ character cards
const CARD_MOOD = {
  warm: { bg: [['#3b2713', 0], ['#0f0905', 1]], glow: '#ffcf8a', cam: 'cream' },
  dark: { bg: [['#2a0a0c', 0], ['#060203', 1]], glow: '#b02a2a', cam: 'dark' },
  cold: { bg: [['#18222e', 0], ['#05080c', 1]], glow: '#9fb8d8', cam: 'cold' },
  lamp: { bg: [['#2c2113', 0], ['#060504', 1]], glow: '#ffb85a', cam: 'cream' },
  eastern: { bg: [['#3a220c', 0], ['#0c0603', 1]], glow: '#ffb060', cam: 'eastern' },
};
SCENES.cards = (ctx, S) => {
  const t = S.t, P = S.P, M = CARD_MOOD[P.mood || 'warm'];
  radial(ctx, W / 2, H / 2, 1250, [[0, M.bg[0][0]], [1, M.bg[1][0]]]);
  glow(ctx, W / 2, 420, 900, M.glow, 0.16);
  dust(ctx, t, 31, 60, [0, 0, W, H], M.glow, 0.25, 1.6);
  if (P.mood === 'dark') { clouds(ctx, 9, t, { n: 5, y0: 700, y1: 1000, color: '#401010', alpha: 0.5, speed: 12 }); }
  const lines = S.lines;
  // the first line only introduces the set when its id is 'intro'; otherwise card i goes with line i
  const off = lines[0] && lines[0].id === 'intro' ? 1 : 0;
  // enemies_now: on the last line the three men give way to Mercédès and Albert
  const swapAt = S.id === 'enemies_now' ? S.at('albert') : null, sw = swapAt != null ? smooth(clamp((t - swapAt + 0.4) / 0.8)) : 0;
  const drawSet = (cards, fade, lineOf) => {
    const n = cards.length, cw = n === 1 ? 380 : 320, ch = n === 1 ? 480 : 400, gap = n === 2 ? 600 : 560;
    cards.forEach(([who, name, role], i) => {
      const ln = lineOf(i); const st = ln ? Math.max(0, ln.start - 0.4) : 0.3 + i * 0.6;
      const a = E.out(clamp((t - st) / 1.0)) * fade; if (a <= 0.003) return;
      const x = n === 1 ? W / 2 : W / 2 + (i - (n - 1) / 2) * gap;
      const y = (n === 1 ? 440 : 450) + Math.sin(t * 0.6 + i * 2) * 6;
      // active card emphasis
      let act = 1;
      if (n > 1 && lineOf === mainLine) {
        const cur = lines.findIndex(l => t >= l.start - 0.3 && t <= l.end + 0.3);
        act = (cur === -1 || cur - off < 0 || cur - off >= n) ? 1 : (cur - off === i ? 1 : 0.55);
      }
      ctx.save(); ctx.globalAlpha = a * (0.45 + 0.55 * act);
      const sc = (0.92 + 0.08 * act) * (0.9 + 0.1 * a);
      ctx.translate(x, y + (1 - a) * 40); ctx.scale(sc, sc);
      cameo(ctx, 0, 0, cw, ch, who, { bg: M.cam });
      text(ctx, name, 0, ch / 2 + 92, { fam: 'Cinzel', size: n === 1 ? 50 : 40, weight: 600, ls: 3, color: '#f6e6c0', shadow: 'rgba(0,0,0,0.9)', blur: 12 });
      const roleLines = wrapLines(ctx, role, 480, { size: 32, style: 'italic' });
      roleLines.forEach((rl, j) => text(ctx, rl, 0, ch / 2 + 140 + j * 36, { size: 32, style: 'italic', color: rgba('#ead9b8', 0.9) }));
      ctx.restore();
    });
  };
  const mainLine = (i) => lines[i + off];
  drawSet(P.cards, 1 - sw, mainLine);
  if (sw > 0) drawSet([['mercedes_old', 'Mercédès', 'Countess de Morcerf, his wife'], ['albert', 'Albert de Morcerf', 'Their son']], sw, () => ({ start: swapAt }));
};

// ------------------------------------------------------------ quote card
SCENES.quoteCard = (ctx, S) => {
  const t = S.t, P = S.P;
  if (P.dark) { fillAll(ctx, '#010204'); dust(ctx, t, 77, 60, [0, 0, W, H], '#7fa0c8', 0.25, 1.4); radial(ctx, W / 2, H / 2, 900, [[0, '#0d1a2a', 0.8], [1, '#000', 0]]); }
  else { radial(ctx, W / 2, H / 2, 1200, [[0, '#2a1d12'], [1, '#060403']]); dust(ctx, t, 78, 50, [0, 0, W, H], '#f2d39a', 0.25, 1.4); }
  if (P.speaker === 'count') {
    ctx.save(); ctx.globalAlpha = 0.18; profile(ctx, 1500, 560, 520, 'count_hat', '#000'); ctx.restore();
  }
  const ln = S.lines[0]; const qs = P.quote; const size = qs.length > 120 ? 54 : qs.length > 70 ? 64 : 76;
  const lines = wrapLines(ctx, qs, P.speaker === 'count' ? 1200 : 1400, { size, style: 'italic', weight: 500 });
  const lh = size * 1.32, y0 = H / 2 - (lines.length - 1) * lh / 2 + 10;
  const startT = ln ? ln.start - 0.2 : 0.5, durT = ln ? ln.dur : 4;
  const totalChars = lines.reduce((a, l) => a + l.length, 0); let acc = 0;
  text(ctx, '“', W / 2 - (P.speaker === 'count' ? 150 : 0) - 0, y0 - lh - 10, { size: 160, color: rgba(PAL.gold, 0.55), alpha: smooth(clamp((t - startT + 0.6) / 1)) });
  lines.forEach((l, i) => {
    const st = startT + durT * (acc / totalChars) * 0.92; acc += l.length;
    const k = clamp((t - st) / Math.max(0.8, durT * l.length / totalChars));
    textReveal(ctx, l, W / 2 - (P.speaker === 'count' ? 150 : 0), y0 + i * lh, k, { size, style: 'italic', weight: 500, color: '#f7ecd6', spread: 0.6, rise: 6, shadow: 'rgba(0,0,0,0.7)', blur: 10 });
  });
  if (P.cite) text(ctx, P.cite.toUpperCase() + ' · THE COUNT OF MONTE CRISTO', W / 2 - (P.speaker === 'count' ? 150 : 0), y0 + lines.length * lh + 40, { fam: 'Cinzel', size: 24, ls: 6, color: rgba(PAL.gold2, 0.8), alpha: smooth(clamp((t - startT - durT) / 1)) });
};

// ------------------------------------------------------------ antique map
const PLACES = {
  marseille: [5.37, 43.30, 'Marseille'], naples: [14.25, 40.85, 'Naples'], smyrna: [27.14, 38.42, 'Smyrna'],
  elba: [10.33, 42.81, 'Elba'], paris: [2.35, 48.86, 'Paris'], livorno: [10.31, 43.55, 'Leghorn'],
  montecristo: [10.31, 42.335, 'Monte Cristo'], rome: [12.49, 41.9, 'Rome'], janina: [20.85, 39.66, 'Janina'],
  trieste: [13.77, 45.65, 'Trieste'], genoa: [8.93, 44.41, 'Genoa'],
};
function mapParch() {
  return cached('mapparch', W, H, (g) => {
    g.fillStyle = '#e7d6ae'; g.fillRect(0, 0, W, H);
    const r = mulberry32(12);
    for (let i = 0; i < 90; i++) radial(g, r() * W, r() * H, 80 + r() * 260, [[0, r() < 0.5 ? '#b89a62' : '#f3e6c4', 0.16], [1, '#b89a62', 0]]);
    radial(g, W / 2, H / 2, 1200, [[0.55, '#000', 0], [1, '#5a3a15', 0.55]]);
  });
}
function mapProject(view) {
  const cosl = Math.cos(view.lat * Math.PI / 180);
  return (lon, lat) => [W / 2 + (lon - view.lon) * view.s * cosl, H / 2 - (lat - view.lat) * view.s];
}
function drawMap(ctx, view, t, o = {}) {
  ctx.drawImage(mapParch(), 0, 0);
  const pr = mapProject(view);
  const path = new Path2D();
  for (const ring of GEO.rings) { ring.forEach((p, i) => { const [x, y] = pr(p[0], p[1]); i ? path.lineTo(x, y) : path.moveTo(x, y); }); path.closePath(); }
  // sea tint + water lines
  ctx.save(); ctx.fillStyle = rgba('#7d9a9a', 0.22); ctx.fillRect(0, 0, W, H); ctx.restore();
  ctx.save(); ctx.lineJoin = 'round';
  for (const [lw, a] of [[46, 0.05], [30, 0.07], [18, 0.1], [9, 0.14]]) { ctx.strokeStyle = rgba('#3d5a5a', a); ctx.lineWidth = lw; ctx.stroke(path); }
  ctx.fillStyle = '#efe0bb'; ctx.fill(path);
  ctx.globalAlpha = 0.5; ctx.fillStyle = '#e3cfa0'; ctx.fill(path); ctx.globalAlpha = 1;
  ctx.strokeStyle = rgba('#4a3418', 0.9); ctx.lineWidth = 1.6; ctx.stroke(path);
  ctx.restore();
  // graticule
  ctx.save(); ctx.strokeStyle = rgba('#6b5030', 0.18); ctx.lineWidth = 1;
  for (let lon = -10; lon <= 35; lon += 5) { const [x] = pr(lon, 0); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let lat = 30; lat <= 55; lat += 5) { const [, y] = pr(0, lat); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  // region labels
  const lab = (s, lon, lat, size, a = 0.55, ls = 10) => { const [x, y] = pr(lon, lat); text(ctx, s, x, y, { fam: 'IM Fell English SC', size: size * Math.min(1.6, view.s / 90), color: rgba('#4a3418', a), ls }); };
  lab('FRANCE', 2.5, 46.6, 44); lab('ITALIA', 12.8, 43.0, 40); lab('MARE MEDITERRANEUM', 9.0, 39.0, 34, 0.45, 14); lab('HISPANIA', -3.5, 40.5, 40); lab('GRÆCIA', 22.0, 39.4, 34); lab('AFRICA', 9.0, 34.6, 40, 0.4);
  return pr;
}
function compass(ctx, x, y, r, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = a; ctx.fillStyle = rgba('#4a3418', 0.85); ctx.strokeStyle = rgba('#4a3418', 0.85); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, TAU); ctx.stroke();
  for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, L = i % 2 ? r * 0.6 : r * 1.05; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(an - 0.12) * r * 0.2, Math.sin(an - 0.12) * r * 0.2); ctx.lineTo(Math.cos(an) * L, Math.sin(an) * L); ctx.lineTo(Math.cos(an + 0.12) * r * 0.2, Math.sin(an + 0.12) * r * 0.2); ctx.closePath(); i % 4 === 0 ? ctx.fill() : ctx.stroke(); }
  text(ctx, 'N', 0, -r * 1.15, { fam: 'IM Fell English SC', size: r * 0.4, color: '#4a3418' });
  ctx.restore();
}
function routeLine(ctx, pts, p, color = '#8a1c1c') {
  if (p <= 0) return null;
  let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  let want = L * p, x = pts[0][0], y = pts[0][1];
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.setLineDash([14, 10]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y);
  for (let i = 1; i < pts.length && want > 0; i++) {
    const d = seg[i - 1], k = Math.min(1, want / d);
    x = lerp(pts[i - 1][0], pts[i][0], k); y = lerp(pts[i - 1][1], pts[i][1], k); ctx.lineTo(x, y); want -= d;
  }
  ctx.stroke(); ctx.restore();
  return [x, y];
}
function mapPin(ctx, x, y, label, a, o = {}) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = o.color || '#8a1c1c'; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#f3e3b8'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, label, x + (o.dx || 0), y + (o.dy === undefined ? -22 : o.dy), { fam: 'IM Fell English', style: 'italic', size: o.size || 38, color: '#2e1f0e', align: o.align || 'center', shadow: 'rgba(240,225,190,0.9)', blur: 8 });
  ctx.restore();
}
function shipIcon(ctx, x, y, s, ang) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
  ctx.fillStyle = '#2e1f0e'; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.lineTo(12, 7); ctx.lineTo(-12, 7); ctx.fill();
  ctx.fillRect(-1, -22, 2, 22); ctx.fillStyle = '#f6ecd2'; ctx.beginPath(); ctx.moveTo(1, -20); ctx.quadraticCurveTo(14, -10, 1, -2); ctx.fill();
  ctx.restore();
}
function viewLerp(a, b, k) { return { lon: lerp(a.lon, b.lon, k), lat: lerp(a.lat, b.lat, k), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), k)) }; }
SCENES.map = (ctx, S) => {
  const t = S.t, P = S.P;
  if (P.route === 'elba') {
    const l1 = S.at('napoleon'), l2 = S.at('cost');
    const v0 = { lon: 15.5, lat: 41.2, s: 62 }, v1 = { lon: 10.4, lat: 42.8, s: 300 }, v2 = { lon: 6.5, lat: 45.5, s: 95 };
    const view = t < l2 - 1 ? viewLerp(v0, v1, E.inOut(clamp((t - l1 + 1.0) / 2.6))) : viewLerp(v1, v2, E.inOut(clamp((t - l2 + 1) / 2.4)));
    const pr = drawMap(ctx, view, t);
    const pts = ['smyrna', 'naples', 'elba', 'marseille'].map(k => pr(PLACES[k][0], PLACES[k][1]));
    const rp = clamp((t - 0.6) / Math.max(2, l1 - 1.2));
    const head = routeLine(ctx, pts, rp);
    ['smyrna', 'naples', 'elba', 'marseille'].forEach((k, i) => mapPin(ctx, pts[i][0], pts[i][1], PLACES[k][2], smooth(clamp(rp * 3 - i * 0.9 + 0.2)), { size: 34 }));
    if (head && rp < 1) shipIcon(ctx, head[0], head[1] - 6, 1.6, 0);
    // Napoleon on Elba
    const ka = smooth(clamp((t - l1 - 1.2) / 1.2)) * (1 - smooth(clamp((t - l2 + 0.5) / 1)));
    if (ka > 0) {
      const [ex, ey] = pr(10.25, 42.78);
      ctx.save(); ctx.globalAlpha = ka; cameo(ctx, ex - 380, ey - 130, 220, 280, 'napoleon', { bg: 'cream' });
      text(ctx, 'Napoleon, in exile on Elba', ex - 380, ey - 300, { size: 34, style: 'italic', color: '#2e1f0e', shadow: 'rgba(240,225,190,0.95)', blur: 10 });
      ctx.restore();
    }
    // the letter: Elba -> Paris
    const kl = clamp((t - l2 + 0.2) / 2.8);
    if (kl > 0) {
      const a = pr(10.33, 42.81), b = pr(2.35, 48.86);
      const head2 = routeLine(ctx, [a, [lerp(a[0], b[0], 0.5) + 60, lerp(a[1], b[1], 0.5) + 40], b], kl, '#1d3d6b');
      mapPin(ctx, b[0], b[1], 'Paris', smooth(clamp(kl * 2 - 1)), { color: '#1d3d6b' });
      if (head2) { ctx.save(); ctx.translate(head2[0], head2[1]); ctx.rotate(-0.2); ctx.fillStyle = '#f4ead2'; ctx.strokeStyle = '#3a2a14'; ctx.lineWidth = 2; ctx.fillRect(-26, -17, 52, 34); ctx.strokeRect(-26, -17, 52, 34); ctx.beginPath(); ctx.moveTo(-26, -17); ctx.lineTo(0, 4); ctx.lineTo(26, -17); ctx.stroke(); ctx.fillStyle = '#8a1c1c'; ctx.beginPath(); ctx.arc(0, 4, 6, 0, TAU); ctx.fill(); ctx.restore(); }
      text(ctx, 'A letter for Paris', W / 2, 1000, { size: 40, style: 'italic', color: '#2e1f0e', alpha: smooth(clamp(kl * 3 - 0.5)), shadow: 'rgba(240,225,190,0.95)', blur: 10 });
    }
    compass(ctx, 1700, 860, 90, 0.8);
  } else if (P.route === 'montecristo') {
    const v0 = { lon: 7.8, lat: 43.2, s: 120 }, v1 = { lon: 10.3, lat: 42.45, s: 900 };
    const view = viewLerp(v0, v1, E.inOut(clamp((t - S.dur * 0.55) / (S.dur * 0.4))));
    const pr = drawMap(ctx, view, t);
    const pts = [[5.37, 43.3], [6.5, 42.95], [8.6, 43.55], [10.31, 43.55], [10.15, 42.9], [10.31, 42.36]].map(p => pr(p[0], p[1]));
    const rp = clamp((t - 0.5) / (S.dur * 0.6));
    const head = routeLine(ctx, pts, rp);
    mapPin(ctx, pts[0][0], pts[0][1], 'Marseille', smooth(clamp(t)), { size: 34 });
    mapPin(ctx, pts[3][0], pts[3][1], 'Leghorn', smooth(clamp(rp * 2 - 0.5)), { size: 34 });
    const [mx, my] = pr(10.31, 42.335);
    if (rp > 0.85) {
      const k = smooth(clamp((rp - 0.85) / 0.15));
      ctx.save(); ctx.globalAlpha = k; ctx.strokeStyle = '#8a1c1c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(mx, my, 30 + (1 - k) * 60, 0, TAU); ctx.stroke(); ctx.restore();
      mapPin(ctx, mx, my, 'Isle of Monte Cristo', k, { size: 44, dy: -46 });
    }
    if (head && rp < 1) shipIcon(ctx, head[0], head[1] - 6, 1.6, 0);
    compass(ctx, 1700, 860, 90, 0.8);
  }
};

// ------------------------------------------------------------ relationship web
SCENES.web = (ctx, S) => {
  const t = S.t, P = S.P;
  radial(ctx, W / 2, H / 2, 1250, [[0, '#2a1c12'], [1, '#060403']]);
  dust(ctx, t, 55, 50, [0, 0, W, H], '#ffcf8a', 0.25, 1.5);
  if (P.phase === 'faria') {
    const center = [W / 2, 500];
    const qa = smooth(clamp((t - (S.at('q') || 1) + 0.3) / 0.8)) * (1 - smooth(clamp((t - (S.at('work') || 5) - 0.5) / 1)));
    if (qa > 0) text(ctx, 'Who would have gained by it?', W / 2, 160, { size: 62, style: 'italic', color: '#f3e3c0', alpha: qa });
    cameo(ctx, center[0], center[1], 260, 330, 'edmond', { bg: 'cream', alpha: smooth(clamp(t / 1)) });
    text(ctx, 'Edmond Dantès', center[0], center[1] + 230, { fam: 'Cinzel', size: 36, color: '#f6e6c0', alpha: smooth(clamp(t / 1)) });
    const who = [['danglars', 'Danglars', 'wanted his ship', 380, 300, 'Danglars'], ['fernand', 'Fernand', 'wanted his bride', 1540, 300, 'Fernand'],
      ['caderousse', 'Caderousse', 'saw it all, and kept quiet', 380, 760, 'Caderousse'], ['villefort', 'Villefort', 'buried him to save his father', 1540, 760, 'Villefort']];
    who.forEach(([k, name, why, x, y, word], i) => {
      const st = wordAt(S, 'work', word) - 0.3; const a = E.out(clamp((t - st) / 0.9)); if (a <= 0) return;
      ctx.save(); ctx.globalAlpha = a;
      ctx.strokeStyle = rgba('#b3262a', 0.85); ctx.lineWidth = 3; ctx.setLineDash([2, 0]);
      const ex = lerp(x, center[0], 0.62 * a), ey = lerp(y, center[1], 0.62 * a);
      ctx.beginPath(); ctx.moveTo(x + (center[0] > x ? 110 : -110), y); ctx.lineTo(ex, ey); ctx.stroke();
      cameo(ctx, x, y, 190, 240, k, { bg: 'dark' });
      text(ctx, name, x, y + 170, { fam: 'Cinzel', size: 32, color: '#f6e6c0' });
      text(ctx, why, x, y + 210, { size: 30, style: 'italic', color: '#e8c9a0' });
      ctx.restore();
    });
  } else {
    // the method: three enemies, three buried secrets
    const items = [['fernand_old', 'Morcerf', 'Janina', 'a betrayal in Greece'], ['danglars_old', 'Danglars', 'Money', 'his only love'], ['villefort_old', 'Villefort', 'Auteuil', 'a child in a garden']];
    // the Count looks down on all three
    const pa = smooth(clamp((t - 0.2) / 1.2));
    ctx.save(); ctx.globalAlpha = 0.85 * pa; profile(ctx, W / 2 - 30, 92, 86, 'count', '#c9a560'); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.35 * pa; ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2; ctx.setLineDash([3, 9]);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(W / 2, 228); ctx.lineTo(420 + i * 540, 272); ctx.stroke(); }
    ctx.restore();
    items.forEach(([k, name, secret, sub], i) => {
      const x = 420 + i * 540, y = 420;
      const a = E.out(clamp((t - 0.5 - i * 0.7) / 1)); if (a <= 0) return;
      ctx.save(); ctx.globalAlpha = a; cameo(ctx, x, y, 240, 300, k, { bg: 'dark' });
      text(ctx, name, x, y + 215, { fam: 'Cinzel', size: 38, color: '#f6e6c0' });
      const ks = smooth(clamp((t - S.dur * 0.25 - i * 1.4) / 1.2));
      // box with a lock opening
      ctx.translate(x, y + 330); ctx.globalAlpha = a * ks;
      ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.strokeRect(-150, -36, 300, 120);
      text(ctx, secret.toUpperCase(), 0, 20, { fam: 'Cinzel', size: 36, ls: 6, color: '#ffcf7a' });
      text(ctx, sub, 0, 64, { size: 30, style: 'italic', color: '#e8d2b0' });
      ctx.restore();
    });
  }
};

// ------------------------------------------------------------ end credits
SCENES.endCredits = (ctx, S) => {
  const t = S.t;
  fillAll(ctx, '#030303'); dust(ctx, t, 99, 70, [0, 0, W, H], '#f0d39a', 0.3, 1.5);
  const a0 = smooth(clamp((t - 0.3) / 1.4));
  text(ctx, 'THE COUNT OF MONTE CRISTO', W / 2, 240, { fam: 'Cinzel', size: 64, weight: 700, ls: 10, color: '#f3dc9a', alpha: a0, shadow: 'rgba(255,200,110,0.4)', blur: 24 });
  ornamentRule(ctx, W / 2, 290, 300, clamp((t - 0.8) / 1.5));
  const credits = [
    ['Based on the novel by', 'Alexandre Dumas  (1844–1846)'],
    ['Quotations from', 'the 1846 English translation, in the public domain'],
    ['Voices', 'Kokoro text-to-speech'],
    ['Music, sound and animation', 'composed and drawn in code for this film'],
  ];
  credits.forEach(([a, b], i) => {
    const st = 1.6 + i * 1.1; const k = smooth(clamp((t - st) / 1));
    text(ctx, a.toUpperCase(), W / 2, 420 + i * 130, { fam: 'Cinzel', size: 24, ls: 6, color: rgba(PAL.gold2, 0.85), alpha: k });
    text(ctx, b, W / 2, 465 + i * 130, { size: 42, style: 'italic', color: PAL.cream, alpha: k });
  });
  text(ctx, 'Thank you for watching', W / 2, 1000, { fam: 'Pinyon Script', size: 64, color: '#f6e2b0', alpha: smooth(clamp((t - 7) / 1.5)) });
};

// ============================================================ scene kit
const SBUF = mk(W, H), sbctx = SBUF.getContext('2d');
// several beats inside one shot: list = [[startTime, fn(ctx, localTime)], ...]
function beats(ctx, S, list, fade = 0.5, mode = 'cross') {
  const t = S.t; let i = 0;
  for (let j = 0; j < list.length; j++) if (t >= list[j][0]) i = j;
  const k = i > 0 ? clamp((t - list[i][0]) / fade) : 1;
  const draw = (g, j) => { g.save(); list[j][1](g, t - list[j][0]); g.restore(); };
  if (k >= 1) { draw(ctx, i); return; }
  if (mode === 'black') {
    if (k < 0.5) { draw(ctx, i - 1); ctx.fillStyle = `rgba(0,0,0,${smooth(k * 2)})`; ctx.fillRect(0, 0, W, H); }
    else { draw(ctx, i); ctx.fillStyle = `rgba(0,0,0,${smooth((1 - k) * 2)})`; ctx.fillRect(0, 0, W, H); }
    return;
  }
  draw(ctx, i - 1);
  sbctx.setTransform(1, 0, 0, 1, 0, 0); sbctx.globalAlpha = 1; sbctx.globalCompositeOperation = 'source-over';
  draw(sbctx, i);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = E.sine(k); ctx.drawImage(SBUF, 0, 0); ctx.restore();
}
// zoom keyframes: [[t, zoom, cx, cy], ...] -> applies the transform
function camKeys(ctx, t, keys, fit = false) {
  let a = keys[0], b = keys[0], k = 0;
  if (t >= keys[keys.length - 1][0]) { a = b = keys[keys.length - 1]; }
  else for (let i = 0; i < keys.length - 1; i++) if (t >= keys[i][0] && t < keys[i + 1][0]) { a = keys[i]; b = keys[i + 1]; k = E.inOut((t - a[0]) / (b[0] - a[0])); break; }
  const z = lerp(a[1], b[1], k); let cx = lerp(a[2], b[2], k), cy = lerp(a[3], b[3], k);
  // fit: never let the view run past the edges of the drawn frame
  if (fit && z >= 1) { const hw = W / (2 * z), hh = H / (2 * z); cx = clamp(cx, hw, W - hw); cy = clamp(cy, hh, H - hh); }
  ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-cx, -cy);
  return z;
}
// paper fibre texture over the frame
function paperTex(ctx, a = 0.06, comp = 'overlay') {
  const c = cached('paperTex', 1024, 1024, (g) => {
    const im = g.createImageData(1024, 1024); const d = im.data;
    for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) {
      const v = 128 + 60 * (fbm2(x / 90, y / 90, 4)) + 30 * noise2(x / 3.5, y / 7);
      const i = (y * 1024 + x) * 4; d[i] = d[i + 1] = d[i + 2] = clamp(v, 0, 255); d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
  ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = comp;
  ctx.fillStyle = ctx.createPattern(c, 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore();
}
function archPath(ctx, x, y, w, h) { // x centre, y top of arch
  const r = w / 2; ctx.moveTo(x - r, y + h); ctx.lineTo(x - r, y + r); ctx.arc(x, y + r, r, Math.PI, 0); ctx.lineTo(x + r, y + h); ctx.closePath();
}
// arched window showing `view(ctx)` (drawn full-frame, clipped), black frame and glazing bars
function archWindow(ctx, x, y, w, h, view, o = {}) {
  ctx.save(); ctx.beginPath(); archPath(ctx, x, y, w, h); ctx.clip(); view(ctx); ctx.restore();
  ctx.save(); ctx.strokeStyle = o.color || '#0b0806'; ctx.fillStyle = o.color || '#0b0806';
  ctx.lineWidth = o.frame || 16; ctx.beginPath(); archPath(ctx, x, y, w, h); ctx.stroke();
  ctx.lineWidth = o.bar || 6; ctx.beginPath();
  const cols = o.cols || 2, rows = o.rows || 4;
  for (let i = 1; i <= cols; i++) { const xx = x - w / 2 + (w * i) / (cols + 1); ctx.moveTo(xx, y + w * 0.2); ctx.lineTo(xx, y + h); }
  for (let j = 1; j <= rows; j++) { const yy = y + w / 2 + ((h - w / 2) * j) / (rows + 1); ctx.moveTo(x - w / 2, yy); ctx.lineTo(x + w / 2, yy); }
  ctx.moveTo(x, y); ctx.lineTo(x, y + w / 2); ctx.stroke();
  if (o.sill !== false) ctx.fillRect(x - w / 2 - 20, y + h, w + 40, 16);
  ctx.restore();
}
// rectangle window with grid panes
function rectWindow(ctx, x, y, w, h, view, o = {}) {
  ctx.save(); ctx.beginPath(); ctx.rect(x - w / 2, y, w, h); ctx.clip(); view(ctx); ctx.restore();
  ctx.save(); ctx.strokeStyle = o.color || '#0b0806'; ctx.lineWidth = o.frame || 14; ctx.strokeRect(x - w / 2, y, w, h);
  ctx.lineWidth = o.bar || 5; ctx.beginPath();
  const cols = o.cols || 2, rows = o.rows || 3;
  for (let i = 1; i < cols; i++) { const xx = x - w / 2 + (w * i) / cols; ctx.moveTo(xx, y); ctx.lineTo(xx, y + h); }
  for (let j = 1; j < rows; j++) { const yy = y + (h * j) / rows; ctx.moveTo(x - w / 2, yy); ctx.lineTo(x + w / 2, yy); }
  ctx.stroke(); ctx.restore();
}
// prison bars over a window opening
function bars(ctx, x, y, w, h, n = 4, color = '#050403', lw = 10) {
  ctx.save(); ctx.fillStyle = color;
  for (let i = 0; i < n; i++) { const xx = x + (w * (i + 0.5)) / n - lw / 2; ctx.fillRect(xx, y - 6, lw, h + 12); }
  ctx.fillRect(x - 6, y + h * 0.38, w + 12, lw * 0.8); ctx.restore();
}
// theatre swag curtain across the top and sides
function drapes(ctx, t, color = '#0b0706', o = {}) {
  ctx.save(); ctx.fillStyle = color;
  const top = o.top || 0, depth = o.depth || 120, n = o.n || 5, sway = Math.sin(t * 0.6) * 4;
  ctx.beginPath(); ctx.moveTo(-10, top - 10);
  for (let i = 0; i < n; i++) { const x0 = -10 + (W + 20) * i / n, x1 = -10 + (W + 20) * (i + 1) / n; ctx.lineTo(x0, top); ctx.quadraticCurveTo((x0 + x1) / 2, top + depth + sway, x1, top); }
  ctx.lineTo(W + 10, top - 10); ctx.closePath(); ctx.fill();
  if (o.sides !== false) {
    const sw = o.side || 170;
    ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(sw, -10); ctx.quadraticCurveTo(sw * 0.45 + sway, H * 0.45, sw * 0.75, H * 0.62); ctx.quadraticCurveTo(sw * 0.3, H * 0.8, sw * 0.5, H + 10); ctx.lineTo(-10, H + 10); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W + 10, -10); ctx.lineTo(W - sw, -10); ctx.quadraticCurveTo(W - sw * 0.45 - sway, H * 0.45, W - sw * 0.75, H * 0.62); ctx.quadraticCurveTo(W - sw * 0.3, H * 0.8, W - sw * 0.5, H + 10); ctx.lineTo(W + 10, H + 10); ctx.fill();
  }
  ctx.restore();
}
// table seen from the front with a cloth; returns top y
function tableFront(ctx, x0, x1, y, h, color = '#0b0806', o = {}) {
  ctx.save(); ctx.fillStyle = color;
  ctx.fillRect(x0, y, x1 - x0, 10);
  if (o.cloth !== false) {
    ctx.beginPath(); ctx.moveTo(x0 - 6, y + 6); ctx.lineTo(x1 + 6, y + 6); ctx.lineTo(x1 + 8, y + h);
    const n = Math.max(3, Math.round((x1 - x0) / 120));
    for (let i = n; i > 0; i--) { const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i - 1) / n; ctx.quadraticCurveTo((xa + xb) / 2, y + h - 26, xb - (i === 1 ? 8 : 0), y + h); }
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillRect(x0 + 20, y, 14, h); ctx.fillRect(x1 - 34, y, 14, h);
  }
  ctx.restore();
  return y;
}
function candelabra(ctx, x, y, s, t, color = '#0b0806', a = 1) {
  ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.ellipse(x, y, 22 * s, 6 * s, 0, 0, TAU); ctx.fill();
  ctx.fillRect(x - 3 * s, y - 80 * s, 6 * s, 80 * s);
  ctx.beginPath(); ctx.moveTo(x - 40 * s, y - 70 * s); ctx.quadraticCurveTo(x, y - 30 * s, x + 40 * s, y - 70 * s); ctx.stroke();
  const tips = [[x - 40 * s, y - 70 * s], [x, y - 82 * s], [x + 40 * s, y - 70 * s]];
  ctx.restore();
  tips.forEach(([cx, cy], i) => {
    ctx.fillStyle = color; ctx.fillRect(cx - 4 * s, cy - 26 * s, 8 * s, 26 * s);
    const fl = 0.85 + 0.15 * noise1(t * 7 + i * 3);
    glow(ctx, cx, cy - 34 * s, 160 * s * fl, '#ffb04a', 0.28 * a);
    flame(ctx, cx, cy - 26 * s, 9 * s, 24 * s * fl, t, i + 1, a);
  });
}
function bottle(ctx, x, y, s, color = '#0b0806') {
  ctx.save(); ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x - 12 * s, y); ctx.lineTo(x - 12 * s, y - 50 * s); ctx.quadraticCurveTo(x - 12 * s, y - 64 * s, x - 4 * s, y - 70 * s); ctx.lineTo(x - 4 * s, y - 92 * s);
  ctx.lineTo(x + 4 * s, y - 92 * s); ctx.lineTo(x + 4 * s, y - 70 * s); ctx.quadraticCurveTo(x + 12 * s, y - 64 * s, x + 12 * s, y - 50 * s); ctx.lineTo(x + 12 * s, y); ctx.fill(); ctx.restore();
}
function wineGlass(ctx, x, y, s, color = '#0b0806', hi = '#ffe2b0') {
  ctx.save(); ctx.fillStyle = color; ctx.beginPath();
  ctx.ellipse(x, y, 9 * s, 2.5 * s, 0, 0, TAU); ctx.fill(); ctx.fillRect(x - 1.5 * s, y - 22 * s, 3 * s, 22 * s);
  ctx.beginPath(); ctx.moveTo(x - 10 * s, y - 44 * s); ctx.quadraticCurveTo(x - 10 * s, y - 22 * s, x, y - 22 * s); ctx.quadraticCurveTo(x + 10 * s, y - 22 * s, x + 10 * s, y - 44 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(hi, 0.5); ctx.fillRect(x - 6 * s, y - 40 * s, 2 * s, 12 * s); ctx.restore();
}
function door(ctx, x, y, w, h, open, light, o = {}) {
  // x,y = top-left of opening; open 0..1; light = colour seen through the doorway
  ctx.save();
  if (open > 0) {
    const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, rgba(light, 0.95)); g.addColorStop(1, rgba(mixc(light, '#ffffff', 0.4), 1));
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    if (o.spill !== false) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * open;
      const fg = ctx.createLinearGradient(0, y + h, 0, y + h + 260); fg.addColorStop(0, rgba(light, 0.8)); fg.addColorStop(1, rgba(light, 0));
      ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w + 260 * open, y + h + 260); ctx.lineTo(x - 260 * open, y + h + 260); ctx.fill(); ctx.restore(); }
  }
  // the door leaf swings toward the viewer: shown as a narrowing panel on the hinge side
  const lw = w * (1 - open * 0.92);
  ctx.fillStyle = o.color || '#0b0806';
  ctx.fillRect(x - (o.hinge === 'right' ? -(w - lw) : 0), y, lw, h);
  ctx.lineWidth = 22; ctx.strokeStyle = o.color || '#0b0806'; ctx.strokeRect(x - 11, y - 11, w + 22, h + 11);
  ctx.restore();
}
function clockFace(ctx, x, y, r, hours, minutes, o = {}) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = o.face || '#efe3c4'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = o.ink || '#1a1209'; ctx.lineWidth = r * 0.05; ctx.stroke();
  ctx.fillStyle = o.ink || '#1a1209';
  const nums = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - Math.PI / 2; text(ctx, nums[i], Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76 + r * 0.06, { fam: 'Cinzel', size: r * 0.17, color: o.ink || '#1a1209' }); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; const r0 = i % 5 ? r * 0.92 : r * 0.88; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97); ctx.lineWidth = i % 5 ? r * 0.008 : r * 0.02; ctx.stroke(); }
  const hand = (a, L, w) => { ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-w, r * 0.1); ctx.lineTo(0, -L); ctx.lineTo(w, r * 0.1); ctx.closePath(); ctx.fill(); ctx.restore(); };
  hand(((hours % 12) + minutes / 60) / 12 * TAU, r * 0.5, r * 0.045);
  hand(minutes / 60 * TAU, r * 0.78, r * 0.03);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.05, 0, TAU); ctx.fill();
  ctx.restore();
}
// parchment sheet (cached by key); returns the canvas
function parchment(key, w, h, seed, o = {}) {
  return cached(key, w, h, (g) => {
    g.fillStyle = o.base || '#ecdcb4'; g.fillRect(0, 0, w, h);
    const r = mulberry32(seed);
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, rr = 30 + r() * 140; const gr = g.createRadialGradient(x, y, 0, x, y, rr); const c = r() < 0.5 ? (o.stain || '#b99a62') : '#f7ecd0'; gr.addColorStop(0, rgba(c, 0.15)); gr.addColorStop(1, rgba(c, 0)); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    const eg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
    eg.addColorStop(0, 'rgba(120,80,30,0)'); eg.addColorStop(1, rgba(o.edge || '#7a5524', 0.55)); g.fillStyle = eg; g.fillRect(0, 0, w, h);
    if (o.ruled) { g.strokeStyle = 'rgba(120,90,60,0.25)'; g.lineWidth = 1; for (let y = o.ruled[0]; y < h - 20; y += o.ruled[1]) { g.beginPath(); g.moveTo(20, y); g.lineTo(w - 20, y); g.stroke(); } }
  });
}
// quill pen silhouette with its nib at (x, y)
function quill(ctx, x, y, s = 1, ang = -0.9, color = '#1a120a') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18 * s, -3 * s); ctx.lineTo(18 * s, 3 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14 * s, 0); ctx.quadraticCurveTo(120 * s, -36 * s, 260 * s, -18 * s); ctx.quadraticCurveTo(140 * s, 10 * s, 14 * s, 2 * s); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2.2 * s; ctx.beginPath(); ctx.moveTo(14 * s, 0); ctx.lineTo(250 * s, -12 * s); ctx.stroke();
  ctx.restore();
}
// splash crown of water; k = 0..1 progress after impact
function splash(ctx, x, y, k, size = 1, color = '#e8f2ff', seed = 4) {
  if (k <= 0 || k >= 1) return;
  const r = mulberry32(seed);
  ctx.save();
  const up = Math.sin(Math.min(1, k * 1.5) * Math.PI) * 250 * size;
  const wid = 70 * size * (0.7 + k * 0.9), fade = 1 - k;
  // spikes of the crown, leaning outward
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n, xx = x + (a - 0.5) * 2 * wid, lean = (a - 0.5) * 1.3;
    const hh = up * (0.35 + 0.65 * Math.sin(a * Math.PI)) * (0.55 + 0.45 * r());
    const w0 = (8 + r() * 10) * size, tx = xx + lean * hh * 0.5, ty = y - hh;
    const gr = ctx.createLinearGradient(0, ty, 0, y);
    gr.addColorStop(0, rgba(color, 0.95 * fade)); gr.addColorStop(1, rgba(color, 0.12 * fade));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(xx - w0, y); ctx.quadraticCurveTo(xx + lean * hh * 0.15 - w0 * 0.25, y - hh * 0.6, tx, ty);
    ctx.quadraticCurveTo(xx + lean * hh * 0.15 + w0 * 0.25, y - hh * 0.6, xx + w0, y); ctx.fill();
    ctx.fillStyle = rgba(color, 0.9 * fade); ctx.beginPath(); ctx.arc(tx + lean * 8, ty - 8 * size, (3 + r() * 3) * size, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = color;
  for (let i = 0; i < 70; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.4, sp = (300 + r() * 600) * size;
    const tt = k * 1.4; const dx = Math.cos(a) * sp * tt, dy = Math.sin(a) * sp * tt + 900 * size * tt * tt;
    if (dy > 40) continue;
    ctx.globalAlpha = fade * 0.9; ctx.beginPath(); ctx.arc(x + dx, y + dy, (1.5 + r() * 4) * size, 0, TAU); ctx.fill();
  }
  // foam at the base
  ctx.globalAlpha = fade * 0.7;
  const fg = ctx.createRadialGradient(x, y, 0, x, y, 150 * size * (0.4 + k));
  fg.addColorStop(0, rgba(color, 0.9)); fg.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(x, y + 2, 150 * size * (0.4 + k), 20 * size * (0.5 + k), 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = fade * 0.6; ctx.strokeStyle = color; ctx.lineWidth = 3 * size;
  ctx.beginPath(); ctx.ellipse(x, y + 4, 160 * size * (0.3 + k * 1.5), 22 * size * (0.3 + k), 0, 0, TAU); ctx.stroke();
  ctx.restore();
}
// smooth step-in/hold/step-out helper: 0 before a, ramps to 1 by a+fi, holds, ramps out before b
function win(t, a, b, fi = 0.5, fo = 0.5) { return smooth(clamp((t - a) / fi)) * smooth(clamp((b - t) / fo)); }
// hand silhouette (sleeve + fist) reaching from off-frame; tip at (x,y), ang = direction it points
function handSil(ctx, x, y, s, ang, color = '#0b0806', o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(-30 * s, 0, 34 * s, 22 * s, 0, 0, TAU); ctx.fill();               // fist
  ctx.beginPath(); ctx.ellipse(-8 * s, -14 * s, 16 * s, 8 * s, -0.3, 0, TAU); ctx.fill();         // finger
  ctx.beginPath(); ctx.ellipse(-12 * s, 10 * s, 14 * s, 7 * s, 0.3, 0, TAU); ctx.fill();          // thumb
  ctx.fillRect(-60 * s - 700 * s, -24 * s, 700 * s, 48 * s);                                       // forearm
  if (o.cuff) { ctx.fillStyle = o.cuff; ctx.beginPath(); ctx.moveTo(-58 * s, -28 * s); ctx.lineTo(-80 * s, -32 * s); ctx.lineTo(-84 * s, 32 * s); ctx.lineTo(-58 * s, 28 * s); ctx.fill(); }
  ctx.restore();
}

// a stone rampart seen end-on: wall from the left edge to x1, crenellated top at y=top, sinking into rocks
function rampart(ctx, x1, top, base, color = '#020307', o = {}) {
  const r = mulberry32(o.seed || 21);
  ctx.save(); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(-20, base); ctx.lineTo(-20, top - 40);
  let x = -20;
  while (x < x1 - 30) { ctx.lineTo(x, top - 40); ctx.lineTo(x + 46, top - 40); ctx.lineTo(x + 46, top); ctx.lineTo(Math.min(x1, x + 78), top); x += 78; if (x < x1 - 30) ctx.lineTo(x, top); }
  ctx.lineTo(x1, top - 40); ctx.lineTo(x1 + 10, top - 40); ctx.lineTo(x1 + 10, top + 12); ctx.lineTo(x1, top + 12);
  ctx.lineTo(x1 + (base - top) * 0.07, base - 90);
  // rocks at the foot
  for (let xx = x1 + (base - top) * 0.07; xx < x1 + 260; xx += 30) ctx.lineTo(xx, base - 90 + (xx - x1) * 0.35 + r() * 30);
  ctx.lineTo(x1 + 270, base); ctx.closePath(); ctx.fill();
  if (o.lit) { // moonlight on the outer face
    ctx.strokeStyle = rgba(o.lit, 0.55); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1 + 1, top + 14); ctx.lineTo(x1 + 1 + (base - 90 - top) * 0.07, base - 92); ctx.stroke();
    ctx.globalAlpha = 0.12; ctx.strokeStyle = o.lit; ctx.lineWidth = 2;
    for (let yy = top + 40; yy < base - 100; yy += 46) { ctx.beginPath(); ctx.moveTo(x1 - 140 - r() * 120, yy); ctx.lineTo(x1, yy); ctx.stroke(); }
  }
  ctx.restore();
}
// a burial sack, tied at the feet with a cannon ball on a cord
function sackShape(ctx, x, y, ang, s = 1, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const g = ctx.createLinearGradient(0, -34 * s, 0, 34 * s);
  g.addColorStop(0, o.light || '#e2d7bb'); g.addColorStop(1, o.dark || '#7d7159');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-92 * s, -8 * s);
  ctx.quadraticCurveTo(-94 * s, -30 * s, -62 * s, -32 * s);
  ctx.quadraticCurveTo(10 * s, -40 * s, 70 * s, -22 * s);
  ctx.lineTo(92 * s, -7 * s); ctx.lineTo(92 * s, 7 * s); ctx.lineTo(70 * s, 22 * s);
  ctx.quadraticCurveTo(10 * s, 40 * s, -62 * s, 32 * s);
  ctx.quadraticCurveTo(-94 * s, 30 * s, -92 * s, 8 * s);
  ctx.closePath(); ctx.fill();
  // coarse cloth: long creases along the body, a few short folds, a darker underside
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(50,40,28,0.32)'; ctx.lineWidth = 2.2 * s; ctx.lineCap = 'round';
  for (const [x0, y0, x1, y1, bend] of [[-78, -14, 40, -20, -6], [-60, 6, 64, 2, 5], [-30, 20, 50, 16, 4], [-84, -2, -40, -6, -3]]) {
    ctx.beginPath(); ctx.moveTo(x0 * s, y0 * s); ctx.quadraticCurveTo((x0 + x1) / 2 * s, (y0 + y1) / 2 * s + bend * s, x1 * s, y1 * s); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(50,40,28,0.22)'; ctx.lineWidth = 1.6 * s;
  for (const [x, y] of [[66, -16], [70, 12], [58, -4]]) { ctx.beginPath(); ctx.moveTo(x * s, y * s); ctx.lineTo((x + 12) * s, (y * 0.6) * s); ctx.stroke(); }
  const sh = ctx.createLinearGradient(0, 8 * s, 0, 40 * s); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = sh; ctx.fillRect(-100 * s, 0, 200 * s, 44 * s);
  ctx.restore();
  ctx.strokeStyle = o.rope || '#2a2218'; ctx.lineWidth = 4.5 * s;
  ctx.beginPath(); ctx.moveTo(80 * s, -15 * s); ctx.lineTo(80 * s, 15 * s); ctx.stroke();
  if (o.shot !== false) {
    ctx.lineWidth = 3.5 * s; ctx.beginPath(); ctx.moveTo(92 * s, 0); ctx.quadraticCurveTo(112 * s, 12 * s, 124 * s, 5 * s); ctx.stroke();
    ctx.fillStyle = '#0b0b0e'; ctx.beginPath(); ctx.arc(138 * s, 5 * s, 15 * s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
// a right hand holding a quill, nib at (x,y); the sleeve runs off to the lower right
function writingHand(ctx, x, y, s = 1, color = '#0b0705', o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  quill(ctx, 0, 0, 1.25, -0.98, color);
  ctx.fillStyle = color;
  // sleeve
  ctx.beginPath(); ctx.moveTo(168, -64); ctx.quadraticCurveTo(420, 40, 900, 330); ctx.lineTo(900, 700); ctx.lineTo(520, 700); ctx.quadraticCurveTo(330, 160, 196, 22); ctx.closePath(); ctx.fill();
  // hand
  ctx.beginPath();
  ctx.moveTo(14, -18);
  ctx.quadraticCurveTo(30, -46, 58, -66);      // index finger along the quill
  ctx.quadraticCurveTo(80, -84, 104, -86);     // knuckle
  ctx.quadraticCurveTo(146, -84, 176, -60);    // back of the hand to the wrist
  ctx.lineTo(198, 18);                         // wrist underside
  ctx.quadraticCurveTo(160, 40, 120, 36);      // little finger, curled
  ctx.quadraticCurveTo(96, 34, 80, 24);
  ctx.quadraticCurveTo(58, 26, 44, 12);        // middle finger resting on the page
  ctx.quadraticCurveTo(30, 4, 24, -4);         // thumb under the shaft
  ctx.closePath(); ctx.fill();
  // knuckle line catches a little light
  ctx.strokeStyle = rgba(o.hi || '#5a4630', 0.5); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(70, -76); ctx.quadraticCurveTo(110, -94, 160, -74); ctx.stroke();
  // lace cuff
  if (o.cuff !== false) {
    ctx.fillStyle = o.cuff || '#d9ccb0'; ctx.beginPath(); ctx.moveTo(172, -70);
    for (let i = 0; i <= 8; i++) { const k = i / 8, px = lerp(172, 206, k), py = lerp(-70, 30, k); ctx.quadraticCurveTo(px + 22, py - 4, px + 4, py + 6); }
    ctx.lineTo(222, 28); ctx.lineTo(194, -74); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
