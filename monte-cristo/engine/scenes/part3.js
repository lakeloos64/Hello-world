/* part3.js — the treasure: the island, the boulder and the cave, the return to Marseille, Busoni, Morrel saved. */
'use strict';

const C3 = '#0b0806';
const RIM_SUN = { dx: -3, dy: -2, color: '#ffe2a6', a: 0.55 };
const RIM_TORCH = { dx: 3, dy: -1, color: '#ffbf6a', a: 0.65 };

Object.assign(PEOPLE, {
  smuggler: { nose: 0.12, hook: 0.1, lip: 0.35, chin: 0.02, hair: 'cap', beard: 'stubble', collar: 'sailor' },
  julie: { nose: 0.08, hook: -0.1, lip: 0.5, chin: -0.01, hair: 'bun', collar: 'lace', fem: 1 },
  busoni: { nose: 0.15, hook: 0.35, lip: 0.2, chin: 0.03, hair: 'short', hat: 'abbe', collar: 'robe', gaunt: 0.5 },
  count_cloak: { nose: 0.15, hook: 0.35, lip: 0.2, chin: 0.03, hair: 'swept', collar: 'cloak', gaunt: 0.5 },
});

// the line of a forearm on screen, from a pose (angles are measured from straight down, forward positive)
function foreDir(P, dir, far = false) { const w = (far ? P.fua + P.ffa : P.nua + P.nfa) - (P.lean || 0); return [dir * Math.sin(w), Math.cos(w)]; }
// something held in a hand, lying along the forearm line
function handTool(ctx, hand, d, kind, s = 1, color = C3) {
  ctx.save(); ctx.translate(hand[0], hand[1]); ctx.rotate(Math.atan2(d[1], d[0]));
  ctx.fillStyle = color; ctx.strokeStyle = color;
  if (kind === 'pick') {
    ctx.fillRect(-26 * s, -3.5 * s, 118 * s, 7 * s);
    ctx.beginPath(); ctx.moveTo(84 * s, -46 * s); ctx.quadraticCurveTo(104 * s, 0, 84 * s, 46 * s); ctx.lineTo(77 * s, 42 * s); ctx.quadraticCurveTo(93 * s, 0, 77 * s, -42 * s); ctx.closePath(); ctx.fill();
  } else if (kind === 'branch') {
    ctx.lineWidth = 9 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-60 * s, 0); ctx.quadraticCurveTo(80 * s, 6 * s, 230 * s, -4 * s); ctx.stroke();
    ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(40 * s, 2 * s); ctx.lineTo(70 * s, -24 * s); ctx.stroke();
  }
  ctx.restore();
}
function torch(ctx, x, y, s, t, a = 1, color = C3) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 30 * s); ctx.lineTo(x + 4 * s, y - 40 * s); ctx.stroke(); ctx.restore();
  glow(ctx, x + 4 * s, y - 60 * s, 520 * s, '#ff9a3a', 0.32 * a);
  flame(ctx, x + 4 * s, y - 42 * s, 16 * s, 46 * s, t, 7, a);
}
// an irregular rock outline
function rockBlob(ctx, x, y, rx, ry, seed, rot = 0) {
  const r = mulberry32(seed), n = 18, pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU, k = 0.84 + r() * 0.26; pts.push([x + Math.cos(a + rot) * rx * k, y + Math.sin(a + rot) * ry * k]); }
  ctx.beginPath(); catmull(ctx, pts, true, 0.5);
}
function smokePuffs(ctx, x, y, t, seed, n, spread, a, color = '#d8cbb4') {
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (r() - 0.5) * 2.6, sp = spread * (0.4 + r() * 0.8), k = 1 - Math.exp(-t * (1.2 + r()));
    const px = x + Math.cos(ang) * sp * k + t * 18, py = y + Math.sin(ang) * sp * k * 0.8 - t * 22, rad = 40 + r() * 70 + t * 40;
    radial(ctx, px, py, rad, [[0, color, a * (0.5 + r() * 0.3)], [1, color, 0]]);
  }
}

// ------------------------------------------------------------ the island
function isleTop(x, hy) {
  const k = clamp((x + 20) / 1220), top = 400 * Math.pow(1 - k, 0.75) + 18 * (fbm1(x / 120 + 3, 4)) + 26 * Math.sin(k * 7);
  return hy + 6 - Math.max(0, top);
}
function isleHill(ctx, hy) {
  // the high ground of Monte Cristo rising on the left
  ctx.beginPath(); ctx.moveTo(-20, hy + 6);
  for (let x = -20; x <= 1200; x += 10) ctx.lineTo(x, isleTop(x, hy));
  ctx.lineTo(1200, hy + 6); ctx.closePath();
  const g = ctx.createLinearGradient(0, hy - 400, 0, hy); g.addColorStop(0, '#b0906a'); g.addColorStop(1, '#6d5842');
  ctx.fillStyle = g; ctx.fill();
}
function monteCristoIsle(ctx, t, o = {}) {
  const hy = o.hy ?? 600;
  vgrad(ctx, [[0, '#5d97cd'], [0.6, '#a9cde6'], [1, '#f4e6c8']], 0, hy + 2);
  sun(ctx, 1600, 150, 50, '#fff6dc', 0.8);
  clouds(ctx, 61, t, { n: 4, y0: 50, y1: 230, color: '#ffffff', alpha: 0.45, speed: 4, w: 700 });
  sea(ctx, t, hy, { top: '#5aa6cc', bot: '#1a5878', rough: 0.5, light: { x: 1600, color: '#fff3d0', a: 0.5 } });
  isleHill(ctx, hy);
  const pine = '#3d3d28';
  umbrellaPine(ctx, 330, 330, 170, pine, 2); umbrellaPine(ctx, 560, 410, 150, pine, 5); cypress(ctx, 210, 300, 150, pine); cypress(ctx, 760, 470, 120, pine);
  // scrub on the slope only, never on the water
  const r = mulberry32(13); ctx.fillStyle = rgba('#4a4a30', 0.9);
  for (let i = 0; i < 16; i++) { const x = 20 + r() * 960, s = 26 * (0.5 + r()), y = isleTop(x, hy) + 10 + r() * Math.max(0, hy - isleTop(x, hy) - 30) * 0.8; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.6, 0, Math.PI, 0); ctx.fill(); }
}
function isleShore(ctx, t, y0) {
  // rocks and sand in the foreground, running down into the water on the right
  ctx.beginPath(); ctx.moveTo(-20, H + 20); ctx.lineTo(-20, y0);
  for (let x = -20; x <= 1500; x += 12) { const dip = clamp((x - 1150) / 330); ctx.lineTo(x, y0 + fbm1(x / 90 + 7, 4) * 26 * (1 - dip) + dip * dip * 290); }
  ctx.lineTo(1500, H + 40); ctx.closePath();
  const g = ctx.createLinearGradient(0, y0 - 30, 0, H); g.addColorStop(0, '#5e4a36'); g.addColorStop(1, '#1c150f'); ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = '#2a2018'; for (const [x, y, rx, ry, sd] of [[140, 905, 110, 60, 3], [330, 950, 70, 40, 4], [1150, 930, 90, 50, 5], [40, 990, 120, 70, 6]]) { rockBlob(ctx, x, y, rx, ry, sd); ctx.fill(); }
}
SCENES.island = (ctx, S) => {
  const t = S.t, leave = wordAt(S, '0', 'leave'), rest = wordAt(S, '0', 'rest'), promise = wordAt(S, '0', 'promise');
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 540], [S.dur, 1.08, 900, 580]]);
  monteCristoIsle(ctx, t, { hy: 600 });
  // the smugglers' boat at anchor, and the dinghy
  const sail = smooth(clamp((t - 5.0) / 1.2)), drift = E.inOut(clamp((t - 7.6) / 4));
  tartane(ctx, 1620 + drift * 160, 652, 0.55, t, { color: '#2a2a3a', sailColor: rgba('#f2e6d0', 0.5 + 0.5 * sail), dir: 1 });
  const go = E.inOut(clamp((t - 6.4) / 3.4));
  const bx = lerp(1360, 1560, go), by = lerp(915, 700, go), bs = lerp(0.9, 0.42, go);
  isleShore(ctx, t, 870);
  if (go < 0.02) rowboat(ctx, bx, by, bs, 0, { color: C3, dir: -1 });
  else { rowboat(ctx, bx, by, bs, t, { color: C3, dir: -1, rowSpeed: 2.4 }); figure(ctx, bx - 10 * bs, by - 22 * bs, 150 * bs, { who: 'smuggler', outfit: 'sailor', color: C3, dir: -1, pose: pose({ lean: 0.2, nua: 1.2 + 0.4 * Math.sin(t * 2.4), nfa: 0.4 }), t }); figure(ctx, bx + 60 * bs, by - 22 * bs, 150 * bs, { who: 'smuggler', outfit: 'sailor', hat: 'cap', color: C3, dir: 1, pose: pose({ nua: 0.4 }), t }); }
  // Edmond lying among the rocks, holding his side
  const look = smooth(clamp((t - 7.4) / 0.8)), wave = win(t, leave - 0.2, rest + 0.8, 0.4, 0.5);
  lying(ctx, 900, 872, 300, { who: 'count', outfit: 'sailor', color: C3, rim: RIM_SUN, pose: pose({ lean: 0.18 * look + 0.06, head: -0.25 * look, nua: 1.2 + 0.8 * wave, nfa: 1.3 - 0.9 * wave, fua: 0.5, ffa: 1.7, nth: 0.4, nsh: 0.8 }), t }, -1);
  // the two smugglers: one kneels by him, one stands; then both go down to the dinghy
  const walk = clamp((t - 4.8) / 1.6);
  if (go < 0.02) {
    const k1x = lerp(560, 1330, E.inOut(walk)), k2x = lerp(1060, 1420, E.inOut(walk));
    const p1 = walk > 0 ? walkPose(t * 6.5, 0.9) : pose({ kneel: 1, lean: 0.35, nua: 1.2, nfa: 0.5, fua: 0.4, ffa: 0.8, head: 0.3 });
    const p2 = walk > 0 ? walkPose(t * 6.5 + 1.5, 0.9) : pose({ nua: -0.3, nfa: 1.9, fua: 0.2, ffa: 0.3, head: 0.15 * Math.sin(t) });
    figure(ctx, k1x, 875, 320, { who: 'smuggler', outfit: 'sailor', color: C3, dir: walk > 0 ? 1 : 1, pose: p1, rim: RIM_SUN, t });
    figure(ctx, k2x, 880, 330, { who: 'smuggler', outfit: 'sailor', hat: 'cap', color: C3, dir: walk > 0 ? 1 : -1, pose: p2, rim: RIM_SUN, t });
  }
  ctx.restore();
  vignette(ctx, 0.4);
};

// ------------------------------------------------------------ the treasure: the boulder
function hillside(ctx, t) {
  vgrad(ctx, [[0, '#7fb2dc'], [0.7, '#cfe0ea'], [1, '#f6e8c8']], 0, 640);
  sun(ctx, 300, 180, 46, '#fff4d6', 0.7);
  sea(ctx, t, 560, { top: '#6fb0d0', bot: '#2a6c8c', rough: 0.4, light: { x: 300, color: '#fff3d0', a: 0.4 } });
  // the cliff behind, gully and rock faces
  ctx.beginPath(); ctx.moveTo(-20, 900); ctx.lineTo(-20, 200);
  for (let x = -20; x <= 700; x += 12) ctx.lineTo(x, 200 + (x + 20) / 720 * 300 + fbm1(x / 70, 4) * 40);
  for (let x = 700; x <= 1960; x += 12) ctx.lineTo(x, 500 + (x - 700) / 1260 * 90 + fbm1(x / 80 + 4, 4) * 30);
  ctx.lineTo(1960, 900); ctx.closePath();
  const g = ctx.createLinearGradient(0, 200, 0, 900); g.addColorStop(0, '#a88a68'); g.addColorStop(1, '#5c4834'); ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.5; ctx.drawImage(stoneTexture('hillrock', 960, 540, [235, 220, 200], 41, false), 0, 0, W, H); ctx.restore();
  // ground: a ledge seen a little from above
  ctx.beginPath(); ctx.moveTo(-20, 770);
  for (let x = -20; x <= 1960; x += 14) ctx.lineTo(x, 770 + (x / 1960) * 40 + fbm1(x / 60 + 9, 3) * 10);
  ctx.lineTo(1960, H + 20); ctx.lineTo(-20, H + 20); ctx.closePath();
  const g2 = ctx.createLinearGradient(0, 770, 0, 960); g2.addColorStop(0, '#9c805e'); g2.addColorStop(1, '#3e3022'); ctx.fillStyle = g2; ctx.fill();
  bushes(ctx, 21, 790, 9, rgba('#4a4a2e', 0.8), 22);
}
function slab(ctx, k, ring) {
  // the flat stone set in the ground, and the dark mouth it covers
  const q = [[830, 790], [1050, 790], [1085, 862], [800, 862]];
  if (k > 0) {
    ctx.fillStyle = '#050403'; ctx.beginPath(); q.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip();
    for (let i = 0; i < 6; i++) { const y = 800 + i * 13, sh = 0.32 * (1 - i / 6); ctx.fillStyle = rgba('#b89a70', sh * k); ctx.fillRect(820 + i * 6, y, 250 - i * 12, 4); }
    ctx.restore();
  }
  const dx = -300 * E.inOut(k);
  ctx.save(); ctx.translate(dx, -6 * Math.sin(k * Math.PI));
  ctx.fillStyle = '#7b6650'; ctx.beginPath(); q.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4d3e2e'; ctx.fillRect(800, 862, 285, 10);
  ctx.strokeStyle = rgba('#2a2018', 0.6); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(880, 800); ctx.lineTo(905, 850); ctx.stroke();
  ctx.strokeStyle = '#1e1712'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(1050, 824 - ring * 26, 24, 11 + ring * 6, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba('#e8d2a8', 0.35); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(1050, 822 - ring * 26, 24, 11 + ring * 6, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
  ctx.restore();
}
function treasureRock(ctx, S) {
  const t = S.t, steps = S.at('steps') ?? 14.3, boom = steps - 3.3, roll = steps - 1.8, slide = steps + 2.2;
  const bould = wordAt(S, 'rock', 'boulder'), powder = wordAt(S, 'rock', 'gunpowder'), fuse = wordAt(S, 'rock', 'fuse');
  ctx.save();
  camKeys(ctx, t, [[0, 1.0, 960, 560], [bould, 1.04, 980, 560], [boom - 0.2, 1.06, 1000, 560], [roll + 1.2, 1.05, 980, 560], [steps + 0.4, 1.28, 950, 740], [S.dur, 1.55, 945, 820]]);
  if (t > boom && t < boom + 1.2) shake(ctx, S, 16, boom, 1.0);
  hillside(ctx, t);
  // the boulder: the blast loosens it, the lever tips it, and it rolls away down the slope to the left
  const settle = smooth(clamp((t - boom) / 0.4)), hop = t > boom ? Math.sin(Math.PI * clamp((t - boom) / 0.45)) * 42 : 0;
  const push = smooth(clamp((t - roll + 0.35) / 0.5)), go = clamp((t - roll) / 1.7), dist = 1500 * go * go;
  const rx = 954 - dist, ry = 640 - hop + 34 * go - Math.abs(Math.sin(go * 8)) * 34 * go, rot = -0.06 * settle - 0.1 * push - dist / 185;
  const ring = smooth(clamp((t - slide + 1.0) / 0.5)) * (1 - smooth(clamp((t - slide) / 0.4)));
  const slideK = smooth(clamp((t - slide) / 1.0));
  if (t > roll + 0.3) slab(ctx, slideK, ring);
  if (go < 1) {
    ctx.save(); ctx.translate(rx, ry); ctx.rotate(rot);
    const bg = ctx.createRadialGradient(-60, -70, 20, 0, 0, 220); bg.addColorStop(0, '#9a8064'); bg.addColorStop(1, '#3a2e22');
    ctx.fillStyle = bg; rockBlob(ctx, 0, 0, 200, 170, 12); ctx.fill();
    ctx.strokeStyle = rgba('#20180f', 0.5); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-60, -90); ctx.quadraticCurveTo(-20, -20, -70, 60); ctx.stroke();
    ctx.restore();
  }
  // gunpowder, fuse and spark
  const lit = fuse + 0.6;
  if (t > powder + 0.6 && t < boom) {
    ctx.fillStyle = '#100c09'; ctx.beginPath(); ctx.ellipse(1080, 800, 34, 10, 0, 0, TAU); ctx.fill();
    const fl = clamp((t - fuse) / 0.8), sp = clamp((t - lit) / (boom - lit));
    ctx.strokeStyle = '#140f0a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(1090, 800); ctx.quadraticCurveTo(1200, 830, lerp(1090, 1330, fl), 812); ctx.stroke();
    if (t > lit) { const fx = lerp(1330, 1090, sp), fy = 812 + Math.sin(sp * Math.PI) * 14; glow(ctx, fx, fy, 60, '#ffb04a', 0.8); sparkles(ctx, t * 3, 5, 8, [fx - 16, fy - 16, 32, 32], 1, '#fff0b0', 8); }
  }
  // Edmond
  const at = (x, p, d) => figure(ctx, x, 858, 300, Object.assign({ who: 'count', outfit: 'sailor', color: C3, rim: RIM_SUN, t }, { dir: d, pose: p }));
  const back = boom + 0.45, arrive = roll - 0.35, drop = roll + 0.7, kneelT = roll + 1.6;
  // the branch he uses as a lever lies on the ground until he takes it up, and again after he lets it fall
  if (t < arrive) handTool(ctx, [1300, 861], [1, 0.02], 'branch', 0.75);
  if (t >= drop) handTool(ctx, [1120, 860], [1, -0.01], 'branch', 0.75);
  if (t < powder) {
    const k = clamp((t - 0.4) / (bould - 0.2));
    at(lerp(1700, 1260, E.out(k)), k < 1 ? walkPose(t * 6.5, 0.9) : pose({ head: -0.35, nua: 0.9 + 0.5 * win(t, bould + 0.6, powder, 0.3, 0.3), nfa: 0.5, fua: 1.6, ffa: 0.4, lean: 0.12 * win(t, bould + 0.6, powder, 0.3, 0.3) }), -1);
  } else if (t < lit + 0.3) {
    const p = pose({ squat: 1, crouch: 0.75, lean: 0.55, head: 0.3, nua: 1.0 + 0.25 * Math.sin(t * 7), nfa: 0.6, fua: 0.7, ffa: 0.7 });
    const x = t < fuse ? 1150 : lerp(1150, 1360, smooth(clamp((t - fuse) / 0.6)));
    at(x, p, -1);
  } else if (t < back) {
    // runs for cover behind the rocks on the right
    const k = clamp((t - lit - 0.3) / 0.55);
    if (k < 1) at(lerp(1360, 1680, E.inOut(k)), walkPose(t * 10, 1.15), 1);
    else at(1680, pose({ squat: 1, crouch: 0.8, lean: 0.5, head: 0.5, nua: 2.6, nfa: 1.6, fua: 2.5, ffa: 1.7 }), 1);
  } else if (t < drop) {
    // back to the boulder, takes up the branch, sets it under the rock and bears down on it
    const k = clamp((t - back) / (arrive - back));
    if (k < 1) at(lerp(1680, 1285, E.inOut(k)), walkPose(t * 10, 1.15), -1);
    else {
      const H = [lerp(1212, 1238, push), lerp(700, 758, push)], P = pose({ lean: 0.3 + 0.28 * push, head: 0.25, nth: 0.35, fth: -0.45 });
      const a1 = reach(1285, 858, 300, P, H[0], H[1], -1), a2 = reach(1285, 858, 300, P, H[0] + 22, H[1] - 8, -1);
      P.nua = a1.ua; P.nfa = a1.fa; P.fua = a2.ua; P.ffa = a2.fa;
      const h = at(1285, P, -1);
      const T = [1062, 806 - 22 * push], dx = T[0] - h.nearHand[0], dy = T[1] - h.nearHand[1];
      handTool(ctx, h.nearHand, [dx, dy], 'branch', Math.hypot(dx, dy) / 230);
    }
  } else if (t < kneelT) {
    // straightens, watches it go, then walks over to the stone
    const k = clamp((t - drop - 0.3) / (kneelT - drop - 0.3));
    if (k <= 0) at(1285, pose({ lean: 0.08, head: 0.25, nua: 0.3, nfa: 0.4, fua: 0.2, ffa: 0.3 }), -1);
    else at(lerp(1285, 1130, E.inOut(k)), walkPose(t * 6.5, 0.8), -1);
  } else {
    // kneels at the near edge, takes the ring, heaves the stone aside, then looks down
    const k = smooth(clamp((t - kneelT) / 0.5)), done = smooth(clamp((t - slide - 0.6) / 0.6));
    const grip = smooth(clamp((t - slide + 1.3) / 0.4)) * (1 - smooth(clamp((t - slide - 0.3) / 0.4)));
    const P = pose({ kneel: k, lean: 0.95 * k - 0.15 * done, head: 0.45 + 0.25 * done, fua: 0.5, ffa: 0.9 });
    const a1 = reach(1130, 858, 300, P, 1050 - 300 * E.inOut(slideK), 824 - ring * 26, -1);
    P.nua = lerp(0.5, a1.ua, grip); P.nfa = lerp(0.8, a1.fa, grip);
    at(1130, P, -1);
  }
  // the rocks he shelters behind, in front of everything
  ctx.fillStyle = '#241b14'; rockBlob(ctx, 1710, 990, 215, 230, 14); ctx.fill();
  // the blast
  if (t > boom) {
    const k = t - boom;
    if (k < 0.5) { glow(ctx, 1060, 760, 700 * (1 - k), '#fff0c0', 1 - k * 2); glow(ctx, 1060, 760, 260, '#ffffff', 1 - k * 2); }
    const r = mulberry32(9);
    if (k < 2.2) { ctx.fillStyle = '#2a2018'; for (let i = 0; i < 34; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.8, v = 500 + r() * 900; const x = 1060 + Math.cos(a) * v * k, y = 780 + Math.sin(a) * v * k + 900 * k * k; ctx.beginPath(); ctx.arc(x, y, 3 + r() * 7, 0, TAU); ctx.fill(); } }
    if (k < 6) smokePuffs(ctx, 1060, 760, k, 4, 14, 260, 0.55 * clamp(1 - k / 6));
  }
  if (t > roll && t < roll + 3) smokePuffs(ctx, rx + 150, 820, t - roll, 7, 6, 120, 0.35 * clamp(1 - (t - roll) / 3), '#cdb898');
  // the dark below
  const down = smooth(clamp((t - slide - 0.8) / 2.5));
  if (down > 0) { ctx.save(); ctx.globalAlpha = down; radial(ctx, 945, 830, 900, [[0, '#ffffff'], [0.35, '#7a6650'], [1, '#000000']], 'multiply'); ctx.restore(); }
  ctx.restore();
  vignette(ctx, 0.45);
}

// ------------------------------------------------------------ the treasure: the cave and the chest
function caveRoom(ctx, t, lx, ly, a = 1, seed = 1) {
  fillAll(ctx, '#070504');
  radial(ctx, lx, ly, 1250, [[0, '#c07a36', Math.min(1, 0.95 * a)], [0.35, '#5a3418', Math.min(1, 0.85 * a)], [1, '#050302']]);
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(stoneTexture('cave' + seed, 960, 540, [235, 222, 205], 50 + seed, false), -20, -20, W + 40, H + 40); ctx.restore();
  // rough ceiling and floor
  ctx.fillStyle = '#050302';
  ctx.beginPath(); ctx.moveTo(-20, -20); ctx.lineTo(-20, 240); for (let x = -20; x <= W + 20; x += 30) ctx.lineTo(x, 200 + fbm1(x / 160 + seed, 4) * 110 - Math.sin(x / W * Math.PI) * 60); ctx.lineTo(W + 20, -20); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-20, H + 20); ctx.lineTo(-20, 880); for (let x = -20; x <= W + 20; x += 30) ctx.lineTo(x, 860 + fbm1(x / 200 + seed * 3, 3) * 40); ctx.lineTo(W + 20, H + 20); ctx.closePath(); ctx.fill();
}
function chestFront(ctx, x, y, s, open, glowA) {
  // the old chest seen from the side: lid on hinges at the back, iron bands
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (glowA > 0) { glow(ctx, 0, -70, 420, '#ffcf6a', 0.55 * glowA); lightRays(ctx, 0, -60, -Math.PI / 2, 0.9, 520, '#ffe6a0', 0.18 * glowA, 7, 0); }
  ctx.fillStyle = '#1a110a'; ctx.fillRect(-120, -90, 240, 90);
  ctx.fillStyle = '#2b1d10'; for (const bx of [-90, 70]) ctx.fillRect(bx, -92, 20, 94);
  ctx.fillStyle = '#3a3a40'; ctx.fillRect(-122, -60, 244, 7); ctx.fillRect(-122, -18, 244, 7); ctx.fillRect(-10, -74, 20, 26);
  // lid, seen from the front: closed it shows its rounded top; as it swings back on its hinges
  // we see its inside, lit from below by what is in the chest
  const th = 1.75 * E.out(open);
  if (th < 0.22) {
    const k = Math.cos(th * 4);
    ctx.fillStyle = '#20150c'; ctx.beginPath(); ctx.moveTo(-120, -90); ctx.lineTo(120, -90); ctx.quadraticCurveTo(120, -90 - 44 * k, 80, -90 - 50 * k); ctx.lineTo(-80, -90 - 50 * k); ctx.quadraticCurveTo(-120, -90 - 44 * k, -120, -90); ctx.fill();
    ctx.fillStyle = '#3a3a40'; ctx.fillRect(-90, -90 - 48 * k, 20, 48 * k); ctx.fillRect(70, -90 - 48 * k, 20, 48 * k);
  } else {
    const hh = 130 * Math.sin(Math.min(th, Math.PI / 2)), top = -92 - hh;
    ctx.fillStyle = '#140d07'; ctx.beginPath(); ctx.moveTo(-120, -92); ctx.lineTo(-126, top + 6); ctx.quadraticCurveTo(-124, top - 4, -112, top - 6); ctx.lineTo(112, top - 6); ctx.quadraticCurveTo(124, top - 4, 126, top + 6); ctx.lineTo(120, -92); ctx.closePath(); ctx.fill();
    const lg = ctx.createLinearGradient(0, -92, 0, top); lg.addColorStop(0, rgba('#e0a24a', 0.75 * glowA)); lg.addColorStop(0.6, rgba('#7a4a1c', 0.45 * glowA)); lg.addColorStop(1, rgba('#2a1a0c', 0.2 * glowA));
    ctx.fillStyle = lg; ctx.fillRect(-112, top, 224, hh - 2);
    ctx.strokeStyle = rgba('#140d07', 0.7); ctx.lineWidth = 3; for (const bx of [-60, 0, 60]) { ctx.beginPath(); ctx.moveTo(bx, -94); ctx.lineTo(bx * 1.03, top + 2); ctx.stroke(); }
  }
  if (open > 0.3) { ctx.globalAlpha = clamp((open - 0.3) / 0.4); ctx.fillStyle = '#ffd877'; ctx.beginPath(); ctx.ellipse(0, -92, 112, 10, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
}
function coinSprite(ctx, x, y, r, spin, a = 1) {
  const w = Math.abs(Math.cos(spin)) * r + 1;
  ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = '#c8962c'; ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.ellipse(x - w * 0.15, y - r * 0.15, w * 0.6, r * 0.6, 0, 0, TAU); ctx.fill(); ctx.restore();
}
function gemSprite(ctx, x, y, r, kind, spin, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.rotate(spin);
  if (kind === 0) { ctx.fillStyle = '#eaf4ff'; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.8, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#9fc4e8'; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, 0); ctx.lineTo(0, 0); ctx.fill(); }
  else if (kind === 1) { ctx.fillStyle = '#f4ecdc'; ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.2, r * 0.25, 0, TAU); ctx.fill(); }
  else { ctx.fillStyle = '#c0182a'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const aa = i / 6 * TAU; ctx.lineTo(Math.cos(aa) * r * 0.8, Math.sin(aa) * r * 0.8); } ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff6a7a'; ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.25, r * 0.25, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// a stream of things falling from a hand into the chest; kind: 'coin' | 'gem'
function pour(ctx, t, t0, dur, x, y0, y1, kind, seed, n = 60) {
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const st = t0 + r() * dur, k = (t - st) / 0.55; const gk = r() * 3 | 0, ox = (r() - 0.5) * 50, sp = r() * TAU, sz = 9 + r() * 7;
    if (k < 0 || k > 1.15) continue;
    const yy = lerp(y0, y1, Math.min(1, k * k)), xx = x + ox * (0.3 + k) + (k > 1 ? (r() - 0.5) * 60 * (k - 1) : 0), a = k > 1 ? 1 - (k - 1) / 0.15 : 1;
    if (kind === 'coin') coinSprite(ctx, xx, yy, sz, sp + t * 8, a); else gemSprite(ctx, xx, yy, sz, gk, sp + t * 4, a);
  }
}
function pourHand(ctx, hx, hy, a, ang = 0.78) {
  // a sleeved arm reaching in from the top left, the hand tipped down to let things fall from it
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(hx, hy); ctx.rotate(ang); ctx.fillStyle = C3;
  ctx.beginPath(); ctx.moveTo(-520, -34); ctx.lineTo(-36, -24); ctx.lineTo(-36, 24); ctx.lineTo(-520, 40); ctx.closePath(); ctx.fill();   // sleeve
  ctx.fillRect(-48, -28, 16, 56);                                                                                                         // cuff
  ctx.beginPath(); ctx.moveTo(-34, -15); ctx.lineTo(-6, -17); ctx.lineTo(-6, 17); ctx.lineTo(-34, 15); ctx.closePath(); ctx.fill();   // wrist
  ctx.beginPath(); ctx.ellipse(14, 2, 28, 21, 0, 0, TAU); ctx.fill();                                                                     // palm
  ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(26, -34, 44, -26); ctx.quadraticCurveTo(50, -20, 42, -14); ctx.quadraticCurveTo(28, -16, 12, -6); ctx.closePath(); ctx.fill();   // thumb
  for (let i = 0; i < 4; i++) { const y = -10 + i * 9; ctx.beginPath(); ctx.moveTo(30, y - 4); ctx.quadraticCurveTo(54, y - 3 + i, 62 - i * 3, y + 8 + i * 2); ctx.quadraticCurveTo(58 - i * 3, y + 13 + i * 2, 52 - i * 3, y + 9 + i); ctx.quadraticCurveTo(44, y + 4, 30, y + 5); ctx.closePath(); ctx.fill(); }   // fingers, curled down
  ctx.restore();
}
function chestTop(ctx, S, t, chest) {
  // close: the open chest from above, three compartments: coins, gold bars, jewels
  const coins = wordAt(S, 'chest', 'coins'), bars = wordAt(S, 'chest', 'bars'), gems = wordAt(S, 'chest', 'diamonds');
  const c1 = chest + 3.2, g1 = chest + 8.6, c2 = chest + 10.5;
  fillAll(ctx, '#050302');
  radial(ctx, 960, 600, 1100, [[0, '#5a3a16'], [0.6, '#1c1108'], [1, '#040201']]);
  const X = 420, Y = 300, Wd = 1080, Ht = 560;
  ctx.fillStyle = '#1e140b'; ctx.fillRect(X - 40, Y - 40, Wd + 80, Ht + 80);
  ctx.fillStyle = '#3a3a40'; ctx.fillRect(X - 40, Y - 40, Wd + 80, 14); ctx.fillRect(X - 40, Y + Ht + 26, Wd + 80, 14);
  const cw = Wd / 3;
  const lit = (w0) => smooth(clamp((t - w0 + 0.3) / 0.8));
  for (let i = 0; i < 3; i++) {
    const x0 = X + i * cw, a = [lit(coins), lit(bars), lit(gems)][i];
    ctx.save(); ctx.beginPath(); ctx.rect(x0 + 10, Y, cw - 20, Ht); ctx.clip();
    ctx.fillStyle = '#120a05'; ctx.fillRect(x0, Y, cw, Ht);
    const r = mulberry32(70 + i);
    if (i === 0) for (let j = 0; j < 140; j++) coinSprite(ctx, x0 + 30 + r() * (cw - 60), Y + 30 + r() * (Ht - 60), 16 + r() * 6, r() * 3, 0.35 + 0.65 * a);
    else if (i === 1) for (let row = 0; row < 7; row++) for (let col = 0; col < 3; col++) { const bx = x0 + 40 + col * 92 + (row % 2) * 20, by = Y + 40 + row * 72; ctx.fillStyle = mixc('#3a2a10', '#d8a33a', a); ctx.beginPath(); ctx.moveTo(bx, by + 40); ctx.lineTo(bx + 14, by); ctx.lineTo(bx + 70, by); ctx.lineTo(bx + 84, by + 40); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgba('#fff0b0', 0.6 * a); ctx.fillRect(bx + 16, by + 4, 52, 6); }
    else for (let j = 0; j < 110; j++) gemSprite(ctx, x0 + 30 + r() * (cw - 60), Y + 30 + r() * (Ht - 60), 12 + r() * 8, j % 3, r() * 3, 0.3 + 0.7 * a);
    // a bright sweep across each when it is named
    if (a > 0 && a < 1) { const sx = x0 + (cw + 200) * a - 100; const g = ctx.createLinearGradient(sx - 80, 0, sx + 80, 0); g.addColorStop(0, 'rgba(255,240,190,0)'); g.addColorStop(0.5, 'rgba(255,240,190,0.5)'); g.addColorStop(1, 'rgba(255,240,190,0)'); ctx.fillStyle = g; ctx.fillRect(x0, Y, cw, Ht); }
    ctx.restore();
    ctx.fillStyle = '#2b1d10'; if (i) ctx.fillRect(x0 - 10, Y, 20, Ht);
    if (a > 0) glow(ctx, x0 + cw / 2, Y + Ht / 2, 380, i === 2 ? '#ffd8e8' : '#ffcf6a', 0.25 * a);
  }
  // his hand letting things fall
  const hand = (hx, hy, a) => pourHand(ctx, hx, hy, a);
  const hc = win(t, c1 - 0.5, c1 + 2.6, 0.4, 0.5), hg = win(t, g1 - 0.5, g1 + 2.8, 0.4, 0.5), hc2 = win(t, c2 - 0.4, c2 + 2.4, 0.4, 0.5);
  pour(ctx, t, c1, 2.2, X + cw / 2 + 20, Y + 140, Y + Ht - 80, 'coin', 11);
  pour(ctx, t, c2, 2.0, X + cw / 2 - 40, Y + 120, Y + Ht - 60, 'coin', 13);
  pour(ctx, t, g1, 2.4, X + 2.5 * cw + 10, Y + 140, Y + Ht - 80, 'gem', 12, 70);
  if (hc > 0) hand(X + cw / 2 + 30, Y + 120, hc);
  if (hc2 > 0) hand(X + cw / 2 - 30, Y + 100, hc2);
  if (hg > 0) hand(X + 2.5 * cw + 20, Y + 120, hg);
  sparkles(ctx, t, 31, 26, [X + 2 * cw, Y, cw, Ht], lit(gems), '#ffffff', 16);
  sparkles(ctx, t, 32, 16, [X, Y, cw * 2, Ht], 0.6 * lit(coins), '#fff3c0', 12);
}
function treasureCave(ctx, S) {
  const t = S.t, chest = S.at('chest') ?? 11.3, rich = S.at('rich') ?? 25.9, open = chest - 1.8;
  const hit1 = (S.at('pick') ?? 0.8) + 2.0, hit2 = (S.at('pick') ?? 0.8) + 6.2, through = wordAt(S, 'pick', 'chamber');
  beats(ctx, S, [
    [0, (g) => {
      // the first cave: he breaks through the wall
      g.save(); camKeys(g, t, [[0, 1.05, 980, 560], [through + 1.2, 1.12, 1100, 560]]);
      if (t > hit1 && t < hit1 + 0.4) shake(g, S, 6, hit1, 0.35);
      caveRoom(g, t, 700, 520, 1, 1);
      // the wall that sounds hollow, cracking, then falling in
      const br = smooth(clamp((t - through) / 0.8));
      if (br > 0) { g.fillStyle = '#020101'; rockBlob(g, 1330, 600, 150 * br, 210 * br, 5); g.fill(); g.strokeStyle = rgba('#d08a40', 0.35 * br); g.lineWidth = 4; rockBlob(g, 1330, 600, 150 * br, 210 * br, 5); g.stroke(); }
      g.strokeStyle = rgba('#1a0f07', 0.9); g.lineWidth = 3;
      const cr = clamp((t - hit1) / 0.3);
      if (cr > 0) { const r = mulberry32(3); for (let i = 0; i < 7; i++) { const a = r() * TAU, L = (80 + r() * 160) * cr; g.beginPath(); g.moveTo(1330, 600); g.lineTo(1330 + Math.cos(a) * L * 0.6, 600 + Math.sin(a) * L * 0.4); g.lineTo(1330 + Math.cos(a + 0.3) * L, 600 + Math.sin(a + 0.3) * L); g.stroke(); } }
      if (br > 0 && br < 1) { const r = mulberry32(4); g.fillStyle = '#2a1a0e'; for (let i = 0; i < 20; i++) { const x = 1330 + (r() - 0.5) * 300, y = 600 + (r() - 0.5) * 300 + 600 * br * br * r(); g.beginPath(); g.arc(x, y, 6 + r() * 12, 0, TAU); g.fill(); } }
      // Edmond swings the pick
      const sw = (tt) => { const k = Math.min(Math.abs(tt - hit1), Math.abs(tt - hit2)); return k < 0.6 ? 1 - smooth(clamp(k / 0.6)) : 0; };
      const s1 = t < hit1 ? smooth(clamp((t - hit1 + 0.9) / 0.6)) : 1 - smooth(clamp((t - hit1) / 0.25));
      const p = pose({ lean: 0.1 + 0.25 * (1 - s1), nua: 2.7 * s1 + 1.3 * (1 - s1), nfa: 0.2, fua: 2.6 * s1 + 1.2 * (1 - s1), ffa: 0.25, nth: 0.25, fth: -0.3, head: -0.1 });
      const h = figure(g, 1040, 880, 380, { who: 'count', outfit: 'sailor', color: C3, dir: 1, pose: p, rim: RIM_TORCH, t });
      handTool(g, h.nearHand, foreDir(p, 1), 'pick', 1.1);
      torch(g, 700, 640, 1.2, t, 1);
      g.restore();
      void sw;
    }],
    [through + 1.0, (g) => {
      // the second chamber: digging in the far corner, wood, then iron
      g.save(); camKeys(g, t, [[through + 1.0, 1.0, 960, 560], [open, 1.12, 1100, 640]]);
      caveRoom(g, t, 1200, 600, 0.75, 2);
      torch(g, 1500, 700, 1.0, t, 1);
      const dug = smooth(clamp((t - hit2 + 0.4) / 2.0));
      g.fillStyle = '#1a110a'; g.fillRect(1060, 860 - 26 * dug, 150 * dug, 26 * dug); g.fillStyle = '#3a3a40'; g.fillRect(1060, 866 - 26 * dug, 150 * dug, 5);
      if (t > hit2 && t < hit2 + 0.5) { glow(g, 1120, 850, 90, '#ffffff', 1 - (t - hit2) * 2); }
      const s1 = t < hit2 ? smooth(clamp((t - hit2 + 0.9) / 0.6)) : 1 - smooth(clamp((t - hit2) / 0.25));
      const after = smooth(clamp((t - hit2 - 0.6) / 0.6));
      const p = after < 1 ? pose({ lean: 0.2 + 0.4 * (1 - s1), nua: 2.6 * s1 + 1.1 * (1 - s1), nfa: 0.2, fua: 2.5 * s1 + 1.0 * (1 - s1), ffa: 0.25, nth: 0.25, fth: -0.3, head: 0.1 }) : pose({ kneel: 1, lean: 0.55, head: 0.4, nua: 0.9 + 0.2 * Math.sin(t * 6), nfa: 0.4, fua: 0.8, ffa: 0.5 });
      const h = figure(g, 920, 880, 360, { who: 'count', outfit: 'sailor', color: C3, dir: 1, pose: p, rim: RIM_TORCH, t });
      if (after < 1) handTool(g, h.nearHand, foreDir(p, 1), 'pick', 1.0);
      g.restore();
    }],
    [open - 0.6, (g) => {
      // the lid comes up and the light pours out
      g.save(); camKeys(g, t, [[open - 0.6, 1.0, 960, 600], [chest + 0.6, 1.12, 960, 620]]);
      caveRoom(g, t, 960, 700, 0.6, 2);
      const op = smooth(clamp((t - open) / 1.6));
      chestFront(g, 960, 860, 2.2, op, op);
      g.restore();
    }],
    [chest + 0.4, (g) => { g.save(); camKeys(g, t, [[chest + 0.4, 1.0, 960, 560], [rich - 0.6, 1.08, 960, 560]]); chestTop(g, S, t, chest); g.restore(); }],
    [rich - 0.5, (g) => {
      // the prisoner who had nothing
      g.save(); camKeys(g, t, [[rich - 0.5, 1.3, 960, 700], [S.dur, 1.0, 960, 560]]);
      caveRoom(g, t, 960, 760, 1.1, 2);
      g.save(); g.globalCompositeOperation = 'lighter'; radial(g, 960, 760, 900, [[0, '#ffbe50', 0.35], [1, '#000000', 0]]); g.restore();
      chestFront(g, 1030, 880, 1.3, 1, 1);
      const up = smooth(clamp((t - rich - 0.5) / 2.0));
      figure(g, 830, 885, 400, { who: 'count', outfit: 'sailor', color: C3, dir: 1, pose: pose({ head: 0.35 - 0.5 * up, nua: 0.3 + 0.5 * up, nfa: 0.5, fua: 0.2 + 0.4 * up, ffa: 0.4, lean: -0.04 * up }), rim: { dx: 3, dy: -2, color: '#ffd27a', a: 0.8 }, t });
      sparkles(g, t, 40, 40, [500, 200, 920, 600], up, '#fff1c0', 14);
      dust(g, t, 12, 60, [400, 150, 1100, 700], '#ffd98a', 0.5 * up, 2.2);
      g.restore();
    }],
  ], 0.7);
  vignette(ctx, 0.5);
}
SCENES.treasure = (ctx, S) => { ctx.save(); if (S.P.phase === 'rock') treasureRock(ctx, S); else treasureCave(ctx, S); ctx.restore(); };

// ------------------------------------------------------------ what he finds in Marseille
function graveStone(ctx, x, y, s, name) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#3c3f46'; ctx.beginPath(); ctx.moveTo(-104, 0); ctx.lineTo(-104, -150); ctx.quadraticCurveTo(-104, -212, 0, -218); ctx.quadraticCurveTo(104, -212, 104, -150); ctx.lineTo(104, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(-104, -150, 8, 150);
  ctx.restore();
  text(ctx, name, x, y - 128 * s, { fam: 'Cinzel', size: 21 * s, color: 'rgba(225,228,235,0.75)', ls: 1.5, alpha: 1 });
  text(ctx, '1771 — 1816', x, y - 94 * s, { fam: 'Cormorant Garamond', size: 19 * s, color: 'rgba(225,228,235,0.6)', alpha: 1 });
}
function chairSide(ctx, x, y, s, color, dir = -1) {
  // a plain chair seen from the side; the back is behind the sitter
  ctx.fillStyle = color;
  ctx.fillRect(x - 46 * s, y - 112 * s, 92 * s, 10 * s);
  ctx.fillRect(x - 40 * s, y - 104 * s, 8 * s, 104 * s); ctx.fillRect(x + 32 * s, y - 104 * s, 8 * s, 104 * s);
  ctx.fillRect(x - dir * 40 * s - 4 * s, y - 250 * s, 9 * s, 142 * s);
  ctx.fillRect(x - dir * 40 * s - 8 * s, y - 258 * s, 17 * s, 12 * s);
}
function despair(ctx, x, y, h, color, t, o = {}) {
  chairSide(ctx, x + 8, y, h / 440, color, -1);
  const P = pose({ sit: 1, lean: 0.42, head: 0.62 + 0.02 * Math.sin(t * 0.7) });
  armsTo(x, y, h, P, -1, headAt(x, y, h, P, -1, 0, 5.5, 3.5), headAt(x, y, h, P, -1, 0, 4.0, -3.5));
  return figure(ctx, x, y, h, Object.assign({ who: 'morrel', outfit: 'coat', color, dir: -1, pose: P, t }, o));
}
SCENES.losses = (ctx, S) => {
  const t = S.t, m = S.at('mercedes') ?? 5.6, mo = S.at('morrel') ?? 13.0, wed = wordAt(S, 'mercedes', 'married');
  beats(ctx, S, [
    [0, (g) => {
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [m, 1.07, 1000, 560]]);
      vgrad(g, [[0, '#4a525c'], [1, '#9aa1a6']], 0, 760);
      clouds(g, 71, t, { n: 8, y0: 40, y1: 420, color: '#5c646c', alpha: 0.9, speed: 6, w: 900 });
      g.fillStyle = '#2c3136'; ridge(g, 3, 760, 60, '#3a4046', { scale: 500 });
      cypress(g, 260, 790, 330, '#15191c'); cypress(g, 1600, 800, 380, '#15191c'); cypress(g, 1700, 800, 300, '#15191c');
      g.fillStyle = '#1c2024'; g.fillRect(-20, 790, W + 40, 320);
      graveStone(g, 860, 830, 1.15, 'LOUIS DANTÈS');
      const gh = figure(g, 1150, 900, 420, { who: 'count', outfit: 'cloak', color: '#101317', dir: -1, pose: pose({ head: 0.5, lean: 0.06, nua: 0.1, nfa: 0.3, fua: 0.25, ffa: 2.6 }), t, wind: 0.3, rim: { dx: -2, dy: -1, color: '#c8d2dc', a: 0.25 } });
      // his hat, held by the brim at his side
      g.save(); g.translate(gh.nearHand[0], gh.nearHand[1]); g.rotate(0.2); g.fillStyle = '#101317';
      g.beginPath(); g.ellipse(0, 0, 30, 8, 0, 0, TAU); g.fill(); g.fillRect(-19, 0, 38, 44); g.restore();
      rain(g, t, 260, 0.3, 0.12, 30, '#c8d2dc', 3);
      g.restore();
    }],
    [m - 0.5, (g) => {
      g.save(); camKeys(g, t, [[m - 0.5, 1.0, 960, 540], [mo, 1.06, 960, 540]]);
      const wk = smooth(clamp((t - wed + 0.3) / 1.0));
      // waiting on the rocks by the sea, the seasons going by
      ghost(g, 1 - wk, (h) => {
        const sea0 = (t - m) / 4;
        vgrad(h, [[0, mixc('#6a7a8c', '#d8a880', 0.5 + 0.5 * Math.sin(sea0 * 3))], [1, '#c9c2b4']], 0, 640);
        sea(h, t, 640, { top: '#6a8296', bot: '#2a3a4a', rough: 0.7 });
        rockIsland(h, 420, 700, 900, 160, 3, '#1c1a1c', { pow: 0.5 });
        figure(h, 520, 640, 300, { who: 'mercedes', outfit: 'dress', color: '#141216', dir: 1, pose: pose({ head: -0.05, nua: 0.1, nfa: 1.9, fua: 0.05 }), t, wind: 0.5 });
        text(h, '18 months', 1500, 300, { fam: 'Cormorant Garamond', style: 'italic', size: 46, color: 'rgba(255,248,236,0.85)', alpha: smooth(clamp((t - m - 2.0) / 1.0)) });
      });
      // then the church door: Fernand and Mercédès married, and gone
      ghost(g, wk, (h) => {
        radial(h, 960, 520, 1200, [[0, '#d8cbb0'], [0.6, '#8a7a60'], [1, '#2a2218']]);
        h.fillStyle = '#2a2018'; h.fillRect(-20, -20, W + 40, H + 40);
        h.fillStyle = '#efe4cc'; h.beginPath(); archPath(h, 960, 180, 560, 820); h.fill();
        const walk = clamp((t - wed - 2.4) / 3.0);
        const x = lerp(960, 1500, E.inOut(walk));
        figure(h, x - 70, 1000, 420, { who: 'fernand', outfit: 'soldier', color: '#120e0a', dir: walk > 0 ? 1 : 1, pose: walk > 0 ? walkPose(t * 6, 0.8) : pose({ nua: 0.2, fua: 0.9, ffa: 0.9 }), t });
        figure(h, x + 60, 1000, 390, { who: 'mercedes', outfit: 'dress', hat: 'veil', color: '#120e0a', dir: walk > 0 ? 1 : -1, pose: walk > 0 ? walkPose(t * 6 + 1.6, 0.7) : pose({ head: 0.35, nua: 0.6, nfa: 1.2 }), t });
      });
      g.restore();
    }],
    [mo - 0.6, (g) => {
      // Morrel at his desk, the harbour outside nearly empty
      g.save(); camKeys(g, t, [[mo - 0.6, 1.0, 960, 560], [S.dur, 1.1, 900, 580]]);
      radial(g, 700, 480, 1400, [[0, '#6a5f54'], [0.6, '#2c2620'], [1, '#0b0907']]);
      rectWindow(g, 1350, 170, 420, 520, (h) => { vgrad(h, [[0, '#7c8692'], [1, '#b8bcbc']], 170, 690); h.fillStyle = '#4a5058'; h.fillRect(1100, 600, 600, 100); mooredMasts(h, t, 610, '#3a3f46', 4); }, { cols: 2, rows: 3, color: INK });
      rain(g, t, 120, 0.25, 0.1, 26, '#c8d2dc', 4);
      desk(g, 380, 1100, 830);
      g.fillStyle = '#e8dcc0'; g.fillRect(560, 812, 220, 16); g.fillStyle = '#8a1c1c'; g.fillRect(600, 816, 140, 3);
      despair(g, 1185, 1010, 440, INK, t);
      oilLamp(g, 470, 830, t, 0.7);
      g.restore();
    }],
  ], 0.7);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ the Abbé Busoni at the inn
function aqueduct(ctx, x0, x1, base, h, color) {
  ctx.fillStyle = color;
  const tiers = [[0, h * 0.45, 0.17], [h * 0.45, h * 0.8, 0.17], [h * 0.8, h, 0.06]];
  for (const [b0, b1, span] of tiers) {
    const y0 = base - b1, y1 = base - b0, sp = (x1 - x0) * span;
    ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0);
    for (let x = x0 + sp * 0.12; x + sp * 0.76 <= x1; x += sp) { const w = sp * 0.76, ah = (y1 - y0) * 0.78; ctx.moveTo(x, y1); ctx.lineTo(x, y1 - ah + w / 2); ctx.arc(x + w / 2, y1 - ah + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w, y1); ctx.closePath(); }
    ctx.fill('evenodd');
  }
}
function innFront(ctx, t, x, y) {
  ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x, y - 420, 640, 420);
  ctx.fillStyle = '#2e241a'; ctx.beginPath(); ctx.moveTo(x - 30, y - 410); ctx.lineTo(x + 320, y - 540); ctx.lineTo(x + 670, y - 410); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 9; i++) ctx.fillRect(x + 20 + i * 70, y - 400 + (i % 3) * 20, 40, 3);
  ctx.fillStyle = '#120c07'; ctx.fillRect(x + 80, y - 250, 120, 250);
  ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x + 380, y - 300, 140, 110); bars(ctx, x + 380, y - 300, 140, 110, 2, '#1a120a', 8);
  // the sign
  ctx.strokeStyle = '#1a120a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x + 230, y - 330); ctx.lineTo(x + 330, y - 330); ctx.stroke();
  const sw = Math.sin(t * 1.3) * 0.05;
  ctx.save(); ctx.translate(x + 300, y - 330); ctx.rotate(sw); ctx.fillStyle = '#c8b088'; ctx.fillRect(-70, 10, 140, 60); ctx.strokeStyle = '#1a120a'; ctx.lineWidth = 2; ctx.strokeRect(-70, 10, 140, 60);
  text(ctx, 'AUBERGE', 0, 48, { fam: 'IM Fell English SC', size: 26, color: '#3a2412' }); ctx.restore();
  // vine over the door
  ctx.strokeStyle = '#1c2010'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 40, y); ctx.bezierCurveTo(x + 10, y - 200, x + 80, y - 300, x + 230, y - 280); ctx.stroke();
  bushes(ctx, 31, y - 270, 0, '#1c2010');
  ctx.fillStyle = '#1c2010'; const r = mulberry32(4); for (let i = 0; i < 26; i++) { const k = r(); ctx.beginPath(); ctx.ellipse(x + 30 + k * 200, y - 270 - Math.sin(k * 3) * 40 + r() * 30, 18, 11, r() * 3, 0, TAU); ctx.fill(); }
}
SCENES.busoni = (ctx, S) => {
  const t = S.t, dia = S.at('diamond') ?? 11.4, l2 = S.at('2') ?? 23.6;
  const priest = wordAt(S, '0', 'priest'), cad = wordAt(S, '0', 'Caderousse,');
  const wL = wordAt(S, 'diamond', 'letter,'), wLies = wordAt(S, 'diamond', 'lies,'), wSil = wordAt(S, 'diamond', 'silence.');
  beats(ctx, S, [
    [0, (g) => {
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [dia, 1.08, 1100, 560]], true);
      vgrad(g, [[0, '#7aa0c8'], [0.55, '#f0c890'], [1, '#e8a868']], 0, 720);
      sun(g, 520, 560, 60, '#fff0c0', 0.8);
      aqueduct(g, -40, 1100, 650, 300, rgba('#8a6a52', 0.9));
      ridge(g, 5, 700, 60, '#9a7a58', { scale: 300 });
      g.fillStyle = '#c8a070'; g.fillRect(-20, 700, W + 40, 400);
      const rg = g.createLinearGradient(0, 700, 0, H); rg.addColorStop(0, 'rgba(120,80,40,0.2)'); rg.addColorStop(1, 'rgba(60,40,20,0.6)'); g.fillStyle = rg; g.fillRect(-20, 700, W + 40, 400);
      innFront(g, t, 1150, 920);
      umbrellaPine(g, 1000, 930, 380, '#2a2414', 7);
      // the priest walks up the road; Caderousse comes out to meet him
      const k = clamp((t - 0.5) / Math.max(1, priest + 2.5 - 0.5));
      const px = lerp(-100, 1040, E.out(k));
      figure(g, px, 960, 400, { who: 'busoni', outfit: 'cassock', hat: 'abbe', color: '#120c08', dir: 1, pose: k < 1 ? walkPose(t * 6, 0.7) : pose({ nua: 0.3, nfa: 0.9, head: 0.05 }), rim: { dx: -3, dy: -1, color: '#ffd8a0', a: 0.5 }, t });
      const c = smooth(clamp((t - cad + 0.5) / 1.0));
      if (c > 0) figure(g, lerp(1290, 1200, c), 930, 400, { who: 'caderousse', outfit: 'coat', color: '#120c08', dir: -1, pose: pose({ nua: 0.4 + 1.0 * win(t, cad + 0.8, cad + 3.0, 0.3, 0.4), nfa: 0.8, fua: 0.1, head: -0.05 }), stout: 0.6, t });
      g.restore();
    }],
    [dia - 0.6, (g) => {
      g.save(); camKeys(g, t, [[dia - 0.6, 1.0, 960, 560], [l2, 1.08, 980, 540]], true);
      radial(g, 960, 620, 1200, [[0, '#7a5232'], [0.55, '#2e1d10'], [1, '#080503']]);
      paperTex(g, 0.06);
      // what Caderousse tells: shadow pictures on the wall behind the candle
      const show = (w0, w1, draw) => { const a = win(t, w0 - 0.2, w1, 0.5, 0.6); if (a > 0) ghost(g, a * 0.85, draw); };
      show(wL, wLies, (h) => { h.save(); h.translate(960, 330); h.rotate(-0.05); h.drawImage(parchment('busLetter', 300, 200, 8, {}), -150, -100); h.restore(); handwrite(h, ['Monsieur, a friend of the', 'throne and of religion...'], 836, 300, 34, 1, { size: 26, color: '#3a2412' }); });
      show(wLies, wSil, (h) => { profile(h, 820, 300, 170, 'danglars', '#1a120a'); profile(h, 1100, 300, 170, 'fernand', '#1a120a'); });
      show(wSil, l2 - 0.2, (h) => { profile(h, 960, 300, 180, 'caderousse', '#1a120a'); h.fillStyle = '#1a120a'; h.fillRect(1040, 330, 10, 70); });
      // the two of them at the table: the priest holds up the diamond, Caderousse leans in to it
      const da = win(t, dia + 1.4, l2 + 1, 0.4, 0.3), lift = smooth(clamp((t - dia - 1.0) / 0.7));
      const D = [lerp(700, 690, lift), lerp(752, 640, lift)];
      const PB = armsTo(560, 950, 500, pose({ sit: 1, lean: 0.06, head: 0.05 + 0.1 * lift }), 1, D, [655, 756]);
      figure(g, 560, 950, 500, { who: 'busoni', outfit: 'cassock', hat: 'abbe', color: '#0d0805', dir: 1, pose: PB, rim: { dx: 3, dy: -1, color: '#ffc27a', a: 0.6 }, t });
      const lk = smooth(clamp((t - dia - 1.0) / 1.2)), ct = S.talk('N'), gest = ct * Math.max(0, Math.sin(t * 3.1)) * (1 - 0.6 * lk);
      const PC0 = pose({ sit: 1, lean: 0.1 + 0.32 * lk, head: 0.05 + 0.12 * lk });
      const PC = armsTo(1380, 950, 500, PC0, -1, [lerp(1250, 1185, lk), 754 - 70 * gest], [lerp(1285, 1230, lk), 757]);
      figure(g, 1380, 950, 500, { who: 'caderousse', outfit: 'coat', color: '#0d0805', dir: -1, pose: PC, stout: 0.6, rim: { dx: -3, dy: -1, color: '#ffc27a', a: 0.6 }, t });
      tableFront(g, 380, 1540, 760, 220, '#120c08');
      bottle(g, 1330, 762, 1.1, '#120c08'); wineGlass(g, 1120, 762, 1.0, '#120c08');
      candle(g, 960, 762, 1.3, t, 1, 5);
      // the diamond, held up to the candle
      if (da > 0) { glow(g, D[0], D[1] - 14, 140, '#ffffff', 0.4 * da); gemSprite(g, D[0], D[1] - 14, 16, 0, t * 0.6, da); sparkles(g, t, 9, 6, [D[0] - 30, D[1] - 44, 60, 60], da, '#ffffff', 18); }
      g.restore();
    }],
    [l2 - 0.4, (g) => {
      g.save(); camKeys(g, t, [[l2 - 0.4, 1.0, 960, 560], [S.dur, 1.12, 1250, 600]], true);
      radial(g, 960, 620, 1200, [[0, '#6a4024'], [0.55, '#2a170b'], [1, '#070402']]);
      // alone with the stone; his shadow on the wall grows as he stares at it
      const grow = smooth(clamp((t - l2 - 0.8) / 3.0)), D = [1228, 650];
      const PC = armsTo(1340, 950, 500, pose({ sit: 1, lean: 0.28, head: 0.25 }), -1, [D[0] + 8, D[1] + 16], [1245, 757]);
      const shS = 780 + 320 * grow;
      ghost(g, 0.45, (h) => figure(h, 1460 + 40 * grow, 1010 + 30 * grow, shS, { who: 'caderousse', outfit: 'coat', color: '#160c06', dir: -1, pose: PC, stout: 0.6, t }));
      g.fillStyle = `rgba(120,10,10,${0.18 * grow})`; g.fillRect(-100, -100, W + 200, H + 200);
      const leave = clamp((t - l2 - 0.4) / 2.6);
      if (leave < 1) figure(g, lerp(560, -160, E.in(leave)), 950, 500, { who: 'busoni', outfit: 'cassock', hat: 'abbe', color: '#0d0805', dir: leave > 0 ? -1 : 1, pose: leave > 0 ? walkPose(t * 6, 0.7) : pose({ nua: 0.3 }), t });
      figure(g, 1340, 950, 500, { who: 'caderousse', outfit: 'coat', color: '#0d0805', dir: -1, pose: PC, stout: 0.6, rim: { dx: -3, dy: -1, color: '#ffc27a', a: 0.6 }, t });
      tableFront(g, 380, 1540, 760, 220, '#120c08');
      candle(g, 960, 762, 1.3, t, 1, 5);
      glow(g, D[0], D[1], 120, '#ffffff', 0.35); gemSprite(g, D[0], D[1], 14, 0, t * 0.5, 1); sparkles(g, t, 10, 5, [D[0] - 30, D[1] - 30, 60, 60], 1, '#ffffff', 16);
      g.restore();
    }],
  ], 0.7);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ Morrel's last morning
function purseInsert(ctx, S, t) {
  const purse = S.at('purse') ?? 12.8, debts = wordAt(S, 'purse', 'debts,'), dia = wordAt(S, 'purse', 'diamond'), sin = wordAt(S, 'purse', 'Sinbad');
  radial(ctx, 960, 540, 1200, [[0, '#8a6a46'], [0.6, '#3a2818'], [1, '#0c0805']]);
  paperTex(ctx, 0.08);
  // the red silk purse, open
  ctx.save(); ctx.translate(560, 640);
  ctx.fillStyle = '#9a1420'; ctx.beginPath(); ctx.moveTo(-170, -40); ctx.quadraticCurveTo(-210, 200, 0, 220); ctx.quadraticCurveTo(210, 200, 170, -40); ctx.quadraticCurveTo(0, -10, -170, -40); ctx.fill();
  ctx.fillStyle = 'rgba(255,120,120,0.25)'; ctx.beginPath(); ctx.ellipse(-60, 60, 50, 110, 0.3, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#d8b25a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-170, -40); ctx.quadraticCurveTo(0, -10, 170, -40); ctx.stroke();
  ctx.restore();
  // the bill, paid
  const b = smooth(clamp((t - debts + 0.4) / 0.8));
  if (b > 0) {
    ctx.save(); ctx.globalAlpha = b; ctx.translate(1080, 420 - 30 * (1 - b)); ctx.rotate(-0.06);
    ctx.drawImage(parchment('morrelBill', 520, 330, 12, { base: '#efe6cf', ruled: [70, 34] }), -260, -165);
    text(ctx, 'Bill of exchange', -230, -118, { fam: 'IM Fell English', size: 30, align: 'left', color: '#2a1a10' });
    text(ctx, '287,500 francs', -230, -70, { fam: 'IM Fell English', size: 28, align: 'left', color: '#2a1a10' });
    text(ctx, 'due 5 September, 11 o’clock', -230, -30, { fam: 'IM Fell English', style: 'italic', size: 24, align: 'left', color: '#2a1a10' });
    const st = smooth(clamp((t - debts - 0.6) / 0.35));
    if (st > 0) { ctx.save(); ctx.rotate(-0.22); ctx.scale(2 - st, 2 - st); ctx.globalAlpha = b * st; ctx.strokeStyle = '#a3141c'; ctx.lineWidth = 6; ctx.strokeRect(-150, 10, 300, 90); text(ctx, 'PAID', 0, 80, { fam: 'Cinzel', weight: 700, size: 66, color: '#a3141c', ls: 10 }); ctx.restore(); }
    ctx.restore();
  }
  // the diamond for Julie's dowry
  const d = smooth(clamp((t - dia + 0.3) / 0.6));
  if (d > 0) { glow(ctx, 560, 560, 200, '#ffffff', 0.4 * d); gemSprite(ctx, 560, 560, 46, 0, 0.0, d); sparkles(ctx, t, 21, 8, [500, 500, 120, 120], d, '#ffffff', 22); }
  // the note: Sinbad the Sailor
  const n = smooth(clamp((t - sin + 1.2) / 0.6));
  if (n > 0) {
    ctx.save(); ctx.globalAlpha = n; ctx.translate(1180, 820); ctx.rotate(0.04);
    ctx.drawImage(parchment('sinbadNote', 460, 170, 14, { base: '#f3ead6' }), -230, -85);
    ctx.restore();
    handwrite(ctx, ['Sinbad the Sailor'], 1000, 836, 50, clamp((t - sin + 0.4) / 1.4), { fam: 'Pinyon Script', size: 54, color: '#2a1a10' });
  }
}
function redPurse(ctx, x, y, s = 1) {
  // the red silk purse, hanging from the hand that holds it
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = '#a3141c';
  ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-28, 30, -17, 52); ctx.quadraticCurveTo(0, 62, 17, 52); ctx.quadraticCurveTo(28, 30, 7, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,140,140,0.3)'; ctx.beginPath(); ctx.ellipse(-8, 32, 6, 14, 0.2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d8b25a'; ctx.fillRect(-9, 3, 18, 4);
  ctx.restore();
}
SCENES.morrelOffice = (ctx, S) => {
  const t = S.t, purse = S.at('purse') ?? 12.8, strike = purse - 1.0, burst = wordAt(S, 'purse', 'bursts'), debts = wordAt(S, 'purse', 'debts,');
  const shoot = wordAt(S, 'owes', 'shoot');
  const room = (g, doorOpen) => {
    radial(g, 900, 520, 1400, [[0, '#7a6852'], [0.6, '#33291f'], [1, '#0b0806']]);
    paperTex(g, 0.06);
    // the clock
    const min = lerp(50, 60, clamp(t / strike));
    clockFace(g, 1400, 330, 120, 10, min, {});
    g.fillStyle = INK; g.fillRect(1386, 450, 28, 260); const sw = Math.sin(t * 3.2) * 0.3; g.save(); g.translate(1400, 470); g.rotate(sw); g.fillRect(-3, 0, 6, 190); g.beginPath(); g.arc(0, 200, 26, 0, TAU); g.fill(); g.restore();
    if (t > strike && t < strike + 3.2) { const k = ((t - strike) % 1.05) / 1.05; glow(g, 1400, 330, 260, '#ffe8b0', 0.45 * (1 - k)); }
    // the calendar
    g.fillStyle = '#e8dcc0'; g.fillRect(1640, 260, 160, 190); g.fillStyle = '#8a1c1c'; g.fillRect(1640, 260, 160, 40);
    text(g, 'SEPTEMBRE', 1720, 288, { fam: 'Cinzel', size: 20, color: '#f4ead8' }); text(g, '5', 1720, 410, { fam: 'IM Fell English', size: 96, color: '#2a1a10' });
    door(g, 300, 200, 260, 680, doorOpen, '#fff0d0', {});
    desk(g, 600, 1240, 830);
    g.fillStyle = '#e8dcc0'; for (let i = 0; i < 6; i++) { g.save(); g.translate(880 + i * 18, 822 - i * 4); g.rotate(-0.05 + i * 0.03); g.fillRect(-60, -6, 120, 8); g.restore(); }
    oilLamp(g, 700, 830, t, 0.6);
  };
  beats(ctx, S, [
    [0, (g) => {
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [strike, 1.1, 1000, 560]], true);
      const open = smooth(clamp((t - burst + 0.2) / 0.35));
      room(g, open);
      const up = smooth(clamp((t - burst) / 0.5)), take = smooth(clamp((t - shoot) / 1.0));
      // the pistol lying on the desk
      const GUN = [1150, 824];
      g.fillStyle = INK; g.fillRect(GUN[0] - 64, GUN[1] - 3, 82, 7); g.beginPath(); g.ellipse(GUN[0] + 26, GUN[1] - 2, 18, 8, -0.15, 0, TAU); g.fill();
      // Morrel in his chair at the end of the desk: head in his hands; then his hand goes to the pistol and stays there
      const mx = 1300, my = 1010;
      chairSide(g, mx + 8, my, 1, INK, -1);
      const P0 = pose({ sit: 1, lean: 0.42 - 0.12 * take, head: 0.62 + 0.05 * take });
      const nh = headAt(mx, my, 440, P0, -1, 0, 5.5, 3.5), fh = headAt(mx, my, 440, P0, -1, 0, 4.0, -3.5);
      armsTo(mx, my, 440, P0, -1, [lerp(nh[0], GUN[0] + 26, take), lerp(nh[1], GUN[1] - 8, take)], take > 0.5 ? [lerp(fh[0], 1215, (take - 0.5) * 2), lerp(fh[1], 826, (take - 0.5) * 2)] : fh);
      // when the door flies open he gets to his feet
      const P = up > 0 ? mixPose(P0, pose({ sit: 0, lean: -0.04, head: -0.12, nua: 0.35, nfa: 0.5, fua: 0.2, ffa: 0.6 }), up) : P0;
      figure(g, mx, my, 440, { who: 'morrel', outfit: 'coat', color: INK, dir: -1, pose: P, t });
      if (open > 0) {
        const run = clamp((t - burst) / 1.2), jx = lerp(330, 760, E.out(run));
        const jh = figure(g, jx, 1000, 390, { who: 'julie', outfit: 'dress', color: INK, dir: 1, pose: run < 1 ? walkPose(t * 9, 1.1) : pose({ nua: 2.2, nfa: 0.3, head: -0.1 }), t });
        redPurse(g, jh.nearHand[0], jh.nearHand[1]);
      }
      g.restore();
    }],
    [debts - 0.9, (g) => purseInsert(g, S, t)],
    [S.dur - 3.4, (g) => {
      g.save(); camKeys(g, t, [[S.dur - 3.4, 1.06, 900, 560], [S.dur, 1.1, 860, 560]]);
      room(g, 1);
      // father and daughter
      figure(g, 820, 1010, 440, { who: 'morrel', outfit: 'coat', color: INK, dir: 1, pose: pose({ lean: 0.12, head: 0.2, nua: 1.6, nfa: 1.1, fua: 1.4, ffa: 1.2 }), t });
      figure(g, 930, 1005, 390, { who: 'julie', outfit: 'dress', color: INK, dir: -1, pose: pose({ lean: 0.1, head: 0.15, nua: 1.7, nfa: 1.0, fua: 1.5, ffa: 1.1 }), t });
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.5);
};
