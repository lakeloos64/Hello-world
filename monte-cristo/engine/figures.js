/* figures.js — articulated silhouette people, profile portraits and cameo frames. */
'use strict';

// ------------------------------------------------------------ poses
const POSE0 = { lean: 0, head: 0, nua: 0.06, nfa: 0.12, fua: -0.06, ffa: 0.12, nth: 0.02, nsh: 0.02, fth: -0.02, fsh: 0.02, crouch: 0 };
function pose(over) { return Object.assign({}, POSE0, over || {}); }
function mixPose(a, b, t) {
  const o = {}; const keys = new Set([...Object.keys(POSE0), ...Object.keys(a || {}), ...Object.keys(b || {})]);
  for (const k of keys) o[k] = lerp(+(a[k] ?? POSE0[k] ?? 0), +(b[k] ?? POSE0[k] ?? 0), t);
  return o;
}
function walkPose(ph, amt = 1, base) {
  const s = Math.sin(ph), c = Math.cos(ph);
  return Object.assign(pose(base), {
    nth: 0.42 * s * amt, fth: -0.42 * s * amt,
    nsh: (0.15 + 0.55 * Math.max(0, -c)) * amt, fsh: (0.15 + 0.55 * Math.max(0, c)) * amt,
    nua: -0.32 * s * amt + 0.04, fua: 0.32 * s * amt - 0.04, nfa: 0.25, ffa: 0.25,
    lean: 0.05 * amt,
  });
}
// keyframed poses: keys = [[time, poseObj], ...]
function keyPose(keys, t) {
  if (t <= keys[0][0]) return pose(keys[0][1]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, p0] = keys[i], [t1, p1] = keys[i + 1];
    if (t <= t1) return mixPose(pose(p0), pose(p1), E.inOut((t - t0) / (t1 - t0)));
  }
  return pose(keys[keys.length - 1][1]);
}

// ------------------------------------------------------------ figure
// x,y = point between feet on the ground; h = standing height in px; dir = 1 faces right
// o: {pose, dir, outfit, hat, hair, color, rim:{dx,dy,color}, prop, bob, speaking}
function figure(ctx, x, y, h, o = {}) {
  if (o.rim) {
    const r = o.rim;
    figureShape(ctx, x + (r.dx || 0), y + (r.dy || 0), h, Object.assign({}, o, { color: rgba(r.color || '#ffd9a0', r.a === undefined ? 0.9 : r.a), rim: null, glowProp: false }));
  }
  return figureShape(ctx, x, y, h, o);
}
// where a figure's shoulder is (same geometry as figureShape), in the caller's space
function shoulderAt(x, y, h, P, dir = 1, bob = 0) {
  const u = h / 100, lean = P.lean || 0, crouch = P.crouch || 0, sit = P.sit || 0, kneel = P.kneel || 0;
  const hipY = lerp(lerp(-50 * u + crouch * 18 * u, -26 * u, sit), -27 * u, kneel);
  const sx = 0.3 * u, dy = -27 * u, c = Math.cos(lean), s = Math.sin(lean);
  return [x + dir * (sx * c - dy * s), y + bob + hipY + sx * s + dy * c];
}
// world position of a point on the head: (fx, fy) in head units from its centre, turned with head tilt and lean
function headAt(x, y, h, P, dir = 1, bob = 0, fx = 0, fy = 0) {
  const u = h / 100, lean = P.lean || 0, crouch = P.crouch || 0, sit = P.sit || 0, kneel = P.kneel || 0, th = P.head || 0;
  const hipY = lerp(lerp(-50 * u + crouch * 18 * u, -26 * u, sit), -27 * u, kneel);
  const vx = 0.8 * u + fx * u, vy = -7.6 * u + fy * u, ct = Math.cos(th), st = Math.sin(th);
  const lx = 0.6 * u + vx * ct - vy * st, ly = hipY - 31 * u + vx * st + vy * ct;
  const c = Math.cos(lean), s = Math.sin(lean), dy = ly - hipY;
  return [x + dir * (lx * c - dy * s), y + bob + hipY + lx * s + dy * c];
}
// set both arms so the hands go to two points (near hand to n, far hand to f)
function armsTo(x, y, h, P, dir, n, f) {
  if (n) { const a = reach(x, y, h, P, n[0], n[1], dir); P.nua = a.ua; P.nfa = a.fa; }
  if (f) { const a = reach(x, y, h, P, f[0], f[1], dir); P.fua = a.ua; P.ffa = a.fa; }
  return P;
}
// arm angles {ua, fa} that put the hand on (tx, ty); elbow bends the natural way where it can
function reach(x, y, h, P, tx, ty, dir = 1, bob = 0) {
  const u = h / 100, lean = P.lean || 0;
  const [Sx, Sy] = shoulderAt(0, 0, h, P, 1, 0);
  const lx = (tx - x) * dir, ly = ty - y - bob;
  const L1 = 16.5 * u, L2 = 17.7 * u;
  let dx = lx - Sx, dy = ly - Sy, d = Math.hypot(dx, dy);
  const dmax = (L1 + L2) * 0.995, dmin = Math.abs(L1 - L2) + 0.01 * u;
  if (d > dmax) { dx *= dmax / d; dy *= dmax / d; d = dmax; }
  if (d < dmin) { const k = dmin / Math.max(d, 1e-6); dx *= k; dy *= k; d = dmin; }
  const phi = Math.atan2(dx, dy);
  const al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  let best = null;
  for (const sg of [1, -1]) {
    const w1 = phi - sg * al, ex = Math.sin(w1) * L1, ey = Math.cos(w1) * L1;
    let fa = Math.atan2(dx - ex, dy - ey) - w1;
    while (fa > Math.PI) fa -= 2 * Math.PI; while (fa < -Math.PI) fa += 2 * Math.PI;
    const c = { ua: w1 + lean, fa };
    if (!best || (fa >= -0.02 && best.fa < -0.02)) best = c;
  }
  return best;
}
function limb(ctx, x1, y1, x2, y2, w1, w2) {
  const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a);
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1, y1 + ny * w1); ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
  ctx.arc(x2, y2, w2, a + Math.PI / 2, a - Math.PI / 2, true);
  ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
  ctx.arc(x1, y1, w1, a - Math.PI / 2, a + Math.PI / 2, true);
  ctx.fill();
}
function genericSpec(o) {
  const hair = o.hair || 'short';
  const sp = { nose: 0.12, hook: 0.05, lip: 0.3, chin: 0.02, hair: 'short' };
  if (hair === 'long') sp.hair = 'long';
  else if (hair === 'bun') sp.hair = 'bun';
  else if (hair === 'woman') { sp.hair = 'bun'; sp.fem = 1; sp.nose = 0.085; sp.lip = 0.5; }
  else if (hair === 'beard') { sp.hair = 'short'; sp.beard = 'full'; }
  else if (hair === 'wild') { sp.hair = 'wild'; sp.beard = 'long'; sp.age = 1; }
  else if (hair === 'curly') sp.hair = 'curly';
  else if (hair === 'bald') sp.hair = 'bald';
  return sp;
}
function figureShape(ctx, x, y, h, o) {
  const P = o.pose || POSE0; const u = h / 100; const dir = o.dir || 1;
  const outfit = o.outfit || 'coat';
  const stout = o.stout || 0;
  ctx.save(); ctx.translate(x, y + (o.bob || 0)); ctx.scale(dir, 1);
  ctx.fillStyle = o.color || PAL.ink; ctx.strokeStyle = o.color || PAL.ink;
  const crouch = P.crouch || 0;
  const sit = P.sit || 0, kneel = P.kneel || 0;
  const hipY = lerp(lerp(-50 * u + crouch * 18 * u, -26 * u, sit), -27 * u, kneel);
  const pt = (x0, y0, L, a) => [x0 + Math.sin(a) * L, y0 + Math.cos(a) * L];
  const longSkirt = outfit === 'dress' || outfit === 'cassock' || outfit === 'robe';
  const legW = outfit === 'sailor' ? 5.6 : 5.0;
  const drawLeg = (th, sh) => {
    if (sit > 0) { const t2 = 1.42 + (th - 0.02) * 0.4; th = lerp(th, t2, sit); sh = lerp(sh, t2 - 0.06, sit); }
    if (kneel > 0) { th = lerp(th, 0.05 + (th - 0.02) * 0.3, kneel); sh = lerp(sh, 1.62, kneel); }
    if (P.squat && crouch > 0 && !sit && !kneel) {
      // bend the knees so the feet stay on the ground
      const D = 49 - 18 * crouch; let lo = 0, hi = 1.7;
      for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; const v = 25 * Math.cos(th + m) + 24 * Math.cos(th - sh - 0.95 * m); if (v > D) lo = m; else hi = m; }
      const a = (lo + hi) / 2; th += a; sh += 1.95 * a;
    }
    const [kx, ky] = pt(0, hipY, 25 * u, th); const [ax, ay] = pt(kx, ky, 24 * u, th - sh);
    limb(ctx, 0, hipY, kx, ky, legW * u, 3.5 * u); limb(ctx, kx, ky, ax, ay, 3.5 * u, outfit === 'sailor' ? 3.2 * u : 2.4 * u);
    // shoe
    ctx.beginPath(); ctx.moveTo(ax - 2.6 * u, ay - 1.2 * u); ctx.quadraticCurveTo(ax + 2 * u, ay - 3.2 * u, ax + 6.6 * u, ay + 0.6 * u);
    ctx.quadraticCurveTo(ax + 7.4 * u, ay + 2.2 * u, ax + 5 * u, ay + 2.2 * u); ctx.lineTo(ax - 2.8 * u, ay + 2.2 * u); ctx.closePath(); ctx.fill();
  };
  if (!longSkirt || outfit === 'robe') { drawLeg(P.fth, P.fsh); drawLeg(P.nth, P.nsh); }
  // upper body rotates by lean around the hip
  ctx.save(); ctx.translate(0, hipY); ctx.rotate(P.lean); ctx.translate(0, -hipY);
  const shY = hipY - 29 * u, shX = 0.3 * u;
  const sleeve = outfit === 'coat' || outfit === 'cloak' || outfit === 'soldier' ? 3.9 : 3.5;
  const drawArm = (ua, fa) => {
    const [ex, ey] = pt(shX, shY + 2 * u, 16.5 * u, ua); const [hx, hy] = pt(ex, ey, 15.5 * u, ua + fa);
    limb(ctx, shX, shY + 2 * u, ex, ey, sleeve * u, 2.9 * u); limb(ctx, ex, ey, hx, hy, 2.9 * u, 2.2 * u);
    // hand: small oval continuing the forearm
    const a = ua + fa, [cx, cy] = pt(hx, hy, 2.2 * u, a);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-a); ctx.beginPath(); ctx.ellipse(0, 0, 2.0 * u, 2.9 * u, 0, 0, TAU); ctx.fill(); ctx.restore();
    return [cx, cy];
  };
  const farHand = drawArm(P.fua, P.ffa);
  // torso: shaped back and chest
  const fem = outfit === 'dress';
  const chest = fem ? 8.6 : 8.4 + stout * 1.5, belly = 5.8 + stout * 7;
  ctx.beginPath();
  ctx.moveTo(-2.6 * u, shY - 3 * u);
  ctx.quadraticCurveTo(-6.8 * u, shY - 1.5 * u, -7.2 * u, shY + 5 * u);
  ctx.quadraticCurveTo(-7.6 * u, shY + 15 * u, -5.4 * u - stout * u, hipY - 9 * u);
  ctx.quadraticCurveTo(-8.6 * u - stout * u, hipY - 4 * u, -6.8 * u, hipY + 3 * u);
  ctx.lineTo(4.6 * u, hipY + 3 * u);
  ctx.quadraticCurveTo(belly * u + 1 * u, hipY - 5 * u, (fem ? 4.6 : 5.4 + stout * 3) * u, hipY - 12 * u);
  ctx.quadraticCurveTo((chest + 1.4 + stout * 2) * u, shY + 9 * u, (chest - 1) * u, shY + 3 * u);
  ctx.quadraticCurveTo(5.8 * u, shY - 1 * u, 2.6 * u, shY - 3 * u);
  ctx.closePath(); ctx.fill();
  // garments
  if (outfit === 'coat' || outfit === 'cloak' || outfit === 'soldier') {
    const sw = (P.nth - P.fth) * 6 * u;
    ctx.beginPath(); ctx.moveTo(-6.4 * u - stout * u, hipY - 8 * u); ctx.lineTo((5.4 + stout * 3) * u, hipY - 8 * u);
    ctx.quadraticCurveTo(7.4 * u + sw * 0.2, hipY + 8 * u, 6.2 * u + sw * 0.35, hipY + 22 * u);
    ctx.lineTo(-10.5 * u - sw * 0.5, hipY + 23 * u);
    ctx.quadraticCurveTo(-9 * u, hipY + 6 * u, -6.4 * u - stout * u, hipY - 8 * u); ctx.fill();
  }
  if (outfit === 'cloak') {
    const flap = Math.sin((o.t || 0) * 2.3) * 3 * u + (o.wind || 0) * 10 * u;
    ctx.beginPath(); ctx.moveTo(-3 * u, shY - 3 * u); ctx.quadraticCurveTo(-17 * u - flap, hipY - 4 * u, -15 * u - flap * 1.4, hipY + 36 * u);
    ctx.quadraticCurveTo(-5 * u - flap * 0.5, hipY + 33 * u, 2 * u, hipY + 32 * u); ctx.lineTo(7 * u, shY + 6 * u); ctx.closePath(); ctx.fill();
  }
  if (outfit === 'sailor') { // short jacket hem
    ctx.beginPath(); ctx.moveTo(-7 * u, hipY - 8 * u); ctx.lineTo(6 * u, hipY - 8 * u); ctx.lineTo(6.5 * u, hipY + 1 * u); ctx.lineTo(-7.6 * u, hipY + 2 * u); ctx.fill();
  }
  if (longSkirt) {
    // the skirt hangs from the waist but follows the legs, not the leaning torso
    ctx.save(); ctx.translate(0, hipY); ctx.rotate(-P.lean * 0.85); ctx.translate(0, -hipY);
    const swing = (P.nth - P.fth) * 5 * u + Math.sin((o.t || 0) * 1.5) * 0.6 * u;
    const wide = o.lie ? 6.8 : outfit === 'dress' ? 16 : outfit === 'cassock' ? 10.5 : 11.5; // lying down, the cloth drapes instead of flaring
    const hem = hipY + 49 * u - crouch * 18 * u;
    ctx.beginPath(); ctx.moveTo(-6.4 * u, hipY - 10 * u); ctx.lineTo(5 * u, hipY - 10 * u);
    ctx.quadraticCurveTo(wide * 0.55 * u + swing, hipY + 18 * u, wide * u + swing, hem);
    ctx.quadraticCurveTo(0, hem + 2.5 * u, -wide * 1.05 * u + swing * 0.4, hem);
    ctx.quadraticCurveTo(-wide * 0.6 * u, hipY + 18 * u, -6.4 * u, hipY - 10 * u); ctx.fill();
    if (outfit === 'robe' && !o.lie) { // ragged hem
      ctx.beginPath(); for (let i = 0; i < 7; i++) { const xx = -wide * u + i * wide * u / 3.2; ctx.moveTo(xx, hem - 2 * u); ctx.lineTo(xx + 2 * u, hem + 3 * u); ctx.lineTo(xx + 4 * u, hem - 2 * u); } ctx.fill();
    }
    ctx.restore();
  }
  // head (shared with the profile portraits so characters keep their faces)
  const spec = Object.assign({}, o.who ? (PEOPLE[o.who] || PEOPLE.edmond) : genericSpec(o));
  if (o.hat !== undefined) spec.hat = o.hat === 'none' ? null : o.hat;
  const hs = 12.6 * u, hcx = 1.4 * u, hcy = shY - 9.6 * u;
  ctx.save(); ctx.translate(0.6 * u, shY - 2 * u); ctx.rotate(P.head); ctx.translate(hcx - 0.6 * u, hcy - (shY - 2 * u));
  ctx.scale(hs, hs); headShape(ctx, spec); ctx.restore();
  // near arm
  const nearHand = drawArm(P.nua, P.nfa);
  ctx.restore();
  // props (in the figure's local frame, after lean)
  const prop = o.prop;
  if (prop) {
    ctx.save(); ctx.translate(0, hipY); ctx.rotate(P.lean); ctx.translate(0, -hipY);
    const [hx, hy2] = nearHand;
    if (prop === 'musket') { ctx.save(); ctx.lineWidth = 2.4 * u; ctx.beginPath(); ctx.moveTo(hx - 5 * u, hy2 + 20 * u); ctx.lineTo(hx + 4 * u, hy2 - 46 * u); ctx.stroke(); ctx.lineWidth = 0.9 * u; ctx.beginPath(); ctx.moveTo(hx + 4 * u, hy2 - 46 * u); ctx.lineTo(hx + 5.2 * u, hy2 - 58 * u); ctx.stroke(); ctx.restore(); }
    else if (prop === 'cane') { ctx.save(); ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.moveTo(hx, hy2); ctx.lineTo(hx + 7 * u, -0.5 * u); ctx.stroke(); ctx.restore(); }
    else if (prop === 'lantern') {
      ctx.beginPath(); ctx.moveTo(hx, hy2); ctx.lineTo(hx, hy2 + 3 * u); ctx.lineWidth = 0.8 * u; ctx.stroke();
      ctx.fillRect(hx - 2.6 * u, hy2 + 3 * u, 5.2 * u, 7 * u);
      if (o.glowProp !== false) { ctx.save(); ctx.scale(dir, 1); glow(ctx, dir * hx, hy2 + 6.5 * u, 150 * u, '#ffb54d', 0.5); glow(ctx, dir * hx, hy2 + 6.5 * u, 16 * u, '#fff0c0', 0.9); ctx.restore(); }
    }
    else if (prop === 'knife') { ctx.save(); if (o.propColor) ctx.strokeStyle = o.propColor; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(hx, hy2); ctx.lineTo(hx + 8 * u, hy2 - 3.5 * u); ctx.stroke(); ctx.restore(); }
    else if (prop === 'spade') { ctx.save(); ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.moveTo(hx - 2 * u, hy2 - 8 * u); ctx.lineTo(hx + 9 * u, hy2 + 22 * u); ctx.stroke(); ctx.beginPath(); ctx.moveTo(hx + 6 * u, hy2 + 20 * u); ctx.lineTo(hx + 14 * u, hy2 + 17 * u); ctx.lineTo(hx + 16 * u, hy2 + 27 * u); ctx.lineTo(hx + 10.5 * u, hy2 + 30 * u); ctx.fill(); ctx.restore(); }
    else if (prop === 'letter') { ctx.save(); ctx.fillStyle = o.letterColor || '#efe3c4'; ctx.translate(hx, hy2); ctx.rotate(-0.3); ctx.fillRect(-1 * u, -7 * u, 9 * u, 7 * u); ctx.restore(); }
    else if (prop === 'pistol') { ctx.save(); ctx.translate(hx, hy2); ctx.rotate(-(P.nua + P.nfa) + Math.PI / 2); ctx.fillRect(0, -1 * u, 9 * u, 2 * u); ctx.fillRect(-1.2 * u, -1 * u, 2.6 * u, 5 * u); ctx.restore(); }
    else if (prop === 'glass') { ctx.save(); ctx.fillStyle = o.glassColor || rgba('#f6e0b0', 0.9); ctx.beginPath(); ctx.moveTo(hx - 1.6 * u, hy2 - 7 * u); ctx.lineTo(hx + 1.6 * u, hy2 - 7 * u); ctx.lineTo(hx + 0.3 * u, hy2 - 3 * u); ctx.lineTo(hx + 0.3 * u, hy2 - 0.5 * u); ctx.lineTo(hx - 0.3 * u, hy2 - 0.5 * u); ctx.lineTo(hx - 0.3 * u, hy2 - 3 * u); ctx.closePath(); ctx.fill(); ctx.restore(); }
    else if (prop === 'book') { ctx.save(); ctx.fillStyle = o.propColor || ctx.fillStyle; ctx.translate(hx, hy2); ctx.rotate(-0.5); ctx.fillRect(-1 * u, -5 * u, 7 * u, 9 * u); ctx.restore(); }
    else if (prop === 'sword') { ctx.save(); ctx.lineWidth = 0.9 * u; ctx.translate(hx, hy2); ctx.rotate(-(P.nua + P.nfa) + Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(40 * u, 0); ctx.stroke(); ctx.fillRect(-0.6 * u, -3 * u, 1.2 * u, 6 * u); ctx.restore(); }
    ctx.restore();
  }
  ctx.restore();
  const rot = (px, py) => { // apply the lean rotation about the hip to a local point
    const c = Math.cos(P.lean), s2 = Math.sin(P.lean), dy = py - hipY;
    return [px * c - dy * s2, hipY + px * s2 + dy * c];
  };
  const nh = rot(nearHand[0], nearHand[1]), fh = rot(farHand[0], farHand[1]), hd = rot(hcx, hcy);
  const by = y + (o.bob || 0);
  return { nearHand: [x + dir * nh[0], by + nh[1]], farHand: [x + dir * fh[0], by + fh[1]], head: [x + dir * hd[0], by + hd[1]], u };
}

// ------------------------------------------------------------ profile portraits
function catmull(ctx, pts, closed = false, tension = 0.5) {
  const n = pts.length; if (n < 2) return;
  const p = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  ctx.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2);
    const t = tension / 3 * 2;
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t / 2, p1[1] + (p2[1] - p0[1]) * t / 2,
      p2[0] - (p3[0] - p1[0]) * t / 2, p2[1] - (p3[1] - p1[1]) * t / 2, p2[0], p2[1]);
  }
}
const PEOPLE = {
  edmond: { nose: 0.13, hook: 0.0, lip: 0.4, chin: 0.02, hair: 'curly', collar: 'sailor' },
  count: { nose: 0.15, hook: 0.35, lip: 0.2, chin: 0.03, hair: 'swept', collar: 'cravat', gaunt: 0.5 },
  count_hat: { nose: 0.15, hook: 0.35, lip: 0.2, chin: 0.03, hair: 'swept', collar: 'cloak', hat: 'top', gaunt: 0.5 },
  mercedes: { nose: 0.085, hook: -0.1, lip: 0.6, chin: -0.01, hair: 'bun', collar: 'lace', fem: 1 },
  mercedes_old: { nose: 0.085, hook: -0.05, lip: 0.45, chin: -0.01, hair: 'veil', collar: 'dark', fem: 1 },
  father: { nose: 0.13, hook: 0.1, lip: 0.15, chin: -0.04, hair: 'bald', collar: 'plain', age: 1, stoop: 0.25 },
  morrel: { nose: 0.13, hook: 0.05, lip: 0.3, chin: 0.02, hair: 'short', sideburns: 1, collar: 'cravat', age: 0.5 },
  danglars: { nose: 0.1, hook: -0.05, lip: 0.35, chin: -0.05, hair: 'receding', collar: 'high', fat: 0.8 },
  danglars_old: { nose: 0.1, hook: -0.05, lip: 0.35, chin: -0.05, hair: 'receding', collar: 'cravat', fat: 1, age: 0.4 },
  fernand: { nose: 0.14, hook: 0.15, lip: 0.35, chin: 0.05, hair: 'curly', mustache: 1, collar: 'plain' },
  fernand_old: { nose: 0.14, hook: 0.2, lip: 0.3, chin: 0.05, hair: 'short', mustache: 1, sideburns: 1, collar: 'military', age: 0.4 },
  caderousse: { nose: 0.1, hook: -0.2, lip: 0.45, chin: -0.06, hair: 'cap', beard: 'stubble', collar: 'plain', fat: 0.6 },
  villefort: { nose: 0.15, hook: 0.45, lip: 0.15, chin: 0.04, hair: 'short', collar: 'high' },
  villefort_old: { nose: 0.15, hook: 0.45, lip: 0.12, chin: 0.04, hair: 'receding', collar: 'high', age: 0.5, gaunt: 0.4 },
  faria: { nose: 0.14, hook: 0.25, lip: 0.2, chin: 0.0, hair: 'wild', beard: 'long', collar: 'robe', age: 1 },
  albert: { nose: 0.12, hook: 0.0, lip: 0.35, chin: 0.02, hair: 'wavy', collar: 'cravat' },
  haydee: { nose: 0.09, hook: 0.05, lip: 0.6, chin: 0.0, hair: 'long', hat: 'coins', collar: 'veil', fem: 1 },
  benedetto: { nose: 0.12, hook: -0.05, lip: 0.3, chin: 0.03, hair: 'slick', collar: 'cravat', smirk: 1 },
  valentine: { nose: 0.08, hook: -0.1, lip: 0.5, chin: -0.01, hair: 'ringlets', collar: 'lace', fem: 1 },
  maximilien: { nose: 0.13, hook: 0.05, lip: 0.3, chin: 0.03, hair: 'short', mustache: 1, collar: 'military' },
  napoleon: { nose: 0.13, hook: 0.1, lip: 0.3, chin: 0.05, hair: 'short', hat: 'bicorne', collar: 'military' },
  dumas: { nose: 0.12, hook: -0.1, lip: 0.6, chin: 0.0, hair: 'afro', mustache: 1, collar: 'cravat', fat: 0.5 },
  ali: { nose: 0.15, hook: 0.3, lip: 0.2, chin: 0.0, hair: 'none', hat: 'turban', beard: 'full', collar: 'robe', age: 0.8 },
  heloise: { nose: 0.09, hook: 0.0, lip: 0.4, chin: 0.0, hair: 'updo', collar: 'lace', fem: 1 },
  noirtier: { nose: 0.14, hook: 0.2, lip: 0.15, chin: -0.02, hair: 'white', collar: 'plain', age: 1 },
};
// head in unit space: head centre near (0,0), about 1.05 units from crown to chin, facing right.
function headShape(ctx, P) {
  const fat = P.fat || 0, fem = P.fem || 0, gaunt = P.gaunt || 0;
  const nose = P.nose, hook = P.hook || 0, lip = P.lip || 0.3, chin = P.chin || 0;
  // neck
  ctx.beginPath(); ctx.moveTo(-0.17, 0.35); ctx.lineTo(0.2 - fem * 0.03, 0.42); ctx.lineTo(0.24, 0.9); ctx.lineTo(-0.26, 0.9); ctx.closePath(); ctx.fill();
  const f = [
    [0.1, -0.58], [0.3, -0.47], [0.37, -0.3], [0.385, -0.14], [0.36, -0.08],
    [0.37 + nose * 0.5 + hook * 0.03, 0.0], [0.37 + nose, 0.11 - hook * 0.02], [0.395, 0.16],
    [0.395 + lip * 0.035, 0.205], [0.37, 0.245], [0.385 + lip * 0.03 - (P.smirk ? 0.01 : 0), 0.28],
    [0.35, 0.32], [0.375 + chin, 0.385], [0.3 + chin * 0.5, 0.46 + fat * 0.04], [0.12 - gaunt * 0.03, 0.47 + fat * 0.07],
    [0.15, 0.6], [-0.14, 0.6], [-0.18, 0.36], [-0.43, 0.08], [-0.46, -0.18], [-0.32, -0.48],
  ];
  ctx.beginPath(); catmull(ctx, f, true, 0.5); ctx.fill();
  if (fat > 0.3) { ctx.beginPath(); ctx.ellipse(0.2, 0.5 + fat * 0.02, 0.17 * fat, 0.09 * fat, 0.3, 0, TAU); ctx.fill(); }
  const hair = P.hair;
  ctx.beginPath();
  if (hair === 'wild') {
    // long, uncombed hair: tufts sticking out round the crown and hanging down the back of the neck
    const r = mulberry32(hashStr('wild' + (P.nose * 1000)));
    const base = [], N = 11, a0 = 50, a1 = 262;
    for (let i = 0; i <= N; i++) {
      const deg = a0 + (a1 - a0) * i / N, th = deg * Math.PI / 180, R = 0.53;
      let x = -0.06 + Math.cos(th) * R, y = -0.1 - Math.sin(th) * R * 1.08;
      if (deg > 180) { const k = (deg - 180) / (a1 - 180); y += 0.32 * k; x -= 0.06 * Math.sin(k * Math.PI); }
      base.push([x, y]);
    }
    ctx.moveTo(base[0][0], base[0][1]);
    for (let i = 0; i < N; i++) {
      const [x0, y0] = base[i], [x1, y1] = base[i + 1], mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      let nx = mx + 0.06, ny = my + 0.1; const nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
      const bx = nx - 0.5, by = ny + 0.2, bl = Math.hypot(bx, by), len = i % 3 === 1 ? 0.1 + r() * 0.08 : 0.02 + r() * 0.05;
      const tx = mx + bx / bl * len, ty = my + by / bl * len;
      ctx.quadraticCurveTo(lerp(x0, tx, 0.55) + nx * 0.03, lerp(y0, ty, 0.55) + ny * 0.03, tx, ty);
      ctx.quadraticCurveTo(lerp(tx, x1, 0.5) + nx * 0.02, lerp(ty, y1, 0.5) + ny * 0.02, x1, y1);
    }
    for (const [x, y] of [[-0.24, 0.7], [-0.2, 0.9], [-0.13, 0.66], [-0.07, 0.82], [-0.02, 0.56]]) ctx.lineTo(x, y);
    ctx.lineTo(-0.02, 0.3); ctx.lineTo(0.06, -0.15); ctx.lineTo(0.22, -0.42); ctx.closePath();
  } else if (hair === 'curly' || hair === 'afro' || hair === 'ringlets' || hair === 'white') {
    const r = mulberry32(hashStr(hair + (P.nose * 1000)));
    const big = hair === 'afro' ? 1.35 : 1;
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI * 0.95 + (i / 25) * Math.PI * 1.25;
      const rr = 0.47 * big + r() * 0.05;
      const cx = -0.05 + Math.cos(a) * rr * 0.95, cy = -0.08 + Math.sin(a) * rr * 0.98;
      if (cx > 0.28 && cy > -0.32) continue;
      ctx.moveTo(cx + 0.09, cy); ctx.arc(cx, cy, 0.075 + r() * 0.045, 0, TAU);
    }
    if (hair === 'ringlets') { for (let i = 0; i < 5; i++) { ctx.moveTo(-0.32 + 0.07, 0.15 + i * 0.1); ctx.arc(-0.32 + (i % 2) * 0.05, 0.15 + i * 0.1, 0.06, 0, TAU); } }
  } else if (hair === 'short' || hair === 'slick' || hair === 'receding' || hair === 'swept' || hair === 'wavy') {
    const front = hair === 'receding' ? 0.05 : hair === 'slick' ? 0.26 : 0.3;
    ctx.moveTo(front, -0.5);
    ctx.quadraticCurveTo(0.0, -0.66, -0.3, -0.52); ctx.quadraticCurveTo(-0.52, -0.32, -0.47, 0.0);
    const back = hair === 'swept' ? 0.42 : hair === 'wavy' ? 0.3 : 0.18;
    ctx.quadraticCurveTo(-0.46, back, -0.3, back + 0.06); ctx.lineTo(-0.15, 0.1);
    ctx.quadraticCurveTo(-0.05, -0.32, front, -0.45);
    if (hair === 'wavy') { ctx.moveTo(0.3, -0.5); ctx.quadraticCurveTo(0.42, -0.42, 0.32, -0.33); }
  } else if (hair === 'bun' || hair === 'updo') {
    ctx.moveTo(0.3, -0.48); ctx.quadraticCurveTo(0.0, -0.68, -0.32, -0.5); ctx.quadraticCurveTo(-0.5, -0.25, -0.38, 0.05);
    ctx.lineTo(-0.15, 0.0); ctx.quadraticCurveTo(-0.05, -0.35, 0.3, -0.42);
    ctx.moveTo(-0.38, hair === 'updo' ? -0.55 : -0.2); ctx.arc(-0.44, hair === 'updo' ? -0.55 : -0.2, 0.17, 0, TAU);
    ctx.moveTo(0.36, -0.36); ctx.arc(0.3, -0.36, 0.06, 0, TAU);
  } else if (hair === 'long') {
    ctx.moveTo(0.3, -0.48); ctx.quadraticCurveTo(0.0, -0.68, -0.34, -0.5); ctx.quadraticCurveTo(-0.6, -0.1, -0.5, 0.5);
    ctx.quadraticCurveTo(-0.55, 0.85, -0.7, 1.1); ctx.lineTo(-0.2, 0.9); ctx.lineTo(-0.16, 0.0); ctx.quadraticCurveTo(-0.05, -0.35, 0.3, -0.42);
  } else if (hair === 'bald') {
    ctx.moveTo(-0.3, -0.25); ctx.quadraticCurveTo(-0.5, -0.1, -0.44, 0.15); ctx.lineTo(-0.2, 0.12); ctx.closePath();
  } else if (hair === 'cap') {
    ctx.moveTo(0.33, -0.36); ctx.quadraticCurveTo(0.1, -0.72, -0.4, -0.45); ctx.quadraticCurveTo(-0.52, -0.25, -0.44, -0.1); ctx.lineTo(0.42, -0.3); ctx.closePath();
  } else if (hair === 'veil') {
    ctx.moveTo(0.34, -0.45); ctx.quadraticCurveTo(0.05, -0.75, -0.42, -0.5); ctx.quadraticCurveTo(-0.7, 0.2, -0.85, 1.4); ctx.lineTo(-0.2, 1.2); ctx.lineTo(-0.15, 0.2); ctx.quadraticCurveTo(-0.05, -0.3, 0.34, -0.38);
  }
  ctx.fill();
  if (P.sideburns) { ctx.beginPath(); ctx.moveTo(-0.02, -0.12); ctx.quadraticCurveTo(0.08, 0.05, 0.02, 0.3); ctx.lineTo(-0.1, 0.25); ctx.lineTo(-0.12, -0.12); ctx.fill(); }
  if (P.mustache) { ctx.beginPath(); ctx.moveTo(0.4, 0.17); ctx.quadraticCurveTo(0.43, 0.215, 0.38, 0.23); ctx.quadraticCurveTo(0.3, 0.24, 0.28, 0.21); ctx.quadraticCurveTo(0.33, 0.18, 0.4, 0.17); ctx.fill(); }
  if (P.beard === 'long' || P.beard === 'full') {
    const L = P.beard === 'long' ? 0.75 : 0.45;
    ctx.beginPath(); ctx.moveTo(0.0, 0.05); ctx.quadraticCurveTo(0.42, 0.18, 0.42, 0.3); ctx.quadraticCurveTo(0.45, 0.4 + L * 0.3, 0.26, 0.42 + L);
    ctx.quadraticCurveTo(0.05, 0.4 + L * 0.7, -0.1, 0.35); ctx.closePath(); ctx.fill();
  }
  if (P.beard === 'stubble') { ctx.beginPath(); ctx.moveTo(0.05, 0.15); ctx.quadraticCurveTo(0.39, 0.3, 0.39, 0.4); ctx.quadraticCurveTo(0.3, 0.52, 0.1, 0.5); ctx.closePath(); ctx.fill(); }
  const hat = P.hat;
  ctx.beginPath();
  if (hat === 'top') { ctx.rect(-0.36, -1.05, 0.66, 0.5); ctx.rect(-0.5, -0.6, 0.95, 0.08); }
  else if (hat === 'bicorne') { ctx.moveTo(-0.62, -0.42); ctx.quadraticCurveTo(-0.1, -1.05, 0.55, -0.48); ctx.quadraticCurveTo(-0.05, -0.62, -0.62, -0.42); }
  else if (hat === 'turban') { ctx.ellipse(-0.05, -0.5, 0.52, 0.3, -0.15, 0, TAU); ctx.moveTo(0.18, -0.72); ctx.ellipse(0.0, -0.72, 0.18, 0.12, 0, 0, TAU); }
  else if (hat === 'coins') { ctx.ellipse(-0.08, -0.52, 0.32, 0.12, -0.2, 0, TAU); for (let i = 0; i < 7; i++) { ctx.moveTo(0.3 - i * 0.09 + 0.03, -0.42 + i * 0.01); ctx.arc(0.3 - i * 0.09, -0.42 + i * 0.01, 0.03, 0, TAU); } }
  else if (hat === 'shako') { ctx.moveTo(-0.38, -0.42); ctx.lineTo(-0.44, -1.15); ctx.lineTo(0.4, -1.15); ctx.lineTo(0.36, -0.42); ctx.closePath(); ctx.moveTo(0.3, -0.46); ctx.lineTo(0.64, -0.38); ctx.lineTo(0.3, -0.35); ctx.closePath(); ctx.moveTo(0.1, -1.3); ctx.ellipse(0, -1.3, 0.1, 0.22, 0, 0, TAU); }
  else if (hat === 'cap') { ctx.ellipse(0.0, -0.47, 0.5, 0.22, -0.1, 0, TAU); ctx.rect(0.22, -0.46, 0.42, 0.08); }
  else if (hat === 'abbe') { ctx.ellipse(0, -0.45, 0.85, 0.12, 0, 0, TAU); ctx.moveTo(0.42, -0.48); ctx.ellipse(0, -0.48, 0.42, 0.34, 0, Math.PI, 0); }
  else if (hat === 'veil') { ctx.moveTo(0.36, -0.46); ctx.quadraticCurveTo(-0.05, -0.85, -0.5, -0.45); ctx.quadraticCurveTo(-0.78, 0.4, -0.62, 1.4); ctx.lineTo(-0.1, 1.0); ctx.lineTo(-0.12, 0.2); ctx.quadraticCurveTo(0.0, -0.32, 0.36, -0.38); }
  else if (hat === 'hood') { ctx.moveTo(0.44, -0.34); ctx.quadraticCurveTo(0.1, -0.95, -0.5, -0.5); ctx.lineTo(-0.62, 0.8); ctx.lineTo(0.0, 0.6); ctx.lineTo(0.16, 0.22); ctx.quadraticCurveTo(0.02, -0.2, 0.44, -0.34); }
  ctx.fill();
}
// draw bust profile facing right; (x,y) = head centre; s = head height in px
function profile(ctx, x, y, s, who, color = PAL.ink) {
  const P = typeof who === 'string' ? (PEOPLE[who] || PEOPLE.edmond) : who;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = color; ctx.strokeStyle = color;
  const stoop = P.stoop || 0;
  ctx.rotate(stoop * 0.25);
  ctx.beginPath();
  ctx.moveTo(-0.95, 1.55); ctx.quadraticCurveTo(-0.8, 0.95, -0.25, 0.82); ctx.lineTo(0.22, 0.78);
  ctx.quadraticCurveTo(0.7, 0.86, 0.85, 1.55); ctx.closePath(); ctx.fill();
  headShape(ctx, P);
  const col = P.collar;
  ctx.beginPath();
  if (col === 'sailor') { ctx.moveTo(-0.5, 0.82); ctx.lineTo(-0.2, 0.62); ctx.lineTo(0.25, 0.85); ctx.lineTo(0.05, 1.05); ctx.closePath(); }
  if (col === 'high' || col === 'cravat') { ctx.moveTo(-0.22, 0.55); ctx.lineTo(0.27, 0.6); ctx.lineTo(0.34, 0.82); ctx.lineTo(-0.3, 0.85); ctx.closePath(); if (col === 'cravat') { ctx.moveTo(0.27, 0.75); ctx.quadraticCurveTo(0.46, 0.85, 0.32, 1.0); ctx.lineTo(0.22, 0.85); } }
  if (col === 'military') { ctx.moveTo(-0.24, 0.6); ctx.lineTo(0.27, 0.64); ctx.lineTo(0.3, 0.86); ctx.lineTo(-0.3, 0.86); ctx.closePath(); ctx.moveTo(-0.85, 0.98); ctx.quadraticCurveTo(-0.6, 0.85, -0.35, 0.95); ctx.lineTo(-0.4, 1.06); ctx.quadraticCurveTo(-0.62, 1.12, -0.88, 1.08); }
  if (col === 'lace') { for (let i = 0; i < 8; i++) { ctx.moveTo(-0.32 + i * 0.08 + 0.05, 0.86); ctx.arc(-0.32 + i * 0.08, 0.86, 0.05, 0, TAU); } }
  if (col === 'robe') { ctx.moveTo(-0.6, 0.85); ctx.quadraticCurveTo(-0.2, 0.62, 0.3, 0.8); ctx.lineTo(0.4, 1.0); ctx.lineTo(-0.6, 1.0); }
  if (col === 'veil') { ctx.moveTo(0.3, 0.75); ctx.quadraticCurveTo(-0.2, 0.6, -0.75, 1.1); ctx.lineTo(-0.2, 1.2); }
  if (col === 'cloak') { ctx.moveTo(-0.9, 1.5); ctx.quadraticCurveTo(-0.7, 0.7, -0.25, 0.55); ctx.lineTo(0.32, 0.6); ctx.quadraticCurveTo(0.8, 0.9, 0.95, 1.5); ctx.closePath(); }
  ctx.fill();
  ctx.restore();
}
// gilt oval frame with a silhouette portrait inside
function cameo(ctx, x, y, w, h, who, o = {}) {
  const key = `cameo_${who}_${w}_${h}_${o.bg || 'cream'}`;
  const c = cached(key, w + 60, h + 60, (g) => {
    const cx = (w + 60) / 2, cy = (h + 60) / 2;
    // inner background
    g.save(); g.beginPath(); g.ellipse(cx, cy, w / 2, h / 2, 0, 0, TAU); g.clip();
    const bg = o.bg === 'dark' ? ['#3a2c2c', '#140d0d'] : o.bg === 'cold' ? ['#dfe6ee', '#9fb1c4'] : o.bg === 'eastern' ? ['#f0d9b5', '#c08a4a'] : ['#f6ecd2', '#d8c49a'];
    const gr = g.createRadialGradient(cx - w * 0.1, cy - h * 0.15, 10, cx, cy, h * 0.7);
    gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); g.fillStyle = gr; g.fillRect(0, 0, w + 60, h + 60);
    profile(g, cx - w * 0.04, cy - h * 0.1, h * 0.5, who, o.bg === 'dark' ? '#0b0606' : '#16120f');
    // inner shadow
    const ig = g.createRadialGradient(cx, cy, h * 0.3, cx, cy, h * 0.55); ig.addColorStop(0, 'rgba(0,0,0,0)'); ig.addColorStop(1, 'rgba(40,20,0,0.35)'); g.fillStyle = ig; g.fillRect(0, 0, w + 60, h + 60);
    g.restore();
    // gold frame
    const fr = g.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2);
    fr.addColorStop(0, '#7a5a22'); fr.addColorStop(0.25, '#f4dc8e'); fr.addColorStop(0.5, '#9c7530'); fr.addColorStop(0.75, '#f0d27a'); fr.addColorStop(1, '#6a4a18');
    g.lineWidth = 16; g.strokeStyle = fr; g.beginPath(); g.ellipse(cx, cy, w / 2 + 8, h / 2 + 8, 0, 0, TAU); g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(40,25,5,0.8)'; g.beginPath(); g.ellipse(cx, cy, w / 2 + 1, h / 2 + 1, 0, 0, TAU); g.stroke();
    g.beginPath(); g.ellipse(cx, cy, w / 2 + 16, h / 2 + 16, 0, 0, TAU); g.stroke();
    for (let i = 0; i < 64; i++) { const a = i / 64 * TAU; g.fillStyle = i % 2 ? '#f7e3a0' : '#b8903e'; g.beginPath(); g.arc(cx + Math.cos(a) * (w / 2 + 8), cy + Math.sin(a) * (h / 2 + 8), 2.6, 0, TAU); g.fill(); }
  });
  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  if (o.shadow !== false) { ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; }
  ctx.drawImage(c, x - (w + 60) / 2, y - (h + 60) / 2);
  ctx.restore();
}
