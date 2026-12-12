/* part2.js — fourteen years in the Chateau d'If: the cell, the Abbé Faria, the treasure letter, the escape. */
'use strict';

const C2 = '#07060a';
const RIM_WIN = { dx: -3, dy: -2, color: '#ffe2a8', a: 0.5 };
const RIM_MOON = { dx: -3, dy: -1, color: '#a9bfe6', a: 0.5 };
const RIM_LAMPR = { dx: 3, dy: -1, color: '#ffbf6a', a: 0.6 };
const RIM_LAMPL = { dx: -3, dy: -1, color: '#ffbf6a', a: 0.6 };

Object.assign(PEOPLE, {
  edmond_beard: { nose: 0.13, hook: 0.0, lip: 0.4, chin: 0.02, hair: 'curly', beard: 'stubble', collar: 'plain' },
  prisoner: { nose: 0.13, hook: 0.05, lip: 0.35, chin: 0.02, hair: 'wild', beard: 'full', collar: 'plain', gaunt: 0.3 },
  scholar: { nose: 0.14, hook: 0.2, lip: 0.28, chin: 0.03, hair: 'long', beard: 'full', collar: 'plain', gaunt: 0.35 },
  faria_young: { nose: 0.14, hook: 0.25, lip: 0.2, chin: 0.0, hair: 'short', collar: 'robe', hat: 'abbe' },
});

// draw something at partial opacity as one flat silhouette (no overlaps showing through)
const FBUF = mk(W, H), fbctx = FBUF.getContext('2d');
function ghost(ctx, a, draw) {
  if (a <= 0.003) return;
  if (a >= 0.997) { draw(ctx); return; }
  fbctx.setTransform(1, 0, 0, 1, 0, 0); fbctx.globalAlpha = 1; fbctx.globalCompositeOperation = 'source-over';
  fbctx.clearRect(0, 0, W, H);
  fbctx.setTransform(ctx.getTransform());
  draw(fbctx);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= a; ctx.drawImage(FBUF, 0, 0); ctx.restore();
}
// a figure lying on its back: feet at (x, y), head toward side (-1 left, 1 right), face up
function lying(ctx, x, y, h, o, side = -1) {
  const th = side < 0 ? -Math.PI / 2 : Math.PI / 2;
  ctx.save(); ctx.translate(x, y); ctx.rotate(th);
  const r = figure(ctx, 0, 0, h, Object.assign({}, o, { dir: side < 0 ? 1 : -1, lie: true }));
  ctx.restore();
  const tr = (p) => lyingToWorld(x, y, side, p);
  return { nearHand: tr(r.nearHand), farHand: tr(r.farHand), head: tr(r.head), u: r.u };
}
// a lying figure's own frame <-> the scene
function lyingToWorld(x, y, side, [px, py]) { const th = side < 0 ? -Math.PI / 2 : Math.PI / 2, c = Math.cos(th), s = Math.sin(th); return [x + px * c - py * s, y + px * s + py * c]; }
function worldToLying(x, y, side, [wx, wy]) { const th = side < 0 ? -Math.PI / 2 : Math.PI / 2, c = Math.cos(th), s = Math.sin(th), dx = wx - x, dy = wy - y; return [dx * c + dy * s, -dx * s + dy * c]; }
// a lying figure reaching for a point in the scene
function reachLying(x, y, h, P, side, tx, ty) { const [lx, ly] = worldToLying(x, y, side, [tx, ty]); return reach(0, 0, h, P, lx, ly, side < 0 ? 1 : -1); }
function shoulderLying(x, y, h, P, side) { return lyingToWorld(x, y, side, shoulderAt(0, 0, h, P, side < 0 ? 1 : -1)); }
// pose sequence: segs = [[t0, pose or fn(t)], ...], blended over d seconds at each change
function seqPose(t, segs, d = 0.3) {
  let i = 0; for (let j = 0; j < segs.length; j++) if (t >= segs[j][0]) i = j;
  const ev = (s) => typeof s[1] === 'function' ? s[1](t) : pose(s[1]);
  if (i === 0) return ev(segs[0]);
  const k = smooth(clamp((t - segs[i][0]) / d));
  return k >= 1 ? ev(segs[i]) : mixPose(ev(segs[i - 1]), ev(segs[i]), k);
}

// ------------------------------------------------------------ the cell
const CELL = { win: [430, 150, 150, 120], bedX0: 120, bedX1: 650, bedY: 800, door: [1690, 330, 230, 560], spot: 1180, floor: 885 };
function tallies(ctx, n, x0, y0, perRow, color, s = 1, seed = 9) {
  const r = mulberry32(seed); ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / 5), j = i % 5;
    const gx = x0 + (g % perRow) * 70 * s + (r() - .5) * 4, gy = y0 + Math.floor(g / perRow) * 62 * s + (r() - .5) * 4;
    ctx.beginPath();
    if (j < 4) { ctx.moveTo(gx + j * 10 * s, gy); ctx.lineTo(gx + j * 10 * s + (r() - .5) * 3, gy + 40 * s); }
    else { ctx.moveTo(gx - 6 * s, gy + 32 * s); ctx.lineTo(gx + 40 * s, gy + 8 * s); }
    ctx.stroke();
  }
  ctx.restore();
}
function lightShaft(ctx, x0, y0, w0, x1, y1, w1, color, a, t, seed = 3) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.filter = 'blur(12px)';
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, a * 0.3));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + w0, y0); ctx.lineTo(x1 + w1, y1); ctx.lineTo(x1, y1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(color, a * 0.55); ctx.beginPath(); ctx.ellipse(x1 + w1 / 2, y1 + 6, w1 * 0.62, 26, 0, 0, TAU); ctx.fill();
  ctx.filter = 'none'; ctx.restore();
  dust(ctx, t, seed, 36, [Math.min(x0, x1), y0, Math.abs(x1 - x0) + w1, y1 - y0], color, a * 0.9, 2);
}
function cellDoor(ctx, x, y, w, h, grille = 0.3, num = 0) {
  ctx.save();
  ctx.fillStyle = '#030304'; ctx.beginPath(); archPath(ctx, x, y - 26, w + 52, h + 26); ctx.fill();
  ctx.fillStyle = '#1a140f'; ctx.beginPath(); archPath(ctx, x, y, w, h); ctx.fill();
  ctx.strokeStyle = '#0b0806'; ctx.lineWidth = 3;
  for (let i = 1; i < 5; i++) { const xx = x - w / 2 + i * w / 5; ctx.beginPath(); ctx.moveTo(xx, y + 24); ctx.lineTo(xx, y + h); ctx.stroke(); }
  ctx.fillStyle = '#060506'; for (const k of [0.32, 0.74]) ctx.fillRect(x - w / 2, y + h * k, w, 16);
  ctx.fillStyle = 'rgba(160,150,140,0.35)';
  for (const k of [0.32, 0.74]) for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x - w / 2 + 18 + i * (w - 36) / 5, y + h * k + 8, 3.2, 0, TAU); ctx.fill(); }
  const gx = x - 34, gy = y + 116; ctx.fillStyle = rgba('#d8c7a0', grille); ctx.fillRect(gx, gy, 68, 50); bars(ctx, gx, gy, 68, 50, 3, '#050405', 6);
  if (num > 0) glow(ctx, x, y + h * 0.55 - 14, 120, '#ffe0a8', 0.35 * num);
  text(ctx, '34', x, y + h * 0.55, { fam: 'IM Fell English', size: 48, color: rgba('#f2e6cc', 0.32 + 0.6 * num) });
  ctx.restore();
}
function cellBed(ctx, x0, x1, y) {
  ctx.fillStyle = C2; ctx.fillRect(x0, y, x1 - x0, 24); ctx.fillRect(x0 + 18, y + 24, 18, CELL.floor + 20 - y - 24); ctx.fillRect(x1 - 36, y + 24, 18, CELL.floor + 20 - y - 24);
  const r = mulberry32(5); ctx.strokeStyle = C2; ctx.lineWidth = 3;
  for (let i = 0; i < 70; i++) { const x = x0 + 6 + r() * (x1 - x0 - 12); ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + (r() - 0.5) * 34, y - 6 - r() * 16); ctx.stroke(); }
}
function jugBowl(ctx, x, y, full = true) {
  ctx.fillStyle = C2;
  ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.quadraticCurveTo(x - 44, y - 50, x - 18, y - 74); ctx.lineTo(x - 18, y - 92); ctx.lineTo(x + 18, y - 92); ctx.lineTo(x + 18, y - 74); ctx.quadraticCurveTo(x + 44, y - 50, x + 26, y); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = C2; ctx.beginPath(); ctx.arc(x + 32, y - 60, 16, -1.4, 1.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 70, y - 34); ctx.lineTo(x + 150, y - 34); ctx.quadraticCurveTo(x + 140, y, x + 110, y); ctx.quadraticCurveTo(x + 80, y, x + 70, y - 34); ctx.fill();
  if (full) { ctx.beginPath(); ctx.ellipse(x + 110, y - 40, 34, 12, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 190, y - 12, 34, 14, 0.1, 0, TAU); ctx.fill(); }
}
function scratchFx(ctx, x, y, lt) {
  if (lt < 0 || lt > 1.4) return;
  const r = mulberry32(31);
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const k = clamp((lt - i * 0.15) / 1.1); if (k <= 0 || k >= 1) continue;
    ctx.strokeStyle = rgba('#e8dcc4', 0.28 * (1 - k)); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 30 + k * 170, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  }
  ctx.fillStyle = rgba('#cbbfa6', 0.7 * (1 - lt / 1.4));
  for (let i = 0; i < 18; i++) { const px = x + (r() - 0.5) * 50, d = r() * 0.4; const ft = clamp(lt - d); ctx.beginPath(); ctx.arc(px, y - 20 + 300 * ft * ft, 1.6 + r() * 1.6, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function flagstone(ctx, x, y, k) {
  if (k <= 0) return;
  glow(ctx, x, y, 360 * k, '#ffb45a', 0.55 * k); glow(ctx, x, y, 90, '#fff0c8', 0.6 * k);
  ctx.save(); ctx.translate(x + 92, y + 2); ctx.rotate(-1.15 * E.out(k)); ctx.translate(-92 * k * 0.3, 0);
  ctx.fillStyle = '#1b1714'; ctx.fillRect(-184, -26, 184, 26); ctx.fillStyle = rgba('#ffc27a', 0.5 * k); ctx.fillRect(-184, -3, 184, 3);
  ctx.restore();
}
function cellRoom(ctx, t, o = {}) {
  const day = o.day ?? 0.6, mn = o.mn ?? 0, lamp = o.lamp ?? 0;
  const base = mixc(mixc('#17181f', '#2d3a56', mn), '#7c6046', day);
  radial(ctx, 900, 600, 1350, [[0, mixc(base, '#ffffff', 0.06)], [0.6, mixc(base, '#000', 0.5)], [1, '#040405']]);
  if (lamp > 0) radial(ctx, o.lampX ?? 960, o.lampY ?? 780, 1000, [[0, '#b06a2a', 0.9 * lamp], [0.45, '#4a2a10', 0.55 * lamp], [1, '#000', 0]], 'lighter');
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(stoneTexture('cellM', 960, 540, [242, 234, 224], 11), -40, -40, W + 80, H + 80);
  ctx.restore();
  if (o.tally) tallies(ctx, o.tally, 150, 400, 7, rgba('#e6dccb', 0.32 + 0.25 * Math.max(day, lamp)));
  if (o.linen) linenStrips(ctx, t, o.linen);
  const fg = ctx.createLinearGradient(0, CELL.floor, 0, H); fg.addColorStop(0, 'rgba(0,0,0,0.5)'); fg.addColorStop(1, 'rgba(0,0,0,0.94)');
  ctx.fillStyle = fg; ctx.fillRect(-100, CELL.floor, W + 200, H - CELL.floor + 100);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(-100, CELL.floor - 4, W + 200, 6);
  if (o.chip) { // the hole Edmond scrapes at the foot of the wall
    const r = mulberry32(12), rad = 12 + 46 * o.chip;
    ctx.fillStyle = '#020202'; ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = Math.PI + i / 15 * Math.PI, q = rad * (0.75 + r() * 0.35); ctx.lineTo(CELL.spot - 20 + Math.cos(a) * q * 1.3, CELL.floor - 2 + Math.sin(a) * q); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = C2; ctx.beginPath(); ctx.moveTo(CELL.spot - 140, CELL.floor + 2); ctx.quadraticCurveTo(CELL.spot - 110, CELL.floor - 18 * o.chip, CELL.spot - 70, CELL.floor + 2); ctx.fill();
  }
  // the window, high up
  const [wx, wy, ww, wh] = CELL.win;
  ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
  if (mn > day) { vgrad(ctx, [[0, '#08101f'], [1, '#1e3150']], wy, wy + wh); moon(ctx, wx + ww * 0.68, wy + wh * 0.38, 16); }
  else vgrad(ctx, [[0, mixc('#2a3a56', '#9fc2e6', day)], [1, mixc('#3a4a66', '#f3e4c2', day)]], wy, wy + wh);
  ctx.restore();
  ctx.strokeStyle = C2; ctx.lineWidth = 16; ctx.strokeRect(wx - 8, wy - 8, ww + 16, wh + 16);
  bars(ctx, wx, wy, ww, wh, 3, C2, 11);
  const sa = (o.shaft ?? 1) * Math.max(day * 0.3, mn * 0.18);
  const sx = o.sx ?? 900;
  lightShaft(ctx, wx + 12, wy + wh, ww - 24, sx - 130, CELL.floor + 4, 260, day >= mn ? '#ffe3ae' : '#a9c1ea', sa, t);
  if (!o.noDoor) cellDoor(ctx, ...CELL.door, 0.12 + 0.3 * day + 0.15 * lamp, o.num || 0);
  if (!o.noBed) cellBed(ctx, CELL.bedX0, CELL.bedX1, CELL.bedY);
}
function linenStrips(ctx, t, a, o = {}) {
  const x0 = o.x0 ?? 760, x1 = o.x1 ?? 1560, y0 = o.y ?? 300, n = o.n ?? 7, L0 = o.len ?? 170, Lr = o.lenR ?? 90;
  ctx.save(); ctx.globalAlpha = a;
  ctx.strokeStyle = C2; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, y0 + 40, x1, y0 - 4); ctx.stroke();
  const r = mulberry32(14), step = (x1 - x0 - 120) / Math.max(1, n - 1);
  for (let i = 0; i < n; i++) {
    const x = x0 + 60 + i * step + (r() - 0.5) * 20, y = y0 + Math.sin((x - x0) / (x1 - x0) * Math.PI) * 19, len = L0 + r() * Lr, sway = Math.sin(t * 0.8 + i) * 4;
    ctx.save(); ctx.translate(x, y); ctx.rotate(sway * 0.01);
    ctx.fillStyle = mixc('#cdbf9f', '#8c7b5c', r()); ctx.fillRect(-16, 0, 32, len);
    ctx.fillStyle = 'rgba(40,25,10,0.55)'; for (let l = 14; l < len - 8; l += 11) ctx.fillRect(-11, l, 14 + r() * 8, 2);
    ctx.restore();
  }
  ctx.restore();
}
function clayLamp(ctx, x, y, t, a = 1) {
  ctx.fillStyle = C2; ctx.beginPath(); ctx.moveTo(x - 40, y); ctx.quadraticCurveTo(x - 30, y - 26, x + 10, y - 22); ctx.lineTo(x + 36, y - 30); ctx.quadraticCurveTo(x + 30, y - 8, x + 20, y); ctx.closePath(); ctx.fill();
  if (a > 0) { glow(ctx, x + 34, y - 44, 420, '#ffae4a', 0.35 * a); flame(ctx, x + 34, y - 30, 12, 34 * (0.9 + 0.1 * noise1(t * 6)), t, 3, a); }
}

// ------------------------------------------------------------ dungeon
SCENES.dungeon = (ctx, S) => {
  const ph = S.P.phase;
  ctx.save();
  if (ph === 'alone') dungeonAlone(ctx, S);
  else if (ph === 'years') dungeonYears(ctx, S);
  else if (ph === 'scratch') dungeonScratch(ctx, S);
  else if (ph === 'emerge') dungeonEmerge(ctx, S);
  else dungeonDeath(ctx, S);
  ctx.restore();
  vignette(ctx, 0.55);
};
function dungeonAlone(ctx, S) {
  const t = S.t;
  const trial = wordAt(S, '1', 'trial'), begs = wordAt(S, '1', 'begs'), rages = wordAt(S, '1', 'rages'), prays = wordAt(S, '1', 'prays');
  for (let i = 0; i < 6; i++) { const d = rages + i * 0.2; if (t > d && t < d + 0.18) shake(ctx, S, 5, d, 0.18); }
  camKeys(ctx, t, [[0, 1.0, 960, 540], [S.dur, 1.07, 1080, 560]]);
  const n34 = wordAt(S, '0', 'thirty-four');
  cellRoom(ctx, t, { day: 0.62, num: win(t, n34 - 0.2, n34 + 1.6, 0.3, 0.9) });
  jugBowl(ctx, 760, CELL.floor + 18, true);
  // he stands with his head down, paces, stops to think it through, then goes to the door
  const p0 = 4.6, p1 = 6.6, w0 = trial - 0.7, w1 = trial + 0.5;
  const x = t < p1 ? lerp(1035, 1210, E.inOut(clamp((t - p0) / (p1 - p0)))) : lerp(1210, 1520, E.inOut(clamp((t - w0) / (w1 - w0))));
  const dir = t < p0 ? -1 : t < prays - 0.1 ? 1 : -1;
  const p = seqPose(t, [
    [0, { head: -0.32, nua: 0.05, fua: -0.08 }],
    [p0, (tt) => walkPose((tt - p0) * 6, 0.8)],
    [p1, { head: 0.12, nua: 0.75, nfa: 1.6, fua: 0.1, ffa: 0.3, lean: 0.03 }],
    [w0, (tt) => walkPose((tt - w0) * 7, 0.9)],
    [w1, (tt) => pose({ nua: 1.75 + 0.4 * Math.max(0, Math.sin((tt - w1) * 13)), nfa: 0.45, lean: 0.05 })],
    [begs - 0.15, { kneel: 1, nua: 1.95, nfa: 0.35, fua: 1.75, ffa: 0.35, head: -0.25, lean: 0.12 }],
    [rages - 0.1, (tt) => pose({ nua: 2.0 + 0.5 * Math.sin(tt * 20), nfa: 0.3, fua: 2.0 + 0.5 * Math.sin(tt * 20 + 3.1), ffa: 0.3, lean: 0.14 })],
    [prays - 0.1, { kneel: 1, nua: 1.0, nfa: 1.7, fua: 0.9, ffa: 1.7, head: 0.32, lean: 0.06 }],
  ], 0.28);
  figure(ctx, x, CELL.floor + 20, 440, { who: 'edmond', outfit: 'sailor', color: C2, dir, pose: p, rim: dir < 0 ? RIM_WIN : { dx: 3, dy: -2, color: '#ffe2a8', a: 0.35 }, t });
}
function yearSnap(g, i, t, f, who) {
  const o = { who, outfit: 'sailor', color: C2, rim: RIM_WIN, t };
  const y = CELL.floor + 20;
  if (i === 0) figure(g, 640, y, 440, Object.assign(o, { dir: -1, pose: pose({ head: -0.35, nua: 2.4, nfa: 0.3, lean: -0.04 }) }));
  else if (i === 1) figure(g, 520, y, 440, Object.assign(o, { dir: 1, pose: pose({ sit: 1, lean: 0.35, head: 0.4, nua: 0.9, nfa: 1.3, fua: 0.8, ffa: 1.3 }) }));
  else if (i === 2) figure(g, lerp(820, 1380, f), y, 440, Object.assign(o, { dir: 1, pose: walkPose(t * 6.5, 0.85) }));
  else if (i === 3) figure(g, 700, y, 440, Object.assign(o, { dir: -1, pose: pose({ nua: 2.25, nfa: 0.2, head: -0.1, lean: 0.06 }) }));
  else if (i === 4) lying(g, 600, CELL.bedY - 30, 430, Object.assign(o, { pose: pose({ head: 0.1, nua: 0.25, fua: 0.1 }) }), -1);
  else figure(g, 960, y, 440, Object.assign(o, { dir: -1, pose: pose({ kneel: 1, head: 0.35, nua: 1.0, nfa: 1.6, fua: 0.9, ffa: 1.6 }) }));
}
function dungeonYears(ctx, S) {
  const t = S.t, die = S.at('die') ?? 10, tl = die - 0.6, Pd = 1.55;
  if (t < tl) {
    const n = Math.floor(t / Pd), f = (t % Pd) / Pd;
    const day = clamp(Math.sin(f * Math.PI) * 1.25 - 0.1) * 0.85, mn = clamp(1 - day * 1.6) * 0.7;
    camKeys(ctx, t, [[0, 1.02, 960, 540], [tl, 1.06, 900, 560]]);
    cellRoom(ctx, t, { day, mn, sx: lerp(1250, 620, f), tally: Math.floor(lerp(6, 175, t / tl)) });
    jugBowl(ctx, 760, CELL.floor + 18, true);
    const who = n < 2 ? 'edmond' : n < 4 ? 'edmond_beard' : 'prisoner';
    const a = smooth(clamp(f / 0.2)) * smooth(clamp((1 - f) / 0.2));
    ghost(ctx, a * 0.95, (g) => yearSnap(g, n % 6, t, f, who));
  } else {
    const k = clamp((t - tl) / 1.4);
    camKeys(ctx, t, [[tl, 1.06, 900, 560], [S.dur, 1.3, 560, 690]]);
    cellRoom(ctx, t, { day: 0.3 - 0.12 * k, mn: 0.12, sx: 900, tally: 175 });
    jugBowl(ctx, 760, CELL.floor + 18, true);
    // turned to the wall, not eating
    const br = Math.sin(t * 1.4) * 0.012;
    lying(ctx, 600, CELL.bedY - 30, 430, { who: 'prisoner', outfit: 'sailor', color: C2, rim: RIM_WIN, pose: pose({ head: 0.25, nua: 0.3 + br, fua: 0.2, nth: 0.3, nsh: 0.6, fth: 0.25, fsh: 0.5 }), t }, -1);
    ctx.fillStyle = `rgba(0,0,0,${0.35 * k})`; ctx.fillRect(-200, -200, W + 400, H + 400);
  }
}
function dungeonScratch(ctx, S) {
  const t = S.t, hear = S.at('hear') ?? 0.6, dig = S.at('dig') ?? 7.7;
  beats(ctx, S, [
    [0, (g) => {
      camKeys(g, t, [[0, 1.0, 960, 540], [dig, 1.12, 860, 600]]);
      cellRoom(g, t, { day: 0, mn: 0.8, sx: 820, tally: 175 });
      jugBowl(g, 760, CELL.floor + 18, true);
      const lift = smooth(clamp((t - hear - 1.4) / 0.6)), look = smooth(clamp((t - hear - 3.4) / 0.5));
      lying(g, 600, CELL.bedY - 30, 430, { who: 'prisoner', outfit: 'sailor', color: C2, rim: RIM_MOON, pose: pose({ lean: 0.3 * lift + 0.35 * look, head: -0.15 * lift - 0.3 * look, nua: 0.15 + 0.6 * look, nfa: 0.8 * look, fua: -0.1 }), t }, -1);
      [3.0, 5.6].forEach(d => scratchFx(g, CELL.spot, CELL.floor - 40, t - hear - d));
    }],
    [dig - 0.5, (g) => {
      camKeys(g, t, [[dig - 0.5, 1.15, 1040, 640], [S.dur, 1.24, 1080, 660]]);
      cellRoom(g, t, { day: 0, mn: 0.8, sx: 820, tally: 175, chip: clamp((t - dig) / 5) });
      jugBowl(g, 760, CELL.floor + 18, false);
      const st = (t - dig) * 6;
      const p = pose({ kneel: 1, lean: 0.55, head: 0.25, nua: 1.0 + 0.4 * Math.sin(st), nfa: 0.9 + 0.3 * Math.sin(st + 1), fua: 0.7, ffa: 0.9 });
      figure(g, CELL.spot - 190, CELL.floor + 20, 430, { who: 'prisoner', outfit: 'sailor', color: C2, dir: 1, pose: p, rim: RIM_MOON, t });
      [2.5, 5.0].forEach(d => scratchFx(g, CELL.spot, CELL.floor - 40, t - dig - d));
      const r = mulberry32(Math.floor(st / Math.PI));
      if (Math.sin(st) > 0.6) { g.fillStyle = 'rgba(200,190,170,0.7)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(CELL.spot - 30 + (r() - 0.5) * 40, CELL.floor - 20 - r() * 30, 2 + r() * 2, 0, TAU); g.fill(); } }
    }],
  ], 0.6);
}
function dungeonEmerge(ctx, S) {
  const t = S.t, ah = S.at('ah') ?? 4.6, q = S.at('1') ?? 8.3, whoT = S.at('who') ?? 10;
  camKeys(ctx, t, [[0, 1.12, 1040, 640], [ah, 1.2, 1080, 650], [whoT, 1.12, 1020, 640], [S.dur, 1.18, 1020, 630]]);
  const lift = E.out(clamp((t - 1.6) / 0.9));
  const rise = E.inOut(clamp((t - 2.4) / 2.0)) * 0.55 + E.inOut(clamp((t - 6.0) / 1.8)) * 0.45;
  cellRoom(ctx, t, { day: 0, mn: 0.55, sx: 820, tally: 175, chip: 1, lamp: 0.5 * lift + 0.3 * rise, lampX: CELL.spot, lampY: CELL.floor - 40 });
  // Edmond: startled back from his digging, then facing the stranger
  const et = S.talk('EDMOND');
  const ep = seqPose(t, [
    [0, { kneel: 1, lean: 0.5, nua: 1.1, nfa: 0.8, head: 0.2 }],
    [1.7, { lean: -0.16, nua: 0.55, nfa: 2.0, fua: -0.45, ffa: 0.5, head: -0.12 }],
    [4.0, { lean: -0.05, nua: 0.3, nfa: 0.75, fua: -0.12, ffa: 0.3, head: 0.0 }],
    [q - 0.2, (tt) => pose({ lean: 0.03, nua: 0.35 + 0.45 * et, nfa: 0.55 + 0.35 * et, fua: -0.08, ffa: 0.25, head: -0.03 })],
  ], 0.35);
  const ex = lerp(CELL.spot - 190, 790, E.out(clamp((t - 1.7) / 0.8)));
  figure(ctx, ex, CELL.floor + 20, 440, { who: 'prisoner', outfit: 'sailor', color: C2, dir: 1, pose: ep, rim: RIM_LAMPR, t });
  // the Abbé comes up out of the floor with his little lamp
  const depth = (1 - rise) * 380;
  const ft = S.talk('FARIA');
  ctx.save(); ctx.beginPath(); ctx.rect(-400, -400, W + 800, CELL.floor + 400 + 2); ctx.clip();
  const fp = seqPose(t, [
    [0, { nua: 2.4, nfa: 0.4, fua: 2.3, ffa: 0.4, head: -0.2 }],
    [4.4, { nua: 1.3, nfa: 0.6, fua: 0.4, head: 0.05 }],
    [ah + 0.2, (tt) => pose({ nua: 1.2, nfa: 0.6, fua: 0.5 + 0.9 * ft * (0.5 + 0.5 * Math.sin(tt * 2.2)), ffa: 0.8, head: -0.08 + 0.05 * Math.sin(tt * 1.7), lean: 0.04 })],
    [whoT, (tt) => pose({ nua: 1.2, nfa: 0.6, fua: 0.6 + 1.0 * ft * (0.5 + 0.5 * Math.sin(tt * 1.9)), ffa: 0.7 + 0.3 * Math.sin(tt * 1.3), head: 0.04 * Math.sin(tt * 1.1), lean: 0.05 })],
  ], 0.35);
  figure(ctx, lerp(CELL.spot - 10, CELL.spot + 70, rise), CELL.floor + 20 + depth, 410, { who: 'faria', outfit: 'robe', color: C2, dir: -1, pose: fp, prop: 'lantern', rim: { dx: -3, dy: -1, color: '#ffc27a', a: 0.6 }, t });
  ctx.restore();
  flagstone(ctx, CELL.spot - 10, CELL.floor, lift);
}
function dungeonDeath(ctx, S) {
  const t = S.t, l1 = S.L('1'), sack = S.at('sack') ?? 15.4, vow = S.at('vow') ?? 21.4;
  const night = wordAt(S, '1', 'night'), med = wordAt(S, '1', 'medicine'), fail = wordAt(S, '1', "doesn't");
  beats(ctx, S, [
    [0, (g) => {
      camKeys(g, t, [[0, 1.05, 760, 600], [sack - 1, 1.22, 600, 640]]);
      const out = smooth(clamp((t - fail - 0.6) / 1.4));
      cellRoom(g, t, { day: 0, mn: 0.15, shaft: 0, lamp: 0.85 * (1 - out * 0.75), lampX: 1020, lampY: 860, tally: 0, noDoor: true, linen: 0.8 });
      // Faria on the bed
      const fit = t > night && t < med + 0.4 ? Math.sin(t * 38) * 0.06 * win(t, night, med + 0.4, 0.2, 0.3) : 0;
      const handUp = win(t, 2.0, fail + 0.2, 0.6, 0.5);
      lying(g, 200, CELL.bedY - 30, 410, { who: 'faria', outfit: 'robe', color: C2, rim: RIM_LAMPR, pose: pose({ lean: 0.12 + fit, head: 0.1 + fit * 2, nua: 0.2 + 1.2 * handUp, nfa: 0.4, fua: 0.1 }), t }, 1);
      // Edmond kneeling beside him
      const give = win(t, med - 0.2, fail - 0.3, 0.4, 0.5);
      const eh = figure(g, 790, CELL.floor + 20, 430, { who: 'scholar', outfit: 'sailor', color: C2, dir: -1, pose: pose({ kneel: 1, lean: 0.35 + 0.25 * give, head: 0.25, nua: 1.0 + 0.5 * give, nfa: 0.8 - 0.4 * give, fua: 0.6, ffa: 1.0 }), rim: RIM_LAMPR, t });
      clayLamp(g, 1010, CELL.floor + 18, t, 1 - out * 0.8);
      if (give > 0.1) { g.fillStyle = rgba('#b01c1c', give); g.beginPath(); g.ellipse(eh.nearHand[0] - 6, eh.nearHand[1] - 12, 8, 13, 0.5, 0, TAU); g.fill(); }
    }],
    [sack - 0.9, (g) => {
      // morning: the body sewn into a sack
      camKeys(g, t, [[sack - 0.9, 1.08, 700, 620], [vow, 1.16, 620, 640]]);
      cellRoom(g, t, { day: 0.38, mn: 0.3, sx: 760, tally: 0, noDoor: true, linen: 0.8 });
      sackShape(g, 390, CELL.bedY - 38, Math.PI, 2.6, { light: '#d2c6a8', dark: '#6f6550', shot: false });
      const sew = win(t, sack - 0.5, sack + 3.6, 0.3, 0.5), st = t * 7;
      if (sew > 0.01) figure(g, 760, CELL.floor + 20, 420, { outfit: 'coat', hat: 'cap', color: C2, dir: -1, pose: pose({ lean: 0.5, crouch: 0.2, squat: 1, nua: 1.1 + 0.3 * Math.sin(st), nfa: 0.9 + 0.3 * Math.sin(st + 1), fua: 0.9, ffa: 0.8, head: 0.3 }), rim: RIM_WIN, t });
      const leave = clamp((t - sack - 3.6) / 1.8);
      if (leave > 0 && leave < 1) figure(g, lerp(760, 1600, leave), CELL.floor + 20, 420, { outfit: 'coat', hat: 'cap', color: C2, dir: 1, pose: walkPose(t * 6.5, 0.9), t });
    }],
    [vow - 0.6, (g) => {
      // the vow: Edmond's face, the sack beyond
      const k = clamp((t - vow + 0.6) / 6);
      g.save(); camKeys(g, t, [[vow - 0.6, 1.0, 960, 540], [S.dur, 1.1, 900, 520]]);
      radial(g, 1300, 520, 1400, [[0, '#4a5a78'], [0.6, '#161b28'], [1, '#040406']]);
      paperTex(g, 0.06);
      ghost(g, 0.55, (h) => sackShape(h, 1380, 700, Math.PI + 0.05, 3.4, { light: '#9aa3b8', dark: '#2a3040', shot: false }));
      profile(g, 640, 430, 520, 'scholar', C2);
      g.restore();
      glow(g, 980, 380, 500, '#cfe0ff', 0.12 + 0.12 * k);
    }],
  ], 0.8, 'black');
}

// ------------------------------------------------------------ the lessons
function chalkPath(ctx, pts, p) {
  if (p <= 0) return;
  let total = 0; for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let left = total * clamp(p);
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length && left > 0; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d <= left) { ctx.lineTo(pts[i][0], pts[i][1]); left -= d; }
    else { const f = left / d; ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)); left = 0; }
  }
  ctx.stroke();
}
function ellipsePts(cx, cy, rx, ry, a0 = 0, a1 = TAU, n = 60, rot = 0) {
  const out = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]); }
  return out;
}
function chalkWord(ctx, s, x, y, p, o = {}) {
  if (p <= 0) return;
  ctx.save();
  const w = measure(ctx, s, { fam: o.fam || 'Reenie Beanie', size: o.size || 54 }) + 20;
  const al = o.align || 'center', x0 = al === 'left' ? x - 10 : x - w / 2;
  ctx.beginPath(); ctx.rect(x0, y - 80, w * clamp(p), 140); ctx.clip();
  text(ctx, s, x, y, { fam: o.fam || 'Reenie Beanie', size: o.size || 54, color: o.color || 'rgba(238,230,212,0.82)', align: al, shadow: 'rgba(255,240,210,0.35)', blur: 8 });
  ctx.restore();
}
// the wall: where each piece of chalk goes, and the open spaces left for the names
const LESSON_BOXES = [[180, 215, 500, 570], [415, 135, 600, 285], [620, 80, 1460, 262], [680, 285, 965, 582], [1050, 330, 1430, 537], [1560, 135, 1710, 422], [1500, 515, 1790, 592], [500, 560, 880, 920], [1060, 560, 1420, 920], [880, 760, 1060, 920]];
const LESSON_NAMES = ['Homer', 'Dante', 'Tacitus', 'Euclid', 'Newton', 'algebra', 'chemistry', 'Plutarch', 'English', 'German', 'Spanish', 'Greek', 'Latin', 'Machiavelli', 'Montaigne', 'astronomy', 'law', 'Thucydides', 'Shakespeare', 'botany'];
let LESSON_SPOTS = null;
function lessonSpots(ctx) {
  if (LESSON_SPOTS) return LESSON_SPOTS;
  const r = mulberry32(77), placed = [], boxes = LESSON_BOXES.slice();
  const hit = (b) => boxes.some(c => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]);
  for (const w of LESSON_NAMES) {
    const size = 30 + r() * 14, half = measure(ctx, w, { fam: 'Reenie Beanie', size }) / 2 + 10;
    for (let k = 0; k < 400; k++) {
      const x = 200 + half + r() * (1580 - 2 * half), y = 160 + r() * 580;
      const b = [x - half, y - size * 0.75, x + half, y + size * 0.3];
      if (!hit(b)) { placed.push({ w, x, y, size }); boxes.push(b); break; }
    }
  }
  return (LESSON_SPOTS = placed);
}
SCENES.lessons = (ctx, S) => {
  const t = S.t, l1 = S.at('1') ?? 14.5;
  const cue = (w) => wordAt(S, '0', w);
  const cLang = cue('languages'), cHist = cue('history'), cMath = cue('mathematics'), cSci = cue('science'), cPhil = cue('philosophy'), cLinen = cue('linen'), cBone = cue('fish');
  ctx.save();
  camKeys(ctx, t, [[0, 1.0, 960, 540], [l1 - 0.5, 1.03, 960, 530], [S.dur, 1.12, 1010, 540]]);
  cellRoom(ctx, t, { day: 0, mn: 0.08, shaft: 0, lamp: 0.95, lampX: 950, lampY: 840, tally: 0, noDoor: true, noBed: true });
  // his book, written on strips of shirt, hung up high to keep it from the damp
  linenStrips(ctx, t, smooth(clamp((t - cLinen + 0.4) / 0.8)), { x0: 640, x1: 1440, y: 96, n: 8, len: 100, lenR: 50 });
  // chalk on the wall
  ctx.save(); ctx.strokeStyle = 'rgba(238,230,212,0.78)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(255,240,210,0.35)'; ctx.shadowBlur = 6;
  const pL = clamp((t - cLang) / 1.6);
  [['mare', 250, 260], ['sea', 400, 330], ['Meer', 240, 410], ['la mer', 410, 470], ['el mar', 270, 540]].forEach(([w, x, y], i) => chalkWord(ctx, w, x, y, clamp(pL * 2.2 - i * 0.3), { size: 56 }));
  const pH = clamp((t - cHist) / 1.6);
  chalkPath(ctx, [[1610, 150], [1610, 330]], pH * 2); chalkPath(ctx, [[1660, 150], [1660, 330]], pH * 2 - 0.2); chalkPath(ctx, [[1585, 150], [1685, 150]], pH * 2 - 0.4); chalkPath(ctx, [[1575, 338], [1695, 338]], pH * 2 - 0.6);
  chalkWord(ctx, 'ROMA', 1635, 400, pH * 2 - 0.8, { fam: 'Cinzel', size: 40 });
  const pM = clamp((t - cMath) / 1.8);
  chalkPath(ctx, [[700, 480], [950, 480], [700, 300], [700, 480]], pM * 1.6);
  chalkWord(ctx, 'a² + b² = c²', 825, 550, pM * 1.6 - 0.6, { size: 50 });
  const pS = clamp((t - cSci) / 1.8), ox = 1240, oy = 432;
  if (pS > 0) { ctx.save(); ctx.fillStyle = 'rgba(238,230,212,0.8)'; ctx.globalAlpha = pS; ctx.beginPath(); ctx.arc(ox, oy, 14, 0, TAU); ctx.fill(); ctx.restore(); }
  [[60, 30], [110, 56], [170, 84]].forEach(([rx, ry], i) => {
    chalkPath(ctx, ellipsePts(ox, oy, rx, ry, 0, TAU, 50, -0.2), pS * 1.5 - i * 0.25);
    if (pS * 1.5 - i * 0.25 > 1) { const a = t * (0.9 - i * 0.25) + i * 2; ctx.save(); ctx.fillStyle = 'rgba(238,230,212,0.85)'; ctx.beginPath(); ctx.arc(ox + Math.cos(a) * rx * Math.cos(-0.2) - Math.sin(a) * ry * Math.sin(-0.2), oy + Math.cos(a) * rx * Math.sin(-0.2) + Math.sin(a) * ry * Math.cos(-0.2), 6, 0, TAU); ctx.fill(); ctx.restore(); }
  });
  chalkWord(ctx, 'Know thyself', 1645, 562, clamp((t - cPhil) / 1.4), { size: 52 });
  // year by year the wall fills
  const fill = clamp((t - l1 + 0.3) / 3.2);
  if (fill > 0) lessonSpots(ctx).forEach(({ w, x, y, size }, i) => chalkWord(ctx, w, x, y, clamp(fill * 2.2 - i * 0.06), { size, color: 'rgba(238,230,212,0.45)' }));
  ctx.restore();
  // the two of them by the lamp
  const st = (x) => { ctx.fillStyle = C2; ctx.fillRect(x - 46, CELL.floor - 100, 92, 14); ctx.fillRect(x - 40, CELL.floor - 86, 12, 106); ctx.fillRect(x + 28, CELL.floor - 86, 12, 106); };
  st(690); st(1250);
  clayLamp(ctx, 950, CELL.floor + 16, t, 1);
  // Faria points at each new thing on the wall, then talks it through
  const point = Math.max(...[cLang, cHist, cMath, cSci, cPhil].map(c => win(t, c - 0.15, c + 1.5, 0.35, 0.45)));
  const fg = Math.sin(t * 1.3), fp = mixPose(
    pose({ sit: 1, lean: 0.05, head: 0.03 * Math.sin(t * 0.9), nua: 0.85 + 0.3 * fg, nfa: 1.05 + 0.25 * Math.sin(t * 1.3 + 1), fua: 0.32, ffa: 1.05 }),
    pose({ sit: 1, lean: -0.04, head: -0.22, nua: 2.3, nfa: 0.12, fua: 0.32, ffa: 1.05 }), point);
  const fh = figure(ctx, 640, CELL.floor + 20, 410, { who: 'faria', outfit: 'robe', color: C2, dir: 1, pose: fp, rim: RIM_LAMPR, t });
  const pb = clamp((t - cBone) / 0.6) * (1 - clamp((t - cBone - 3.5) / 0.8));
  if (pb > 0) { ctx.save(); ctx.strokeStyle = rgba('#f4ead6', pb); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(fh.nearHand[0], fh.nearHand[1]); ctx.lineTo(fh.nearHand[0] + 34, fh.nearHand[1] - 26); ctx.stroke(); glow(ctx, fh.nearHand[0] + 20, fh.nearHand[1] - 14, 50, '#fff2d0', 0.5 * pb); ctx.restore(); }
  // Edmond listens, hands on his knees, eyes going where Faria points; years later he reads on his own
  const grown = smooth(clamp((t - l1 - 0.2) / 3.0));
  const eLook = -0.18 * point;
  ghost(ctx, 1 - grown, (g) => figure(g, 1260, CELL.floor + 20, 430, { who: 'edmond_beard', outfit: 'sailor', color: C2, dir: -1, pose: pose({ sit: 1, lean: 0.12, head: 0.1 + eLook, nua: 0.42, nfa: 1.0, fua: 0.36, ffa: 1.02 }), rim: RIM_LAMPL, t }));
  ghost(ctx, grown, (g) => figure(g, 1260, CELL.floor + 20, 445, { who: 'scholar', outfit: 'coat', color: C2, dir: -1, pose: pose({ sit: 1, lean: 0.04, head: 0.2, nua: 0.62, nfa: 1.45, fua: 0.36, ffa: 1.02 }), prop: 'book', rim: RIM_LAMPL, t }));
  ctx.restore();
  vignette(ctx, 0.55);
};

// ------------------------------------------------------------ the Spada letter
const SPADA_TEXT = [
  '... I have buried in a place he knows',
  'and has visited with me, that is, in the caves',
  'of the small island of Monte Cristo, all I',
  'possess of ingots, gold, money, jewels,',
  'diamonds, gems ... which may amount to nearly',
  'two millions of Roman crowns, and which he',
  'will find on raising the twentieth rock from',
  'the small creek to the east in a right line.',
  '25th April, 1498.            Caes. Spada',
];
const SPW = 1180, SPH = 700;
const SPMASK = mk(SPW, SPH), spmctx = SPMASK.getContext('2d');
function spadaPaper() {
  return cached('spadaPaper', SPW, SPH, (g) => {
    const r = mulberry32(51);
    g.save(); g.beginPath(); g.moveTo(10, 14);
    for (let x = 10; x <= SPW - 140; x += 40) g.lineTo(x, 10 + r() * 10);
    for (let y = 10; y <= SPH - 10; y += 26) g.lineTo(SPW - 150 + Math.sin(y * 0.05) * 30 + r() * 46, y);
    for (let x = SPW - 160; x >= 10; x -= 40) g.lineTo(x, SPH - 12 - r() * 10);
    g.closePath(); g.clip();
    g.drawImage(parchment('spadaBase', SPW, SPH, 21, { base: '#e6d3a6', stain: '#a88550' }), 0, 0);
    // scorched right edge
    const sg = g.createLinearGradient(SPW - 330, 0, SPW - 80, 0); sg.addColorStop(0, 'rgba(60,30,10,0)'); sg.addColorStop(1, 'rgba(40,18,4,0.95)');
    g.fillStyle = sg; g.fillRect(0, 0, SPW, SPH);
    g.restore();
  });
}
function spadaInk() {
  return cached('spadaInk', SPW, SPH, (g) => {
    SPADA_TEXT.forEach((s, i) => text(g, s, 70, 92 + i * 66, { fam: 'IM Fell English', style: 'italic', size: 40, align: 'left', color: '#5a2f10' }));
  });
}
function spadaPath(tau) {
  // where the flame sits on the paper (paper px) at time tau since the flame line began
  const rows = [[0.2, 0.15, 0.78], [0.5, 0.82, 0.12], [0.8, 0.12, 0.8]];
  const seg = 4.2; const i = Math.min(2, Math.max(0, Math.floor(tau / seg))), f = clamp((tau - i * seg) / seg);
  const [v, u0, u1] = rows[i];
  const vv = i < 2 && f > 0.85 ? lerp(v, rows[i + 1][0], smooth((f - 0.85) / 0.15)) : v;
  return [lerp(u0, u1, E.inOut(f)) * (SPW - 160), vv * SPH];
}
function spadaScrap(ctx, S, tau) {
  const t = S.t;
  fillAll(ctx, '#0a0604');
  radial(ctx, 960, 760, 1100, [[0, '#5a2e12'], [0.6, '#1c0e06'], [1, '#050302']]);
  // hot spot stays above the candle; the paper moves over it
  const [u, v] = spadaPath(Math.max(0, tau));
  const hx = 960, hy = 660;
  const px = hx - u, py = hy - v;
  // reveal mask: everywhere the flame has been
  spmctx.setTransform(1, 0, 0, 1, 0, 0); spmctx.clearRect(0, 0, SPW, SPH); spmctx.globalCompositeOperation = 'lighter';
  const n = 70;
  for (let i = 0; i <= n; i++) {
    const tt = Math.max(0, tau) * i / n; const [uu, vv] = spadaPath(tt);
    const g = spmctx.createRadialGradient(uu, vv, 0, uu, vv, 230); g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    spmctx.fillStyle = g; spmctx.fillRect(uu - 230, vv - 230, 460, 460);
  }
  spmctx.globalCompositeOperation = 'source-in'; spmctx.drawImage(spadaInk(), 0, 0); spmctx.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.translate(px, py); ctx.rotate(-0.03);
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 40; ctx.drawImage(spadaPaper(), 0, 0); ctx.shadowColor = 'transparent';
  ctx.drawImage(SPMASK, 0, 0);
  // the flame glowing through the paper
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const fl = 0.85 + 0.15 * noise1(t * 6);
  const hg = ctx.createRadialGradient(u, v, 0, u, v, 220 * fl); hg.addColorStop(0, 'rgba(255,190,90,0.55)'); hg.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = hg; ctx.fillRect(u - 240, v - 240, 480, 480);
  ctx.restore();
  ctx.restore();
  // candle below the paper
  candle(ctx, 960, hy + 150, 2.2, t, 1, 4);
  vignette(ctx, 0.6);
}
function spadaLibrary(ctx, S) {
  const t = S.t;
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 540], [9, 1.08, 1000, 520]]);
  radial(ctx, 960, 520, 1300, [[0, '#6a4426'], [0.6, '#2a180c'], [1, '#080503']]);
  archWindow(ctx, 1300, 120, 420, 640, (g) => {
    vgrad(g, [[0, '#2a2a52'], [0.5, '#b0645a'], [0.85, '#f0a868'], [1, '#f8d090']], 120, 760);
    sun(g, 1230, 690, 50, '#ffe2a0', 0.8);
    // Rome: St Peter's dome among roofs and pines
    g.fillStyle = '#24161c';
    g.beginPath(); g.ellipse(1360, 560, 70, 80, 0, Math.PI, 0); g.fill(); g.fillRect(1290, 560, 140, 60); g.fillRect(1354, 440, 12, 46); g.beginPath(); g.arc(1360, 436, 7, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(1270, 600, 26, 30, 0, Math.PI, 0); g.fill(); g.beginPath(); g.ellipse(1450, 600, 26, 30, 0, Math.PI, 0); g.fill();
    buildingRow(g, 7, 760, 40, 120, '#1a1016', { x0: 1080, x1: 1520, wmin: 40, wmax: 90 });
    umbrellaPine(g, 1150, 760, 210, '#140c10', 3); cypress(g, 1470, 760, 260, '#140c10');
  }, { cols: 2, rows: 4, color: INK });
  // shelves
  ctx.fillStyle = '#0d0805'; ctx.fillRect(80, 80, 760, 900);
  const r = mulberry32(17);
  for (let s = 0; s < 6; s++) { const y = 120 + s * 140; ctx.fillStyle = '#2e1d10'; for (let x = 110; x < 800;) { const w = 14 + r() * 20, h = 70 + r() * 54; ctx.fillRect(x, y + 112 - h, w - 3, h); x += w; } ctx.fillStyle = '#0d0805'; ctx.fillRect(80, y + 112, 760, 14); }
  ctx.fillStyle = INK; ctx.fillRect(-10, 980, W + 20, 120);
  // lectern with a great book, and the young Faria reading
  ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(1010, 690); ctx.lineTo(1170, 650); ctx.lineTo(1180, 676); ctx.lineTo(1020, 716); ctx.closePath(); ctx.fill(); ctx.fillRect(1080, 700, 22, 290); ctx.fillRect(1030, 972, 120, 16);
  ctx.fillStyle = '#e8d8b0'; ctx.save(); ctx.translate(1094, 664); ctx.rotate(-0.24); ctx.fillRect(-74, -16, 72, 10); ctx.fillRect(2, -16, 72, 10); ctx.restore();
  const turn = win(t, 4.0, 5.2, 0.3, 0.3);
  figure(ctx, 1260, 1000, 450, { who: 'faria_young', outfit: 'cassock', color: INK, dir: -1, pose: pose({ nua: 1.3 + 0.3 * turn, nfa: 0.5, fua: 1.0, ffa: 0.7, head: 0.3, lean: 0.08 }), rim: { dx: 3, dy: -1, color: '#ffc58a', a: 0.6 }, t });
  candle(ctx, 1010, 640, 1.0, t, 0.9, 2);
  ctx.restore();
  const a = smooth(clamp((t - 0.8) / 0.8)) * smooth(clamp((8.0 - t) / 0.8));
  if (a > 0) {
    ctx.save(); ctx.globalAlpha = a; ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 16;
    text(ctx, 'ROME', 120, H - 130, { fam: 'Cinzel', size: 34, weight: 600, align: 'left', ls: 6, color: PAL.paleGold });
    ctx.fillStyle = rgba(PAL.gold, 0.9); ctx.fillRect(120, H - 116, 200, 2);
    text(ctx, 'The library of the Spada family', 120, H - 76, { size: 32, style: 'italic', align: 'left', color: PAL.cream });
    ctx.restore();
  }
  vignette(ctx, 0.5);
}
function islandShape(ctx, x, y, s, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x - 300 * s, y);
  const pts = [[-260, -20], [-200, -60], [-150, -70], [-110, -120], [-60, -150], [-20, -210], [20, -230], [60, -190], [110, -170], [150, -110], [200, -80], [260, -30], [300, 0]];
  pts.forEach(([a, b]) => ctx.lineTo(x + a * s, y + b * s)); ctx.closePath(); ctx.fill();
}
function spadaGift(ctx, S, lt) {
  const t = S.t, L = S.L('yours');
  ctx.save(); camKeys(ctx, t, [[(L ? L.start : 23.7) - 0.9, 1.04, 880, 560], [S.dur, 1.14, 840, 560]]);
  cellRoom(ctx, t, { day: 0, mn: 0.05, shaft: 0, lamp: 0.85, lampX: 860, lampY: 840, tally: 0, noDoor: true });
  // the island appears on the wall like a vision
  const v = smooth(clamp((lt + 0.2) / 2.2));
  if (v > 0) {
    ctx.save(); ctx.globalAlpha = 0.75 * v; ctx.globalCompositeOperation = 'lighter';
    radial(ctx, 1240, 380, 520, [[0, '#6a4a1a', 0.9], [1, '#000', 0]], 'lighter');
    islandShape(ctx, 1240, 520, 1.35, 'rgba(255,214,140,0.38)');
    ctx.restore();
    text(ctx, 'MONTE CRISTO', 1240, 600, { fam: 'Cinzel', size: 38, ls: 12, color: '#f6deaa', alpha: v * 0.9, shadow: 'rgba(0,0,0,0.8)', blur: 12 });
    sparkles(ctx, t, 5, 22, [1000, 260, 480, 260], smooth(clamp((lt - 2.6) / 1.0)), '#ffe9b0', 12);
  }
  clayLamp(ctx, 1080, CELL.floor + 16, t, 1);
  // Faria half raised on the bed holds out the paper; Edmond leans in and takes it
  const FX = 200, FY = CELL.bedY - 30, FH = 400, EX = 780, EY = CELL.floor + 20, EH = 430;
  const fP = pose({ lean: 0.5, head: -0.25, fua: 0.2, ffa: 0.3 });
  const lean = 0.25 + 0.17 * win(lt, 2.9, 5.0, 0.9, 0.9) - 0.1 * smooth(clamp((lt - 5.0) / 1.0));
  const eP = pose({ kneel: 1, lean, head: 0.18, fua: 0.5, ffa: 0.9 });
  const SF = shoulderLying(FX, FY, FH, fP, 1), SE = shoulderAt(EX, EY, EH, eP, -1);
  const M = [lerp(SF[0], SE[0], 0.46), lerp(SF[1], SE[1], 0.46) - 26];          // where the hands meet
  const A = [SF[0] - 20, SF[1] - 104];                                          // paper held up over his chest
  const R = [SE[0] - 64, SE[1] - 12];                                           // Edmond reading it
  const out = smooth(clamp((lt - 2.8) / 1.2)), back = smooth(clamp((lt - 4.6) / 1.4));
  const fT = [lerp(lerp(A[0], M[0], out), A[0] + 30, back), lerp(lerp(A[1], M[1], out), A[1] + 80, back)];
  const fa = reachLying(FX, FY, FH, fP, 1, fT[0], fT[1]);
  const fr = lying(ctx, FX, FY, FH, { who: 'faria', outfit: 'robe', color: C2, rim: RIM_LAMPR, pose: Object.assign({}, fP, { nua: fa.ua, nfa: fa.fa }), t }, 1);
  const take = smooth(clamp((lt - 3.0) / 1.1)), read = smooth(clamp((lt - 4.5) / 1.3));
  const eT = [lerp(M[0], R[0], read), lerp(M[1], R[1], read)];
  const ea = reach(EX, EY, EH, eP, eT[0], eT[1], -1);
  const rest = { ua: 0.55, fa: 0.7 }, w = Math.max(take, read);
  const eh = figure(ctx, EX, EY, EH, { who: 'scholar', outfit: 'coat', color: C2, dir: -1, pose: Object.assign({}, eP, { nua: lerp(rest.ua, ea.ua, w), nfa: lerp(rest.fa, ea.fa, w) }), rim: RIM_LAMPR, t });
  const holder = lt < 4.35 ? fr.nearHand : eh.nearHand;
  ctx.save(); ctx.translate(holder[0], holder[1] - 10); ctx.rotate(-0.25); ctx.fillStyle = '#e2cf9e'; ctx.fillRect(-30, -22, 62, 40); ctx.fillStyle = 'rgba(60,30,10,0.8)'; ctx.fillRect(28, -22, 6, 40); ctx.restore();
  ctx.restore();
  vignette(ctx, 0.55);
}
SCENES.spadaLetter = (ctx, S) => {
  const t = S.t, fl = S.at('flame') ?? 9, yo = S.at('yours') ?? 23.7;
  beats(ctx, S, [
    [0, (g) => spadaLibrary(g, S)],
    [fl - 0.7, (g) => spadaScrap(g, S, t - fl - 0.4)],
    [yo - 0.9, (g, lt) => spadaGift(g, S, t - yo)],
  ], 0.8);
};

// ------------------------------------------------------------ the escape
function weaveTex() {
  return cached('weave', 960, 540, (g) => {
    const r = mulberry32(61);
    g.fillStyle = '#000'; g.fillRect(0, 0, 960, 540);
    for (let y = 0; y < 540; y += 9) { g.fillStyle = `rgba(255,230,190,${0.32 + r() * 0.2})`; g.fillRect(0, y, 960, 4 + r() * 2); }
    g.globalCompositeOperation = 'multiply';
    for (let x = 0; x < 960; x += 9) { g.fillStyle = `rgba(${150 + r() * 60},${130 + r() * 50},${110 + r() * 40},1)`; g.fillRect(x, 0, 4 + r() * 2, 540); }
    g.globalCompositeOperation = 'source-over';
  });
}
function crawlPose(t, amt = 1) {
  const s = Math.sin(t);
  return pose({ kneel: 1, lean: 1.25, head: -0.85, nua: 1.55 + 0.35 * s * amt, nfa: 0.12, fua: 1.55 - 0.35 * s * amt, ffa: 0.12, nth: 0.08 * s, fth: -0.08 * s });
}
function tunnelRock(ctx, t, scroll) {
  radial(ctx, 700, 620, 900, [[0, '#7a4a20'], [0.5, '#2a160a'], [1, '#050302']]);
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  const tex = stoneTexture('tunnel', 960, 540, [235, 225, 210], 23, false);
  const off = ((scroll % 1920) + 1920) % 1920;
  ctx.drawImage(tex, off - 1920, -40, 1920, 1160); ctx.drawImage(tex, off, -40, 1920, 1160);
  ctx.restore();
  // rock above and below the narrow passage
  const r = mulberry32(29);
  ctx.fillStyle = '#050403';
  ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(-10, 430);
  for (let x = -10; x <= W + 60; x += 60) ctx.lineTo(x, 430 + fbm1((x - scroll) * 0.004 + 3) * 70 + (r() - 0.5) * 10);
  ctx.lineTo(W + 60, -10); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-10, H + 10); ctx.lineTo(-10, 800);
  for (let x = -10; x <= W + 60; x += 60) ctx.lineTo(x, 800 + fbm1((x - scroll) * 0.004 + 9) * 50);
  ctx.lineTo(W + 60, H + 10); ctx.closePath(); ctx.fill();
}
function stitchSeam(ctx, t, p) {
  // close-up of the sack's mouth being sewn shut from inside, left to right
  fillAll(ctx, '#0b0805');
  radial(ctx, 900, 380, 1300, [[0, '#a98a5a'], [0.6, '#4a3a24'], [1, '#0a0805']]);
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.9;
  ctx.drawImage(weaveTex(), 0, 0, 960, 540, 0, 0, W, H); ctx.restore();
  const y = 560, x0 = 220, x1 = 1700, xe = lerp(x0, x1, p);
  // the gap, still open ahead of the needle
  ctx.fillStyle = '#050302'; ctx.beginPath(); ctx.moveTo(xe, y);
  for (let x = xe; x <= x1 + 60; x += 30) ctx.lineTo(x, y - 18 * clamp((x - xe) / 160) - Math.sin(x * 0.05) * 3);
  for (let x = x1 + 60; x >= xe; x -= 30) ctx.lineTo(x, y + 18 * clamp((x - xe) / 160) + Math.sin(x * 0.07) * 3);
  ctx.closePath(); ctx.fill();
  // seam already closed, with the stitches
  ctx.strokeStyle = 'rgba(40,28,14,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 - 60, y); ctx.lineTo(xe, y); ctx.stroke();
  ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 4;
  for (let x = x0; x < xe - 10; x += 46) { ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x + 22, y + 20); ctx.stroke(); }
  // the needle poking in and out
  const ph = (t * 1.6) % 1, out = Math.sin(ph * Math.PI);
  ctx.save(); ctx.translate(xe + 10, y - 6); ctx.rotate(-0.9);
  ctx.fillStyle = '#d9d9de'; ctx.fillRect(0, -3, 40 + 80 * out, 6); ctx.restore();
  ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(xe - 14, y + 18); ctx.quadraticCurveTo(xe + 20, y + 60 * out, xe + 10 + 50 * out, y - 50 * out - 6); ctx.stroke();
}
SCENES.escape = (ctx, S) => {
  const ph = S.P.phase;
  ctx.save();
  if (ph === 'swap') escSwap(ctx, S);
  else if (ph === 'dark') escDark(ctx, S);
  else if (ph === 'carry') escCarry(ctx, S);
  else if (ph === 'throw') escThrow(ctx, S);
  else if (ph === 'fall') escFall(ctx, S);
  else if (ph === 'underwater') escUnder(ctx, S);
  else if (ph === 'storm') escStorm(ctx, S);
  else escDawn(ctx, S);
  ctx.restore();
};
function escSwap(ctx, S) {
  const t = S.t, sew = S.at('sew') ?? 9.0;
  beats(ctx, S, [
    [0, (g) => {
      camKeys(g, t, [[0, 1.12, 640, 600], [3, 1.2, 600, 620]]);
      cellRoom(g, t, { day: 0, mn: 0.2, shaft: 0.6, lamp: 0.6, lampX: 900, lampY: 860, tally: 0, noDoor: true, linen: 0.6 });
      sackShape(g, 390, CELL.bedY - 38, Math.PI, 2.6, { light: '#cdbf9f', dark: '#5f5544', shot: false });
      const cut = clamp((t - 1.0) / 0.8);
      if (cut > 0) { g.strokeStyle = '#050302'; g.lineWidth = 7; g.beginPath(); g.moveTo(560, CELL.bedY - 60); g.lineTo(lerp(560, 230, cut), CELL.bedY - 64); g.stroke(); }
      const sl = smooth(clamp((t - 0.9) / 0.3)) * (1 - smooth(clamp((t - 1.9) / 0.3)));
      const eh = figure(g, 760, CELL.floor + 20, 440, { who: 'scholar', outfit: 'sailor', color: C2, dir: -1, pose: pose({ lean: 0.55, crouch: 0.2, squat: 1, nua: 1.3 + 0.2 * sl, nfa: 0.4 - 0.2 * sl, fua: 0.9, ffa: 0.8, head: 0.35 }), prop: 'knife', rim: RIM_LAMPR, t });
      if (sl > 0) glow(g, eh.nearHand[0] - 20, eh.nearHand[1], 40, '#ffffff', 0.7 * sl);
      clayLamp(g, 900, CELL.floor + 18, t, 0.8);
    }],
    [2.9, (g, lt) => {
      camKeys(g, t, [[2.9, 1.0, 960, 600], [6.5, 1.05, 960, 600]]);
      tunnelRock(g, t, lt * 70);
      const cp = crawlPose(lt * 3.2);
      figure(g, 760, 780, 380, { who: 'scholar', outfit: 'sailor', color: C2, dir: -1, pose: cp, rim: { dx: -3, dy: -1, color: '#ffb45a', a: 0.6 }, t });
      lying(g, 1500, 770, 360, { who: 'faria', outfit: 'robe', color: C2, pose: pose({ nua: 2.9, nfa: 0.2, fua: 2.8, head: 0.3 }), rim: { dx: -3, dy: -1, color: '#ffb45a', a: 0.45 } }, -1);
      g.strokeStyle = C2; g.lineWidth = 5; g.beginPath(); g.moveTo(880, 690); g.quadraticCurveTo(1000, 720, 1120, 740); g.stroke();
      clayLamp(g, 470, 790, t, 0.9);
    }],
    [6.2, (g, lt) => {
      camKeys(g, t, [[6.2, 1.1, 640, 620], [sew - 0.6, 1.16, 620, 630]]);
      cellRoom(g, t, { day: 0, mn: 0.7, sx: 820, tally: 175 });
      lying(g, 600, CELL.bedY - 30, 410, { who: 'faria', outfit: 'robe', color: C2, rim: RIM_MOON, pose: pose({ head: 0.3, nua: 0.3, fua: 0.2 }) }, -1);
      // a blanket over him
      g.fillStyle = '#121118'; g.beginPath(); g.moveTo(170, CELL.bedY - 4); g.quadraticCurveTo(200, CELL.bedY - 70, 330, CELL.bedY - 66); g.quadraticCurveTo(500, CELL.bedY - 58, 610, CELL.bedY - 40); g.lineTo(630, CELL.bedY + 26); g.lineTo(160, CELL.bedY + 26); g.closePath(); g.fill();
      figure(g, 860, CELL.floor + 20, 440, { who: 'scholar', outfit: 'sailor', color: C2, dir: -1, pose: pose({ head: 0.35, nua: 0.15, fua: 0.0, lean: 0.06 }), rim: RIM_MOON, t });
    }],
    [sew - 0.6, (g) => stitchSeam(g, t, clamp((t - sew + 0.2) / 3.4))],
  ], 0.6);
  vignette(ctx, 0.6);
}
function escDark(ctx, S) {
  const t = S.t, d = S.dur;
  const steps = d - 4.5, key = d - 2.2;
  fillAll(ctx, '#000');
  const near = clamp((t - steps) / (key - steps));
  const lx = lerp(1800, 1150, near), la = clamp(0.12 + 0.5 * smooth(near) + (t > key ? 0.6 * Math.exp(-(t - key) * 3) : 0));
  ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
  const wt = weaveTex();
  ctx.drawImage(wt, 0, 0, 960, 540, 0, 0, W, H);
  ctx.restore();
  // keep the weave lit only where light comes through
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  const g = ctx.createRadialGradient(lx, 420, 0, lx, 420, 1100);
  g.addColorStop(0, `rgb(${Math.round(255 * la)},${Math.round(205 * la)},${Math.round(140 * la)})`); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // a guard's shadow crossing the light
  if (near > 0 && near < 1) { ctx.save(); ctx.filter = 'blur(30px)'; ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(lerp(1900, 700, near) - 120, 0, 240, H); ctx.filter = 'none'; ctx.restore(); }
  // the knife, held close
  const kg = smooth(clamp((t - 1.8) / 0.8)) * (1 - 0.6 * smooth(near));
  if (kg > 0) {
    ctx.save(); ctx.translate(760, 700); ctx.rotate(-0.5);
    ctx.fillStyle = rgba('#b8bcc8', 0.5 * kg); ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(300, -2); ctx.lineTo(320, 0); ctx.lineTo(300, 6); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill();
    const sp = ((t - 1.8) * 0.5) % 1; glow(ctx, 40 + sp * 260, 0, 30, '#ffffff', 0.6 * kg);
    ctx.restore();
  }
  vignette(ctx, 0.7);
}
function stormSky(ctx, t, hy, flash = 0) {
  vgrad(ctx, TOD.storm.sky, 0, hy + 2);
  clouds(ctx, 41, t * 6, { n: 7, w: 900, y0: 80, y1: 420, color: '#2b3542', alpha: 0.85, speed: 14 });
  if (flash > 0) { ctx.fillStyle = `rgba(200,215,240,${flash * 0.55})`; ctx.fillRect(0, 0, W, hy); }
}
function escCarry(ctx, S) {
  const t = S.t, tie = S.at('tie') ?? 8.7;
  const stop = tie - 0.6, kW = clamp(t / stop);
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 560], [stop, 1.05, 1080, 580], [S.dur, 1.15, 1150, 620]]);
  stormSky(ctx, t, 660);
  moon(ctx, 1500, 230, 34, 0.5);
  sea(ctx, t, 660, { top: '#1d2a36', bot: '#04080c', rough: 1.4 });
  // the parapet behind them and the walkway they stand on
  const r = mulberry32(19);
  ctx.fillStyle = '#05060a'; ctx.fillRect(-200, 700, W + 400, 400);
  for (let x = -200; x < W + 200; x += 120) ctx.fillRect(x, 640, 70, 70);
  ctx.fillStyle = 'rgba(120,140,170,0.15)'; ctx.fillRect(-200, 698, W + 400, 3);
  const g1x = lerp(380, 1020, kW), g2x = g1x + 380, bob = Math.sin(t * 6.5) * 5;
  const walking = t < stop;
  const lowered = smooth(clamp((t - stop) / 0.8));
  const wp = (ph) => walking ? Object.assign(walkPose(ph, 0.7), { nua: 2.6, nfa: 2.4, fua: 2.5, ffa: 2.3 }) : pose({ nua: lerp(2.6, 0.9, lowered), nfa: lerp(2.4, 0.4, lowered), lean: 0.25 * lowered, crouch: 0.35 * lowered, squat: 1 });
  const wind = 0.6 + 0.4 * Math.sin(t * 1.7);
  const h1 = figure(ctx, g1x, 812, 400, { outfit: 'coat', hat: 'cap', color: '#030305', dir: 1, pose: wp(t * 6.5), t, wind, rim: { dx: 2, dy: -1, color: '#8fa4c8', a: 0.35 } });
  const h2 = figure(ctx, g2x, 812, 410, { outfit: 'coat', hat: 'cap', color: '#030305', dir: walking ? 1 : -1, pose: wp(t * 6.5 + 2.6), t, wind, rim: { dx: 2, dy: -1, color: '#8fa4c8', a: 0.35 } });
  // the sack between their shoulders, then down at their feet
  const sxA = h1.nearHand[0], syA = h1.nearHand[1] + 18, sxB = walking ? h2.farHand[0] : h2.nearHand[0], syB = (walking ? h2.farHand[1] : h2.nearHand[1]) + 18;
  const mx = (sxA + sxB) / 2, my = lerp((syA + syB) / 2 + 10 + bob * 0.3, 790, lowered);
  const ang = lerp(Math.atan2(syB - syA, sxB - sxA), 0, lowered);
  sackShape(ctx, mx, my, ang, 1.9, { light: '#8f8a80', dark: '#2a2824', rope: '#050505', shot: false });
  // the lantern man ahead
  const lx = lerp(1000, 1560, kW) + 170 * smooth(clamp((t - stop + 0.3) / 1.2));
  const lw = t < stop + 0.9;
  figure(ctx, lx, 812, 395, { outfit: 'coat', hat: 'cap', color: '#030305', dir: lw ? 1 : -1, pose: lw ? Object.assign(walkPose(t * 6.5 + 1, 0.7), { nua: 1.0, nfa: 0.3 }) : pose({ nua: 1.45, nfa: 0.25, head: 0.15 }), prop: 'lantern', t, wind });
  // the shot tied on
  const tied = smooth(clamp((t - tie - 1.6) / 0.5));
  if (tied > 0) { ctx.save(); ctx.globalAlpha = tied; ctx.strokeStyle = '#050505'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(mx + 170, my); ctx.quadraticCurveTo(mx + 210, my + 30, mx + 236, my + 26); ctx.stroke(); ctx.fillStyle = '#050505'; ctx.beginPath(); ctx.arc(mx + 262, my + 24, 26, 0, TAU); ctx.fill(); ctx.restore(); }
  rain(ctx, t, 200, 0.22, 0.3, 30, '#9fb0c8', 8);
  ctx.restore();
  vignette(ctx, 0.6);
}
function escThrow(ctx, S) {
  const t = S.t, one = S.at('one') ?? 0.8, two = S.at('two') ?? 2.3, three = S.at('three') ?? 3.9;
  const keys = [[0, -0.5], [one + 0.3, 0.95], [(one + two) / 2 + 0.3, -0.85], [two + 0.3, 1.05], [(two + three) / 2 + 0.3, -0.95], [three + 0.3, 1.15]];
  let sw = keys[keys.length - 1][1];
  for (let i = 0; i < keys.length - 1; i++) if (t >= keys[i][0] && t < keys[i + 1][0]) { const k = (t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]); sw = lerp(keys[i][1], keys[i + 1][1], 0.5 - 0.5 * Math.cos(k * Math.PI)); break; }
  if (t < keys[0][0]) sw = keys[0][1];
  const rel = three + 0.3;
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 560], [S.dur, 1.06, 1000, 560]]);
  stormSky(ctx, t, 782);
  glow(ctx, 1380, 330, 420, '#8ea6d6', 0.3); moon(ctx, 1380, 330, 90, 0.9);
  clouds(ctx, 43, t * 10, { n: 4, w: 700, y0: 260, y1: 380, color: '#1b2430', alpha: 0.7, speed: 20 });
  sea(ctx, t, 780, { top: '#1b2a3a', bot: '#03070c', rough: 1.6, light: { x: 1380, color: '#c8d4ea', a: 0.5 } });
  const C = '#020307', rim = { dx: 3, dy: -1, color: '#a9bde6', a: 0.5 };
  const arm = 0.75 + 1.25 * sw, lean = 0.1 * sw;
  const a = figure(ctx, 560, 870, 470, { outfit: 'coat', hat: 'cap', color: C, dir: 1, rim, t, wind: 0.8, pose: pose({ nua: arm, nfa: 0.15, fua: arm - 0.12, ffa: 0.15, lean, nth: 0.18, fth: -0.22 }) });
  const b = figure(ctx, 690, 870, 485, { outfit: 'coat', hat: 'cap', color: C, dir: 1, rim, t, wind: 0.8, pose: pose({ nua: arm + 0.08, nfa: 0.12, fua: arm - 0.05, ffa: 0.12, lean: lean + 0.04, nth: 0.22, fth: -0.18 }) });
  rampart(ctx, 1060, 880, 1100, C, { lit: '#5a6f9c', seed: 5 });
  let sx = (a.nearHand[0] + b.nearHand[0]) / 2 + 70, sy = (a.nearHand[1] + b.nearHand[1]) / 2 + 40, sa = 0.25 * sw;
  if (t > rel) { const T = t - rel; sx += 900 * T; sy += -420 * T + 1200 * T * T; sa = T * 4; }
  sackShape(ctx, sx, sy, sa, 1.6, { light: '#7a7f8e', dark: '#1a1d26', rope: '#05060a' });
  ctx.restore();
  rain(ctx, t, 160, 0.2, 0.3, 30, '#9fb0c8', 9);
  vignette(ctx, 0.55);
}
function escFall(ctx, S) {
  const t = S.t, hit = 4.3;
  const tf = Math.min(t, hit);
  vgrad(ctx, [[0, '#04060c'], [1, '#0e1a2c']], 0, H);
  stars(ctx, 6, 120, t, H, 0.5);
  // rock face rushing up past the fall
  const fall = 260 * tf * tf, wallX = 470 + Math.sin(tf * 0.8) * 40;
  ctx.save(); ctx.beginPath(); ctx.rect(-10, -10, wallX, H + 20); ctx.clip();
  const tex = stoneTexture('ifwall', 480, 540, [70, 74, 86], 31);
  const off = ((-fall) % 1080 + 1080) % 1080;
  ctx.drawImage(tex, 0, 0, 480, 540, -10, off - 1080, wallX + 10, 1080); ctx.drawImage(tex, 0, 0, 480, 540, -10, off, wallX + 10, 1080);
  ctx.fillStyle = 'rgba(0,0,10,0.55)'; ctx.fillRect(-10, -10, wallX + 20, H + 20);
  ctx.restore();
  ctx.fillStyle = 'rgba(150,170,210,0.35)'; ctx.fillRect(wallX - 3, 0, 3, H);
  // wind streaks
  const r = mulberry32(5);
  ctx.save(); ctx.strokeStyle = 'rgba(200,215,240,0.25)'; ctx.lineWidth = 2;
  for (let i = 0; i < 40; i++) { const x = 520 + r() * 1400, y = ((r() * H - fall * (0.6 + r() * 0.6)) % H + H) % H, len = 40 + tf * 60; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + len); ctx.stroke(); }
  ctx.restore();
  // the sea comes up to meet it
  const seaY = lerp(1500, 520, E.in(clamp((t - 3.0) / (hit - 3.0))));
  if (seaY < H) sea(ctx, t, seaY, { top: '#1d3350', bot: '#03070d', rough: 1.4 });
  const sy = 470 + Math.sin(tf * 2) * 8;
  if (t < hit) sackShape(ctx, 1000, sy, 0.6 + tf * 2.6, 1.8, { light: '#8a8f9c', dark: '#1b1e28', rope: '#05060a' });
  else {
    const k = clamp((t - hit) / 0.6);
    splash(ctx, 1000, seaY + 4, k, 2.2, '#dfe9f6', 7);
    ctx.fillStyle = `rgba(235,242,255,${0.85 * (1 - k)})`; ctx.fillRect(0, 0, W, H);
  }
  vignette(ctx, 0.6);
}
function escUnder(ctx, S) {
  const t = S.t, kn = S.at('knife') ?? 8.3;
  const rip1 = kn + 1.6, rip2 = kn + 3.4;
  vgrad(ctx, [[0, '#2a6a78'], [0.35, '#0d3242'], [1, '#01070c']], 0, H);
  lightRays(ctx, 900, -200, Math.PI / 2, 0.7, 1300, '#9fe0e8', 0.12, 9, t);
  dust(ctx, t, 8, 90, [0, 0, W, H], '#a8d8e0', 0.35, 1.8);
  // sinking, then free
  const sink = 280 + t * 22;
  const freeK = clamp((t - rip1 - 0.6) / 1.4);
  const cut = t > rip2;
  const sackY = cut ? sink + 140 * (t - rip2) * (t - rip2) + 60 * (t - rip2) : sink;
  const wob = Math.sin(t * 3.1) * 0.06 * (t < rip1 ? 1 : 0.3);
  const bx = 960;
  // the rope and the cannon ball
  const ballY = cut ? sackY + 250 + 200 * (t - rip2) * (t - rip2) : sackY + 250;
  ctx.strokeStyle = '#04121a'; ctx.lineWidth = 5;
  if (!cut) { ctx.beginPath(); ctx.moveTo(bx, sackY + 160); ctx.lineTo(bx + Math.sin(t * 2) * 6, ballY - 30); ctx.stroke(); }
  ctx.fillStyle = '#02080c'; ctx.beginPath(); ctx.arc(bx + (cut ? 10 : 0), ballY, 34, 0, TAU); ctx.fill();
  // the sack, upright, head up
  ghost(ctx, cut ? clamp(1 - (t - rip2) / 2.5) : 1, (g) => {
    sackShape(g, bx, sackY, Math.PI / 2 + wob, 1.85, { light: '#5f7a80', dark: '#0f1f26', rope: '#04121a', shot: false });
    if (t > rip1) { const o = clamp((t - rip1) / 0.7); g.fillStyle = '#01070b'; g.beginPath(); g.ellipse(bx + 8, sackY - 40, 18 * o, 120 * o, 0, 0, TAU); g.fill(); }
  });
  if (t > rip1 - 0.25 && t < rip1 + 0.7) { const k = clamp((t - rip1 + 0.25) / 0.5); ctx.fillStyle = '#c8d6dc'; ctx.beginPath(); ctx.moveTo(bx + 20, sackY + 40 - 160 * k); ctx.lineTo(bx + 60, sackY + 30 - 160 * k); ctx.lineTo(bx + 20, sackY + 50 - 160 * k); ctx.fill(); }
  // Edmond comes out and kicks for the surface
  if (freeK > 0) {
    const up = cut ? E.in(clamp((t - rip2 - 0.2) / 3.0)) : 0;
    const ex = bx + 20, ey = sackY + 200 - freeK * 60 - up * 1200;
    const sw = Math.sin(t * 5);
    ghost(ctx, smooth(freeK), (g) => figure(g, ex, ey, 420, { who: 'scholar', outfit: 'sailor', color: '#020a0e', dir: 1, pose: pose({ nua: 2.9 + 0.2 * sw, nfa: 0.1, fua: 2.8 - 0.2 * sw, ffa: 0.1, nth: 0.3 * sw, fth: -0.3 * sw, nsh: 0.4, fsh: 0.4, head: -0.4 }), rim: { dx: 2, dy: -3, color: '#9fe0e8', a: 0.5 }, t }));
    // bubbles from him
    const r = mulberry32(3);
    ctx.save(); ctx.strokeStyle = 'rgba(200,240,250,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) { const b0 = r() * 3, life = ((t - rip1 + b0) % 3) / 3; const x = ex + (r() - 0.5) * 120 + Math.sin(t * 3 + i) * 10, y = ey - 380 - life * 500; ctx.globalAlpha = 1 - life; ctx.beginPath(); ctx.arc(x, y, 3 + r() * 9, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  // bubbles from the sack while he struggles
  const r2 = mulberry32(4);
  ctx.save(); ctx.strokeStyle = 'rgba(200,240,250,0.6)'; ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) { const b0 = r2() * 4, life = ((t + b0) % 4) / 4; const x = bx + (r2() - 0.5) * 80, y = sackY - 180 - life * 600; ctx.globalAlpha = (1 - life) * 0.8; ctx.beginPath(); ctx.arc(x, y, 2 + r2() * 6, 0, TAU); ctx.stroke(); }
  ctx.restore();
  vignette(ctx, 0.7, '#00060a');
}
function crestLine(ctx, t, base, amp, wl, sp, ph, color, w) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath();
  for (let x = -20; x <= W + 20; x += 16) { const y = waveY(x, t, base, amp, wl, sp, ph); if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
  ctx.stroke(); ctx.restore();
}
function escStorm(ctx, S) {
  const t = S.t, far = (S.at('0') ?? 1.4) + 6.0;
  const flash = Math.max(t > 1.0 ? Math.exp(-(t - 1.0) * 5) : 0, t > far ? 0.5 * Math.exp(-(t - far) * 4) : 0);
  const hy = 700;
  ctx.save(); camKeys(ctx, t, [[0, 1.05, 960, 560], [S.dur, 1.0, 960, 560]]);
  stormSky(ctx, t, hy, flash);
  // a tear in the clouds low over the sea; moonlight comes through it, so the swimmer shows against it
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const band = ctx.createLinearGradient(0, hy - 280, 0, hy);
  band.addColorStop(0, 'rgba(80,100,140,0)'); band.addColorStop(0.7, 'rgba(100,122,165,0.3)'); band.addColorStop(1, 'rgba(150,172,210,0.5)');
  ctx.fillStyle = band; ctx.fillRect(0, hy - 280, W, 282);
  ctx.restore();
  glow(ctx, 1260, hy - 60, 560, '#a8badc', 0.3);
  if (t > 0.95 && t < 1.35) lightning(ctx, 760, 0, hy - 40, 12, 1 - (t - 0.95) / 0.4);
  if (t > far - 0.05 && t < far + 0.3) lightning(ctx, 1600, 0, hy - 60, 13, 0.6 * (1 - (t - far + 0.05) / 0.35));
  chateauIf(ctx, 330, hy + 6, 0.6, mixc('#030406', '#6a7890', flash * 0.8), { lit: 1 });
  // the sea: a lit strip under the cloud break, then heavy swells
  vgrad(ctx, [[0, mixc('#56698a', '#c8d4ea', flash * 0.5)], [1, '#121b26']], hy, hy + 150);
  waveBand(ctx, t, hy + 10, 8, 240, 1.0, mixc('#2a394c', '#8fa4c8', flash * 0.3), 0, hy + 160);
  crestLine(ctx, t, hy + 10, 8, 240, 1.0, 0, 'rgba(190,206,232,0.3)', 2);
  // Edmond swimming: crawl stroke, head up, body at the surface
  const base = hy + 70, ex = 820 + t * 28, wy = waveY(ex, t, base, 40, 560, 1.4, 4.2);
  const h = 340, u = h / 100, lean = 1.25, stroke = t * 3.0, kick = Math.sin(t * 7);
  const wN = Math.PI / 2 - stroke, wF = wN + Math.PI;
  figure(ctx, ex, wy + 52 * u, h, { who: 'scholar', outfit: 'sailor', color: '#020407', dir: 1, pose: pose({ lean, head: -0.95, nua: wN + lean, nfa: 0.15, fua: wF + lean, ffa: 0.15, nth: 0.3 * kick, fth: -0.3 * kick }), rim: { dx: -3, dy: -2, color: '#b8c9e8', a: 0.6 + flash * 0.35 } });
  waveBand(ctx, t, base, 40, 560, 1.4, mixc('#0d1720', '#8fa4c8', flash * 0.25), 4.2);
  crestLine(ctx, t, base, 40, 560, 1.4, 4.2, 'rgba(205,218,240,0.5)', 3);
  // spray where his hand goes in
  const entry = ((stroke % Math.PI) + Math.PI) % Math.PI;
  if (entry < 0.5) { const k = entry / 0.5, r = mulberry32(Math.floor(stroke / Math.PI) + 3); ctx.fillStyle = `rgba(215,226,245,${0.7 * (1 - k)})`; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(ex + 95 + (r() - 0.5) * 60 + k * 30 * (r() - 0.3), wy - 10 - k * 50 * r() + k * k * 40, 2 + r() * 3, 0, TAU); ctx.fill(); } }
  if (t < 1.2) splash(ctx, ex, wy + 4, clamp(t / 1.2), 1.0, '#cfd9e6', 9);
  waveBand(ctx, t, hy + 230, 55, 700, 1.6, '#060b10', 1.3);
  crestLine(ctx, t, hy + 230, 55, 700, 1.6, 1.3, 'rgba(170,190,222,0.28)', 3);
  ctx.restore();
  rain(ctx, t, 420, 0.32, 0.32, 42, '#b9c6da', 5);
  if (flash > 0) { ctx.fillStyle = `rgba(220,230,255,${flash * 0.35})`; ctx.fillRect(0, 0, W, H); }
  vignette(ctx, 0.6);
}
function gull(ctx, x, y, s, t) {
  const f = Math.sin(t * 9) * 0.5;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = '#1a1420'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-26, -8 * f - 4); ctx.quadraticCurveTo(-12, -16 * f - 10, 0, 0); ctx.quadraticCurveTo(12, -16 * f - 10, 26, -8 * f - 4); ctx.stroke(); ctx.restore();
}
function escDawn(ctx, S) {
  const t = S.t, cannon = S.at('cannon') ?? 10.5, boom = cannon + 1.4;
  const hy = 640;
  ctx.save(); camKeys(ctx, t, [[0, 1.08, 760, 560], [8, 1.0, 960, 540], [S.dur, 1.04, 1080, 540]]);
  seaScene(ctx, S, 'dawn', { hy });
  // the fortress far off, and the cannon
  chateauIf(ctx, 170, hy + 4, 0.22, '#2a2436', { lit: 0 });
  if (t > boom) {
    const k = t - boom;
    if (k < 0.25) glow(ctx, 200, hy - 30, 60, '#fff0c0', 1 - k * 4);
    ctx.save(); ctx.globalAlpha = 0.55 * clamp(1 - k / 7); ctx.fillStyle = '#d8d0d8';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(205 + k * 10 + i * 9, hy - 32 - k * 6 - i * 5, 8 + k * 5 + i * 2, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // the bare rock
  rockIsland(ctx, 620, hy + 40, 420, 120, 7, '#120f18', { pow: 0.6 });
  waveBand(ctx, t, hy + 30, 6, 120, 0.8, rgba('#8a7a96', 0.5), 2);
  // the smugglers' boat
  const arr = E.out(clamp((t - 0.6) / 5.4));
  const leave = E.inOut(clamp((t - 9.0) / 10.0));
  const bx = lerp(2300, 980, arr) + leave * 900, by = hy + 56, s = 1.05;
  tartane(ctx, bx, by, s, t, { color: '#100c16', sailColor: '#f2dcc0', dir: t > 9.0 ? 1 : -1 });
  const bob = Math.sin(t * 1.3) * 3 * s, deck = by + bob - 28 * s;
  const lookBack = smooth(clamp((t - boom - 0.3) / 0.5));
  const sailors = [[-70, 1], [60, -1]];
  sailors.forEach(([dx, d0], i) => figure(ctx, bx + dx * s, deck, 230, { outfit: 'sailor', hat: 'cap', color: '#100c16', dir: lookBack > 0.5 ? -1 : d0, pose: pose({ nua: i === 0 && t > 5.6 && t < 8.2 ? 1.9 : 0.3, nfa: 0.3 }), t }));
  // Edmond: on the rock, then hauled aboard
  const haul = smooth(clamp((t - 6.4) / 1.6));
  const rockPos = [620, hy - 52], boatPos = [bx - 10 * s, deck];
  if (haul < 1) {
    const wave = t > 3.5 ? 0.5 + 0.5 * Math.sin(t * 6) : 0;
    const x = lerp(rockPos[0], boatPos[0], haul), y = lerp(rockPos[1], boatPos[1], haul) - Math.sin(haul * Math.PI) * 60;
    if (haul <= 0.01 && t < 3.5) lying(ctx, 520, hy - 50, 220, { who: 'scholar', outfit: 'sailor', color: '#100c16', pose: pose({ nua: 2.6, fua: 2.4 }) }, 1);
    else figure(ctx, x, y, 225, { who: 'scholar', outfit: 'sailor', color: '#100c16', dir: 1, pose: pose({ kneel: haul < 0.2 ? 1 - haul * 5 : 0, nua: 2.2 + 0.4 * wave, nfa: 0.3, fua: 0.4, head: -0.1 }), t });
  } else {
    figure(ctx, boatPos[0], boatPos[1], 225, { who: 'scholar', outfit: 'sailor', color: '#100c16', dir: lookBack > 0.5 ? -1 : 1, pose: pose({ nua: 0.2, head: lookBack > 0.5 ? 0.05 : -0.05 }), t });
  }
  waveBand(ctx, t, hy + 70, 8, 160, 1.0, rgba('#5a4a6a', 0.65), 5);
  gull(ctx, lerp(-100, 1100, clamp((t - 1.5) / 9)), 300 + Math.sin(t) * 20, 1.2, t);
  gull(ctx, lerp(-200, 900, clamp((t - 2.2) / 11)), 360 + Math.sin(t * 1.3) * 16, 0.9, t + 1);
  ctx.restore();
  vignette(ctx, 0.45);
}

// ------------------------------------------------------------ the mirror
SCENES.mirror = (ctx, S) => {
  const t = S.t, n19 = wordAt(S, '0', 'nineteen'), n33 = wordAt(S, '0', 'thirty-three'), l1 = S.at('1') ?? 11.5;
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 540], [l1 - 0.3, 1.04, 1040, 520], [S.dur, 1.18, 1080, 500]]);
  radial(ctx, 700, 420, 1500, [[0, '#d8a870'], [0.5, '#7a5030'], [1, '#1a0e06']]);
  paperTex(ctx, 0.07);
  // a window on the harbour, a shelf with the barber's things
  rectWindow(ctx, 300, 180, 330, 520, (g) => { vgrad(g, [[0, '#8fb8d8'], [1, '#f3e2c0']], 180, 700); ship(g, 300, 640, 0.35, t, { color: '#3a3040', sailColor: '#efe4d0' }); }, { cols: 2, rows: 3, color: INK });
  lightRays(ctx, 330, 300, 0.25, 0.5, 1400, '#fff0c8', 0.12, 6, t);
  ctx.fillStyle = INK; ctx.fillRect(600, 780, 640, 18);
  bottle(ctx, 660, 780, 0.8); bottle(ctx, 720, 780, 0.7); ctx.fillRect(1100, 740, 70, 40); ctx.beginPath(); ctx.arc(1135, 736, 26, Math.PI, 0); ctx.fill();
  // the mirror
  const mx = 1180, my = 460, mw = 460, mh = 580;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.fillStyle = '#7a5a26'; ctx.beginPath(); ctx.ellipse(mx, my, mw / 2 + 34, mh / 2 + 34, 0, 0, TAU); ctx.fill(); ctx.restore();
  ctx.strokeStyle = '#d8b25a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(mx, my, mw / 2 + 20, mh / 2 + 20, 0, 0, TAU); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.ellipse(mx, my, mw / 2, mh / 2, 0, 0, TAU); ctx.clip();
  radial(ctx, mx - 60, my - 80, 520, [[0, '#f2e6cc'], [0.7, '#b9a684'], [1, '#6a5a40']]);
  const shave = smooth(clamp((t - 2.2) / 4.2));
  ghost(ctx, 1 - shave, (g) => profile(g, mx + 10, my - 20, 300, 'scholar', '#0c0a08'));
  ghost(ctx, shave, (g) => profile(g, mx + 10, my - 20, 300, 'count', '#0c0a08'));
  // the razor at work
  const rz = win(t, 1.6, 6.8, 0.4, 0.5);
  if (rz > 0) { const a = t * 2.4; ctx.save(); ctx.globalAlpha = rz; ctx.translate(mx + 150 + Math.sin(a) * 30, my + 60 + Math.cos(a * 1.3) * 40); ctx.rotate(-0.6 + Math.sin(a) * 0.2); ctx.fillStyle = '#0c0a08'; ctx.fillRect(-120, -10, 110, 20); ctx.fillStyle = '#e8ecf2'; ctx.fillRect(-10, -8, 70, 14); ctx.restore(); }
  // a faint sheen on the glass
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.18; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(mx - 110, my - 150, 40, 140, 0.5, 0, TAU); ctx.fill(); ctx.restore();
  ctx.restore();
  // falling locks of hair
  const r = mulberry32(8);
  for (let i = 0; i < 16; i++) { const st = 2.4 + r() * 3.6, k = clamp((t - st) / 1.6); if (k <= 0 || k >= 1) continue; ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = '#0c0a08'; ctx.translate(mx + 120 + (r() - 0.5) * 120 + Math.sin(k * 8 + i) * 14, my + 80 + k * 360); ctx.rotate(k * 6 + i); ctx.beginPath(); ctx.ellipse(0, 0, 10, 3, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  ctx.restore();
  // nineteen, thirty-three
  const a19 = smooth(clamp((t - n19 + 0.3) / 0.8)) * (1 - smooth(clamp((t - l1 - 0.6) / 1.0)));
  if (a19 > 0) { ctx.save(); ctx.globalAlpha = a19 * 0.9; cameo(ctx, 700, 450, 220, 280, 'edmond', { bg: 'cream' }); ctx.restore(); text(ctx, '19', 700, 660, { fam: 'Cinzel', size: 54, color: '#fff3d8', alpha: a19, shadow: 'rgba(0,0,0,0.8)', blur: 12 }); }
  const a33 = smooth(clamp((t - n33 + 0.2) / 0.8));
  if (a33 > 0) text(ctx, '33', 1600, 480, { fam: 'Cinzel', size: 64, color: '#fff3d8', alpha: a33, shadow: 'rgba(0,0,0,0.8)', blur: 12 });
  vignette(ctx, 0.5);
};
