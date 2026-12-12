// Part Four: the Count. Rome and Paris, 1838.
const C4 = '#0c0a0d';
Object.assign(PEOPLE, {
  vampa: { nose: 0.13, hook: 0.1, lip: 0.3, chin: 0.03, hair: 'curly', mustache: 1, collar: 'plain' },
  bandit: { nose: 0.12, hook: 0.0, lip: 0.3, chin: 0.02, hair: 'short', beard: 'stubble', collar: 'plain' },
  gent: { nose: 0.12, hook: 0.05, lip: 0.3, chin: 0.02, hair: 'short', sideburns: 1, collar: 'cravat' },
  lady: { nose: 0.08, hook: -0.05, lip: 0.5, chin: -0.01, hair: 'updo', collar: 'lace', fem: 1 },
});

// ------------------------------------------------------------ props for Rome and Paris
function chandelier(ctx, x, y, s, t, color = C4, a = 1) {
  // hangs from above the frame; y is the height of the candle ring
  ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round';
  ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(x, y - 600); ctx.lineTo(x, y - 30 * s); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, 16 * s, 30 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 6 * s, y + 26 * s); ctx.lineTo(x, y + 60 * s); ctx.lineTo(x + 6 * s, y + 26 * s); ctx.fill();
  const tips = [];
  ctx.lineWidth = 5 * s;
  for (const k of [-1, -0.55, 0.55, 1]) {
    const ax = x + k * 120 * s, ay = y - 6 * s - (1 - Math.abs(k)) * 16 * s;
    ctx.beginPath(); ctx.moveTo(x, y + 10 * s); ctx.quadraticCurveTo(x + k * 70 * s, y + 60 * s, ax, ay); ctx.stroke();
    ctx.fillRect(ax - 4 * s, ay - 26 * s, 8 * s, 26 * s); tips.push([ax, ay - 26 * s]);
    for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.ellipse(x + k * (40 + j * 22) * s, y + (40 - j * 4) * s, 3 * s, 7 * s, 0, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
  tips.forEach(([fx, fy], i) => flame(ctx, fx, fy, 7 * s, 20 * s, t, 3 + i, a));
  glow(ctx, x, y - 10 * s, 460 * s, '#ffcf8a', 0.22 * a);
}
function salon(ctx, t, o = {}) {
  // a grand Paris room: panelled walls, tall arched windows, a chandelier
  const warm = o.warm ?? 1, lx = o.lx ?? 960, ly = o.ly ?? 400;
  const c0 = mixc('#8a6a48', '#5a6478', 1 - warm), c1 = mixc('#2c1c10', '#11161e', 1 - warm);
  radial(ctx, lx, ly, 1450, [[0, c0], [0.55, mixc(c0, c1, 0.75)], [1, '#050404']]);
  paperTex(ctx, 0.06);
  ctx.save(); ctx.strokeStyle = rgba('#000000', 0.22); ctx.lineWidth = 3;
  for (let x = 40; x < W; x += 320) { ctx.strokeRect(x, 760, 250, 180); ctx.strokeRect(x, 170, 250, 520); }
  ctx.fillStyle = rgba('#000000', 0.22); ctx.fillRect(-20, 730, W + 40, 12); ctx.fillRect(-20, 120, W + 40, 18);
  ctx.restore();
  for (const wx of (o.windows || [])) {
    archWindow(ctx, wx, 150, 250, 560, (g) => {
      if (o.night) { vgrad(g, [[0, '#0d1424'], [1, '#2c3a52']], 150, 710); moon(g, wx + 40, 260, 26, 0.8); roofline(g, 7 + wx, 710, 40, 140, '#070a10', wx - 160, wx + 160, true); }
      else { vgrad(g, [[0, '#9ab8d4'], [1, '#e8e2cc']], 150, 710); roofline(g, 7 + wx, 710, 40, 140, '#6a7480', wx - 160, wx + 160); }
    }, { color: C4, frame: 18 });
  }
  if (o.chandelier !== false) chandelier(ctx, o.cx ?? 960, o.cy ?? 150, 1.1, t, C4, 1);
  ctx.fillStyle = rgba('#000000', 0.35); ctx.fillRect(-20, 940, W + 40, 200);
}
function streetLamp(ctx, x, y, s, t, color = C4, a = 1) {
  ctx.save(); ctx.fillStyle = color;
  ctx.fillRect(x - 5 * s, y - 300 * s, 10 * s, 300 * s); ctx.fillRect(x - 16 * s, y - 20 * s, 32 * s, 20 * s);
  ctx.beginPath(); ctx.moveTo(x - 22 * s, y - 300 * s); ctx.lineTo(x + 22 * s, y - 300 * s); ctx.lineTo(x + 14 * s, y - 350 * s); ctx.lineTo(x - 14 * s, y - 350 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba('#ffe2a0', 0.9 * a); ctx.fillRect(x - 12 * s, y - 344 * s, 24 * s, 38 * s);
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x - 26 * s, y - 350 * s); ctx.lineTo(x, y - 372 * s); ctx.lineTo(x + 26 * s, y - 350 * s); ctx.fill();
  ctx.restore();
  glow(ctx, x, y - 326 * s, 240 * s, '#ffcf80', 0.35 * a);
}
function roofline(ctx, seed, base, hmin, hmax, color, x0 = -40, x1 = W + 40, lights = false) {
  // Paris houses: mansard roofs, chimney pots, and lit windows if asked
  const r = mulberry32(seed); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x0, H + 20);
  let x = x0; const spans = [];
  while (x < x1) {
    const w = 110 + r() * 150, h = hmin + r() * (hmax - hmin), m = 18 + r() * 16, rh = 36 + r() * 24;
    ctx.lineTo(x, base - h); ctx.lineTo(x + m, base - h - rh); ctx.lineTo(x + w - m, base - h - rh); ctx.lineTo(x + w, base - h);
    spans.push([x, w, h, rh]); x += w;
  }
  ctx.lineTo(x, H + 20); ctx.closePath(); ctx.fill();
  for (const [sx, w, h, rh] of spans) {
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) { const cx = sx + 30 + r() * (w - 60); ctx.fillRect(cx, base - h - rh - 26, 14, 28); ctx.fillRect(cx - 3, base - h - rh - 28, 20, 5); }
    if (lights) {
      for (let row = 0; row < 3; row++) for (let col = 0; col < Math.floor(w / 46); col++) {
        if (r() < 0.55) continue;
        const wx2 = sx + 18 + col * 46, wy = base - h + 22 + row * 52;
        if (wy > base - 20) continue;
        ctx.save(); ctx.fillStyle = rgba('#ffcf7a', 0.55 + 0.35 * r()); ctx.fillRect(wx2, wy, 16, 26); ctx.restore();
      }
    }
  }
}
function notreDame(ctx, x, base, s, color) {
  ctx.save(); ctx.fillStyle = color;
  ctx.fillRect(x + 150 * s, base - 210 * s, 360 * s, 210 * s);
  ctx.beginPath(); ctx.moveTo(x + 150 * s, base - 210 * s); ctx.lineTo(x + 330 * s, base - 270 * s); ctx.lineTo(x + 510 * s, base - 210 * s); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 318 * s, base - 260 * s); ctx.lineTo(x + 330 * s, base - 470 * s); ctx.lineTo(x + 342 * s, base - 260 * s); ctx.fill();
  ctx.fillRect(x - 150 * s, base - 300 * s, 120 * s, 300 * s); ctx.fillRect(x + 30 * s, base - 300 * s, 120 * s, 300 * s);
  ctx.fillRect(x - 150 * s, base - 210 * s, 300 * s, 210 * s);
  ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 0.25;
  ctx.beginPath(); ctx.arc(x, base - 160 * s, 34 * s, 0, TAU); ctx.fill();
  for (const tx of [-90, 90]) { ctx.fillRect(x + tx * s - 14 * s, base - 280 * s, 10 * s, 60 * s); ctx.fillRect(x + tx * s + 4 * s, base - 280 * s, 10 * s, 60 * s); }
  ctx.restore();
}
function domeSil(ctx, x, base, s, color) {
  // drum, dome and lantern (the Invalides, the Pantheon, St Peter's)
  ctx.save(); ctx.fillStyle = color;
  ctx.fillRect(x - 130 * s, base - 120 * s, 260 * s, 120 * s);
  ctx.fillRect(x - 100 * s, base - 200 * s, 200 * s, 80 * s);
  ctx.beginPath(); ctx.ellipse(x, base - 200 * s, 100 * s, 120 * s, 0, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 14 * s, base - 360 * s, 28 * s, 50 * s);
  ctx.beginPath(); ctx.moveTo(x - 5 * s, base - 360 * s); ctx.lineTo(x, base - 400 * s); ctx.lineTo(x + 5 * s, base - 360 * s); ctx.fill();
  ctx.restore();
}
function parisSkyline(ctx, t, base, color, o = {}) {
  if (o.dome !== false) domeSil(ctx, o.domeX ?? 1450, base - 60, 0.9, rgba(mixc(color, '#ffffff', 0.12)));
  if (o.notreDame !== false) notreDame(ctx, o.ndX ?? 380, base - 40, 0.75, rgba(mixc(color, '#ffffff', 0.08)));
  roofline(ctx, o.seed || 21, base, 60, 170, color, -40, W + 40, o.lights);
}
function romeSkyline(ctx, t, base, color) {
  ctx.save(); ctx.fillStyle = color;
  domeSil(ctx, 1240, base - 30, 1.15, color);
  // the Colosseum: a low oval wall with tiers of arches
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(380, base); ctx.lineTo(390, base - 170); ctx.quadraticCurveTo(560, base - 215, 760, base - 150); ctx.lineTo(770, base); ctx.fill();
  ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 0.45;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { const ax = 405 + i * 40, ay = base - 150 + row * 48 + (i * i) * 0.25; ctx.beginPath(); ctx.moveTo(ax, ay + 30); ctx.lineTo(ax, ay + 10); ctx.arc(ax + 11, ay + 10, 11, Math.PI, 0); ctx.lineTo(ax + 22, ay + 30); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = color;
  ctx.fillRect(900, base - 260, 46, 260); ctx.beginPath(); ctx.moveTo(894, base - 260); ctx.lineTo(923, base - 310); ctx.lineTo(952, base - 260); ctx.fill();
  roofline(ctx, 33, base, 20, 90, color);
  cypress(ctx, 820, base - 40, 170, color); cypress(ctx, 1520, base - 30, 150, color); umbrellaPine(ctx, 1700, base - 40, 190, color, 3);
}
function horse(ctx, x, y, s, t, o = {}) {
  // a horse in profile facing right (o.dir -1 for left), hooves at y; o.trot: strides per second
  const dir = o.dir || 1, color = o.color || C4, ph = (o.phase || 0) + t * (o.trot || 0) * TAU, sw = o.trot ? 0.5 : 0;
  ctx.save(); ctx.translate(x, y - (o.trot ? Math.abs(Math.sin(ph)) * 5 : 0)); ctx.scale(dir * s, s); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round';
  const leg = (hx, a, k) => {
    const kx = hx + Math.sin(a) * 54, ky = -104 + Math.cos(a) * 54, fx = kx + Math.sin(a - k) * 52, fy = ky + Math.cos(a - k) * 52;
    ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(hx, -112); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke(); ctx.fillRect(fx - 7, fy - 6, 15, 8);
  };
  leg(-64, sw * Math.sin(ph + Math.PI), sw ? 0.5 * Math.max(0, Math.sin(ph + Math.PI + 1.2)) : 0);
  leg(52, sw * Math.sin(ph), sw ? -0.6 * Math.max(0, Math.sin(ph + 1.2)) : 0);
  ctx.beginPath(); ctx.ellipse(-6, -142, 100, 42, 0, 0, TAU); ctx.fill();
  const nod = o.trot ? Math.sin(ph * 2) * 0.04 : Math.sin(t * 0.8) * 0.03;
  ctx.save(); ctx.translate(70, -160); ctx.rotate(nod);
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.quadraticCurveTo(10, -70, 40, -96); ctx.lineTo(82, -76); ctx.quadraticCurveTo(92, -64, 82, -54); ctx.lineTo(54, -50); ctx.quadraticCurveTo(36, -20, 30, 30); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(36, -94); ctx.lineTo(40, -116); ctx.lineTo(48, -92); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-104, -150); ctx.quadraticCurveTo(-128, -110 + (o.trot ? Math.sin(ph) * 8 : 0), -124, -70); ctx.stroke();
  leg(-84, sw * Math.sin(ph), sw ? 0.5 * Math.max(0, Math.sin(ph + 1.2)) : 0);
  leg(70, sw * Math.sin(ph + Math.PI), sw ? -0.6 * Math.max(0, Math.sin(ph + Math.PI + 1.2)) : 0);
  ctx.restore();
}
function carriage(ctx, x, y, s, t, o = {}) {
  // a closed coach pulled by a horse, facing right (o.dir -1 for left); wheels on y; o.speed in px/s turns the wheels
  const dir = o.dir || 1, color = o.color || C4, roll = (o.dist || 0) / 46;
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s);
  if (o.horses !== 0) { horse(ctx, 330, 0, 0.95, t, { trot: o.trot || 0, color }); if (o.horses === 2) horse(ctx, 360, -6, 0.92, t, { trot: o.trot || 0, color: rgba(mixc(color, '#000000', 0.3)), phase: 1.3 }); }
  ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(100, -96); ctx.lineTo(300, -126); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(-160, -92); ctx.lineTo(116, -92); ctx.quadraticCurveTo(140, -160, 112, -242); ctx.lineTo(-150, -242); ctx.quadraticCurveTo(-182, -170, -160, -92); ctx.fill();
  ctx.fillRect(-140, -256, 250, 14); ctx.fillRect(96, -150, 70, 10); ctx.fillRect(150, -190, 12, 50);
  if (o.window) { ctx.fillStyle = o.window; ctx.fillRect(-70, -214, 90, 70); ctx.fillStyle = color; ctx.fillRect(-28, -214, 6, 70); }
  if (o.lamp) { ctx.fillStyle = color; ctx.fillRect(118, -232, 16, 26); }
  const wheel = (wx, wy, r) => {
    ctx.save(); ctx.translate(wx, wy); ctx.strokeStyle = color; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.lineWidth = 3; ctx.rotate(roll * 60 / r); for (let i = 0; i < 8; i++) { ctx.rotate(TAU / 8); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r, 0); ctx.stroke(); }
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); ctx.restore();
  };
  wheel(-100, -50, 50); wheel(72, -42, 42);
  ctx.restore();
  if (o.lamp) glow(ctx, x + dir * 126 * s, y - 220 * s, 120 * s, '#ffd28a', 0.5);
}
function coronet(ctx, x, y, s, a, color = PAL.gold) {
  // a count's coronet: a band with nine pearls on points
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-70, 20); ctx.quadraticCurveTo(0, 34, 70, 20); ctx.lineTo(66, 0); ctx.quadraticCurveTo(0, 12, -66, 0); ctx.closePath(); ctx.stroke();
  for (let i = 0; i < 9; i++) { const px = -64 + i * 16, py = -18 - Math.sin(i / 8 * Math.PI) * 8; ctx.beginPath(); ctx.moveTo(px, 4); ctx.lineTo(px, py + 6); ctx.stroke(); ctx.beginPath(); ctx.arc(px, py, 5, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function confetti(ctx, t, seed, n, a = 1) {
  const r = mulberry32(seed), cols = ['#f2d06b', '#e86a5a', '#7ac0e0', '#f4f0e0', '#b98ad8'];
  ctx.save();
  for (let i = 0; i < n; i++) {
    const x0 = r() * (W + 200) - 100, sp = 60 + r() * 90, ph = r() * 40, y = ((t * sp + ph * 30) % (H + 100)) - 50, x = x0 + Math.sin(t * (1 + r()) + i) * 30;
    ctx.globalAlpha = a * (0.6 + 0.4 * r()); ctx.fillStyle = cols[i % cols.length];
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * (2 + r() * 3) + i); ctx.scale(1, Math.cos(t * 4 + i)); ctx.fillRect(-5, -3, 10, 6); ctx.restore();
  }
  ctx.restore();
}
function lanternString(ctx, t, x0, y0, x1, y1, sag, n, seed = 1) {
  ctx.save(); ctx.strokeStyle = rgba('#120a08', 0.8); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1); ctx.stroke(); ctx.restore();
  const cols = ['#ffb04a', '#ff7a5a', '#ffe08a'];
  for (let i = 1; i < n; i++) {
    const k = i / n, x = (1 - k) * (1 - k) * x0 + 2 * k * (1 - k) * (x0 + x1) / 2 + k * k * x1, y = (1 - k) * (1 - k) * y0 + 2 * k * (1 - k) * (Math.max(y0, y1) + sag) + k * k * y1;
    const sw = Math.sin(t * 1.4 + i + seed) * 2;
    ctx.fillStyle = cols[(i + seed) % 3]; ctx.beginPath(); ctx.ellipse(x + sw, y + 14, 9, 13, 0, 0, TAU); ctx.fill();
    glow(ctx, x + sw, y + 14, 50, cols[(i + seed) % 3], 0.35);
  }
}
function floatWord(ctx, s, x, y, t0, t, o = {}) {
  // an italic word that rises and fades: gossip in the air
  const k = (t - t0) / (o.dur || 3.2); if (k < 0 || k > 1) return;
  const a = Math.min(1, k * 5) * (1 - smooth(clamp((k - 0.6) / 0.4)));
  text(ctx, s, x, y - k * 70, { size: o.size || 40, style: 'italic', color: o.color || '#f6e6c0', alpha: a, shadow: 'rgba(0,0,0,0.8)', blur: 10 });
}

function coinStack(ctx, x, y, n, r = 22, a = 1) {
  // gold coins piled flat, seen a little from above
  ctx.save(); ctx.globalAlpha *= a;
  for (let i = 0; i < n; i++) {
    const yy = y - i * 6;
    ctx.fillStyle = '#7a5a1c'; ctx.beginPath(); ctx.ellipse(x, yy + 2.5, r, r * 0.34, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = i === n - 1 ? '#f2d06b' : '#d0a848'; ctx.beginPath(); ctx.ellipse(x, yy, r, r * 0.34, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function fireplace(ctx, x, y, w, h, t, color = C4) {
  // x is the centre, y the floor; the mantel shelf is at y - h - 22
  ctx.save(); ctx.fillStyle = color;
  ctx.fillRect(x - w / 2 - 22, y - h - 22, w + 44, 22); ctx.fillRect(x - w / 2, y - h, w, h);
  const ow = w * 0.56, oh = h * 0.62;
  ctx.fillStyle = '#1c0d06'; ctx.beginPath(); ctx.moveTo(x - ow / 2, y); ctx.lineTo(x - ow / 2, y - oh + ow * 0.25); ctx.quadraticCurveTo(x, y - oh - ow * 0.08, x + ow / 2, y - oh + ow * 0.25); ctx.lineTo(x + ow / 2, y); ctx.fill();
  ctx.restore();
  bigFire(ctx, x, y - 8, ow * 0.62, oh * 0.5, t, 7, 0.85);
  glow(ctx, x, y - oh * 0.3, ow * 1.5, '#ff9a40', 0.3);
}
function topHat(ctx, x, y, s, ang, color = C4) {
  // a hat held by the brim: (x, y) is the hand
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s); ctx.fillStyle = color;
  ctx.fillRect(-16, -4, 32, 6); ctx.fillRect(-11, -30, 22, 27); ctx.restore();
}

// ------------------------------------------------------------ nine years later: the Count of Monte Cristo
SCENES.study = (ctx, S) => {
  const t = S.t, found = S.at('found') ?? 13.1;
  const vanish = wordAt(S, '0', 'vanishes,'), cnt = wordAt(S, '0', 'Count'), title = wordAt(S, '0', 'title,'), isl = wordAt(S, '0', 'island,'), money = wordAt(S, '0', 'money');
  const en = wordAt(S, 'found', 'enemies.'), paris = wordAt(S, 'found', 'Paris,'), well = wordAt(S, 'found', 'well.');
  beats(ctx, S, [
    [0, (g) => {
      g.save(); camKeys(g, t, [[0, 1.0, 960, 560], [found, 1.1, 960, 520]], true);
      radial(g, 960, 520, 1300, [[0, '#3a2c22'], [0.6, '#16100c'], [1, '#040303']]);
      lightShaft(g, 900, -20, 160, 960, 960, 460, '#ffe2b0', 0.32, t);
      dust(g, t, 3, 50, [620, 80, 680, 880], '#ffd9a0', 0.35, 1.6);
      // the young sailor fades away; the Count stands where he stood
      const k = smooth(clamp((t - vanish) / 1.4)), c = smooth(clamp((t - cnt + 0.8) / 1.6));
      ghost(g, 1 - k, (h) => figure(h, 960, 950, 500, { who: 'edmond', outfit: 'sailor', color: C4, dir: 1, pose: pose({ head: 0.05, nua: 0.05, fua: 0.05 }), rim: { dx: 3, dy: -2, color: '#ffd9a0', a: 0.7 }, t }));
      ghost(g, c, (h) => figure(h, 960, 950, 530, { who: 'count', outfit: 'coat', color: C4, dir: 1, pose: pose({ head: -0.08, nua: 0.1, nfa: 0.2, fua: 0.05 }), rim: { dx: 3, dy: -2, color: '#ffd9a0', a: 0.8 }, t }));
      // what he has now: a title, an island, a fortune
      const ap = (w0) => smooth(clamp((t - w0 + 0.15) / 0.6));
      coronet(g, 560, 360 - 16 * ap(title), 1.4, ap(title));
      if (ap(isl) > 0) { g.save(); g.globalAlpha = ap(isl); islandShape(g, 1370, 420 - 16 * ap(isl), 0.42, PAL.gold); g.restore(); text(g, 'Monte Cristo', 1370, 470 - 16 * ap(isl), { size: 30, style: 'italic', color: PAL.gold2, alpha: ap(isl) }); }
      const am = ap(money);
      if (am > 0) { const y0 = 290 - 16 * am; coinStack(g, 900, y0, 9, 30, am); coinStack(g, 980, y0 + 14, 6, 30, am); coinStack(g, 1050, y0 - 4, 11, 30, am); sparkles(g, t, 9, 4, [860, y0 - 90, 230, 110], am, '#fff3c0', 14); }
      g.restore();
    }],
    [found - 0.6, (g) => {
      // his study at night: three faces pinned to the wall in front of him
      g.save(); camKeys(g, t, [[found - 0.6, 1.0, 960, 560], [S.dur, 1.08, 860, 540]], true);
      radial(g, 700, 460, 1400, [[0, '#5a4430'], [0.55, '#21170f'], [1, '#050403']]);
      paperTex(g, 0.06);
      g.fillStyle = rgba('#000000', 0.25); g.fillRect(-20, 820, W + 40, 300);
      const who = [['fernand_old', 'Fernand', 420], ['danglars_old', 'Danglars', 780], ['villefort_old', 'Villefort', 1140]];
      who.forEach(([k, name, x], i) => {
        const a = E.out(clamp((t - en - i * 0.5) / 0.8)); if (a <= 0) return;
        g.save(); g.globalAlpha = a; cameo(g, x, 380 + (1 - a) * 20, 220, 280, k, { bg: 'dark' }); g.restore();
        text(g, name, x, 570, { fam: 'Cinzel', size: 32, color: '#f0dcb0', alpha: a });
        const sh = win(t, well + i * 0.25, well + i * 0.25 + 0.9, 0.3, 0.5); if (sh > 0) sparkles(g, t, 40 + i, 4, [x - 110, 240, 220, 280], sh, '#ffe8b0', 16);
      });
      // a red thread joins them, and they are all in Paris
      const th = smooth(clamp((t - paris + 0.2) / 1.0));
      if (th > 0) { g.save(); g.strokeStyle = rgba('#b3262a', 0.8 * th); g.lineWidth = 3; g.beginPath(); g.moveTo(420, 240); g.quadraticCurveTo(600, 280, 780, 240); g.quadraticCurveTo(960, 280, 1140, 240); g.stroke(); g.restore(); text(g, 'Paris', 780, 190, { fam: 'Cinzel', size: 34, ls: 8, color: '#d8b25a', alpha: th }); }
      // the Count in his chair by the fire, chin on his hand, facing the wall
      glow(g, 1700, 900, 500, '#ff9a3a', 0.25 + 0.05 * noise1(t * 3));
      chairSide(g, 1560, 1010, 1.15, C4, -1);
      const P = pose({ sit: 1, lean: 0.14, head: -0.06, fua: 0.45, ffa: 1.25 });
      armsTo(1540, 1010, 470, P, -1, headAt(1540, 1010, 470, P, -1, 0, 3.2, 6.0), null);
      figure(g, 1540, 1010, 470, { who: 'count', outfit: 'coat', color: C4, dir: -1, pose: P, rim: { dx: 3, dy: -1, color: '#ffb060', a: 0.7 }, t });
      candle(g, 1300, 860, 1.2, t, 1, 2); g.fillStyle = C4; g.fillRect(1250, 860, 100, 12); g.fillRect(1292, 860, 16, 150);
      g.restore();
    }],
  ], 0.8);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ Rome at carnival
SCENES.rome = (ctx, S) => {
  const t = S.t, alb = wordAt(S, '0', 'Albert'), meet = wordAt(S, '0', 'meet.');
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 540], [S.dur, 1.08, 1000, 560]], true);
  vgrad(ctx, [[0, '#26264e'], [0.5, '#8a5068'], [1, '#f0a060']], 0, 640);
  stars(ctx, 4, 40, t, 260, 0.4);
  romeSkyline(ctx, t, 640, '#2a1c2a');
  // the Corso: two palazzi with balconies, lanterns strung between them
  const pal = (x0, x1, seed) => {
    ctx.fillStyle = '#1a1018'; ctx.fillRect(x0, 300, x1 - x0, 800);
    const r = mulberry32(seed);
    for (let row = 0; row < 3; row++) for (let c = 0; c < Math.floor((x1 - x0) / 120); c++) { const wx = x0 + 40 + c * 120, wy = 360 + row * 170; ctx.fillStyle = rgba('#ffc070', 0.35 + 0.4 * r()); ctx.fillRect(wx, wy, 44, 80); }
  };
  pal(-40, 520, 3); pal(1400, W + 40, 4);
  lanternString(ctx, t, 520, 330, 1400, 360, 120, 12, 1); lanternString(ctx, t, 520, 520, 1400, 500, 90, 10, 2);
  const balcony = (x0) => { ctx.fillStyle = '#0e080c'; ctx.fillRect(x0, 640, 240, 14); for (let i = 0; i < 9; i++) ctx.fillRect(x0 + 6 + i * 28, 654, 6, 70); ctx.fillRect(x0, 720, 240, 12); };
  // Albert waves from his balcony; across the street the Count raises his hat
  const hi = smooth(clamp((t - meet + 0.4) / 0.6)), wave = win(t, alb - 0.3, meet - 0.5, 0.3, 0.3);
  figure(ctx, 430, 700, 230, { who: 'albert', outfit: 'coat', hat: 'top', color: '#0e080c', dir: 1, pose: pose({ nua: Math.max(2.4 * wave * (0.85 + 0.15 * Math.sin(t * 6)), 1.2 * hi), nfa: 0.3, head: -0.1 }), rim: { dx: 2, dy: -1, color: '#ffb070', a: 0.6 }, t });
  const ch = figure(ctx, 1500, 700, 240, { who: 'count_hat', outfit: 'cloak', hat: hi > 0.5 ? 'none' : 'top', color: '#0e080c', dir: -1, pose: pose({ nua: 2.3 * hi, nfa: 0.7 * hi, head: 0.05 }), rim: { dx: -2, dy: -1, color: '#ffb070', a: 0.6 }, t });
  if (hi > 0.5) topHat(ctx, ch.nearHand[0], ch.nearHand[1] - 2, 2.4 * 240 / 400 * 1.2, -0.3, '#0e080c');
  balcony(300); balcony(1380);
  // the crowd below, dancing
  const r = mulberry32(8);
  for (let i = 0; i < 16; i++) {
    const x = 60 + i * 118 + r() * 40, h = 230 + r() * 60, ph = r() * TAU, dance = Math.sin(t * 5 + ph);
    figure(ctx, x, 1090 + r() * 20, h, { color: '#08050a', dir: r() < 0.5 ? 1 : -1, outfit: i % 3 === 1 ? 'dress' : 'coat', hair: i % 3 === 1 ? 'woman' : 'short', hat: ['bicorne', 'none', 'top', 'cap'][i % 4], pose: pose({ nua: 2.4 + 0.4 * dance, nfa: 0.3, fua: i % 2 ? 2.2 - 0.4 * dance : 0.2, lean: 0.05 * dance }), bob: -Math.abs(dance) * 8 });
  }
  confetti(ctx, t, 5, 170, 0.9);
  ctx.restore();
  vignette(ctx, 0.45);
};

// ------------------------------------------------------------ the catacombs
function catacombHall(ctx, t, o = {}) {
  radial(ctx, o.lx ?? 900, o.ly ?? 560, 1300, [[0, '#6a5038'], [0.5, '#2a1e14'], [1, '#050302']]);
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(stoneTexture('catacomb', 960, 540, [230, 215, 195], 61, true), -20, -20, W + 40, H + 40); ctx.restore();
  // rows of niches with skulls
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
    const x = 80 + i * 220 + (row % 2) * 60, y = 210 + row * 190;
    ctx.fillStyle = rgba('#070403', 0.85); ctx.beginPath(); ctx.moveTo(x - 70, y + 60); ctx.lineTo(x - 70, y - 10); ctx.arc(x, y - 10, 70, Math.PI, 0); ctx.lineTo(x + 70, y + 60); ctx.fill();
    for (let k = -1; k <= 1; k++) { const sx = x + k * 40, sy = y + 30; ctx.fillStyle = rgba('#c8b494', 0.45); ctx.beginPath(); ctx.ellipse(sx, sy, 16, 18, 0, 0, TAU); ctx.fill(); ctx.fillRect(sx - 9, sy + 10, 18, 12); ctx.fillStyle = rgba('#070403', 0.9); ctx.beginPath(); ctx.arc(sx - 6, sy, 4.5, 0, TAU); ctx.arc(sx + 6, sy, 4.5, 0, TAU); ctx.fill(); }
  }
  // the vault above and the floor
  ctx.fillStyle = '#050302'; ctx.beginPath(); ctx.moveTo(-20, -20); ctx.lineTo(-20, 120); ctx.quadraticCurveTo(W / 2, -40, W + 20, 120); ctx.lineTo(W + 20, -20); ctx.fill();
  ctx.fillStyle = '#0a0705'; ctx.fillRect(-20, 860, W + 40, 300);
}
SCENES.catacombs = (ctx, S) => {
  const t = S.t, inv = S.at('invite') ?? 14.7, date = S.at('date') ?? 23.9;
  const walksIn = wordAt(S, '0', 'walks'), alone = wordAt(S, '0', 'alone,'), out = wordAt(S, '0', 'out with');
  const invites = wordAt(S, 'invite', 'invites'), wanted = wordAt(S, 'invite', 'exactly'), may = wordAt(S, 'date', 'twenty-first'), half = wordAt(S, 'date', 'half');
  beats(ctx, S, [
    [0, (g) => {
      g.save(); camKeys(g, t, [[0, 1.05, 900, 560], [walksIn + 2, 1.0, 960, 540], [inv, 1.04, 900, 560]], true);
      catacombHall(g, t);
      torch(g, 300, 700, 1.0, t, 1); torch(g, 1650, 690, 1.0, t, 1);
      bigFire(g, 1180, 890, 120, 110, t, 4, 0.9); glow(g, 1180, 850, 520, '#ff8a3a', 0.3);
      const rim = (d) => ({ dx: 2 * d, dy: -1, color: '#ffa050', a: 0.55 });
      // bandits on blocks of stone round the fire; they get up when the Count comes in
      const stand = smooth(clamp((t - walksIn - 1.0) / 0.6));
      g.fillStyle = C4; g.fillRect(990, 812, 110, 90); g.fillRect(1260, 812, 110, 90); g.fillRect(780, 812, 120, 90); g.fillRect(1490, 822, 230, 80);
      figure(g, 1040, 900, 330, { who: 'bandit', outfit: 'sailor', hat: 'cap', color: C4, dir: 1, pose: pose({ sit: 1 - stand, lean: 0.2 * (1 - stand), nua: 0.6, nfa: 0.8, head: 0.1 }), rim: rim(1), t });
      figure(g, 1320, 900, 330, { who: 'bandit', outfit: 'sailor', hat: 'bicorne', color: C4, dir: -1, pose: pose({ sit: 1 - stand, lean: 0.25 * (1 - stand), nua: 0.5, nfa: 1.0, head: 0.1 }), rim: rim(-1), t });
      // Luigi Vampa reads by the fire, then stands and bows low to the Count
      const vs = smooth(clamp((t - walksIn - 0.6) / 0.7)), bow = win(t, alone - 0.2, S.dur, 0.6, 0.5);
      figure(g, 840, 900, 360, { who: 'vampa', outfit: 'cloak', hat: 'bicorne', color: C4, dir: -1, pose: mixPose(pose({ sit: 1, lean: 0.25, head: 0.35, nua: 1.1, nfa: 1.5, fua: 1.0, ffa: 1.5 }), pose({ lean: 0.5 * bow, head: 0.3 * bow, nua: 0.3 + 0.8 * bow, nfa: 1.2 * bow }), vs), prop: vs < 0.5 ? 'book' : null, propColor: '#d8ccb0', rim: rim(-1), t });
      // Albert, asleep on a stone bench, wakes and goes with the Count
      const up = smooth(clamp((t - out) / 0.8)), go = clamp((t - out - 1.0) / 6.0);
      const xa = lerp(1580, -140, E.inOut(go));
      figure(g, xa, 905, 330, { who: 'albert', outfit: 'coat', color: C4, dir: -1, pose: go > 0 ? walkPose(t * 5.2 + 1, 0.75) : mixPose(pose({ sit: 1, lean: 0.3, head: 0.55, nua: 0.9, nfa: 1.9, fua: 0.9, ffa: 1.9 }), pose({ head: 0, nua: 0.1 }), up), rim: rim(-1), t });
      // the Count walks in alone, waits, then leaves the way he came
      const inK = clamp((t - walksIn + 1.0) / 3.0), x = go > 0 ? lerp(640, -300, E.in(clamp(go * 1.15))) : lerp(-120, 640, E.out(inK));
      const moving = (go <= 0 && inK > 0 && inK < 1) || go > 0;
      figure(g, x, 910, 370, { who: 'count_hat', outfit: 'cloak', hat: 'top', color: C4, dir: go > 0 ? -1 : 1, pose: moving ? walkPose(t * 5.0, 0.6) : pose({ head: 0.0, nua: 0.12 }), rim: rim(go > 0 ? -1 : 1), t });
      g.restore();
    }],
    [inv - 0.6, (g) => {
      // a terrace over Rome by day: Albert thanks him and asks him to Paris
      g.save(); camKeys(g, t, [[inv - 0.6, 1.0, 960, 540], [wanted - 0.4, 1.04, 960, 540], [date - 0.6, 1.3, 1180, 520]], true);
      vgrad(g, [[0, '#7aa6cc'], [1, '#f0dcb8']], 0, 640);
      sun(g, 1600, 160, 50, '#fff4d6', 0.7);
      romeSkyline(g, t, 640, '#9a8a8a');
      g.fillStyle = '#3a2a22'; g.fillRect(-20, 700, W + 40, 400);
      for (let i = 0; i < 26; i++) { g.fillStyle = '#2a1c16'; g.beginPath(); g.ellipse(20 + i * 76, 760, 14, 40, 0, 0, TAU); g.fill(); }
      g.fillRect(-20, 700, W + 40, 18); g.fillRect(-20, 796, W + 40, 16);
      const shake = win(t, inv + 0.2, invites - 0.35, 0.35, 0.35), card = win(t, invites + 0.1, wanted - 0.3, 0.4, 0.4);
      const M = [960, 640 + Math.sin(t * 9) * 4 * shake];
      const PA = pose({ lean: 0.08 * shake, head: 0.05 });
      if (shake > 0.05) armsTo(820, 1000, 440, PA, 1, [lerp(880, M[0] - 6, shake), lerp(760, M[1], shake)], null); else Object.assign(PA, { nua: 0.15 + 0.9 * card, nfa: 0.2 + 0.4 * card });
      figure(g, 820, 1000, 440, { who: 'albert', outfit: 'coat', color: '#1a120e', dir: 1, pose: PA, prop: card > 0.5 ? 'letter' : null, rim: { dx: 2, dy: -2, color: '#fff0c8', a: 0.5 }, t });
      const PC = pose({ head: 0.02 });
      if (shake > 0.05) armsTo(1110, 1000, 470, PC, -1, [lerp(1050, M[0] + 6, shake), lerp(770, M[1], shake)], null); else Object.assign(PC, { nua: 0.1, nfa: 0.25 });
      figure(g, 1110, 1000, 470, { who: 'count', outfit: 'coat', color: '#1a120e', dir: -1, pose: PC, rim: { dx: -2, dy: -2, color: '#fff0c8', a: 0.5 + 0.4 * smooth(clamp((t - wanted) / 1.0)) }, t });
      g.restore();
    }],
    [date - 0.5, (g) => {
      // the appointment, fixed months ahead
      radial(g, 960, 540, 1200, [[0, '#4a3826'], [0.6, '#1c140c'], [1, '#050302']]);
      paperTex(g, 0.07);
      g.save(); g.globalAlpha = smooth(clamp((t - date + 0.5) / 0.8)); profile(g, 520, 360, 250, 'count', '#0a0705'); g.restore();
      const ca = smooth(clamp((t - may + 0.3) / 0.7));
      if (ca > 0) { g.save(); g.globalAlpha = ca; g.translate(1180, 420); g.rotate(-0.04); g.fillStyle = '#efe4cc'; g.fillRect(-150, -180, 300, 360); g.fillStyle = '#8a1c1c'; g.fillRect(-150, -180, 300, 70); text(g, 'MAY 1838', 0, -132, { fam: 'Cinzel', size: 34, color: '#f6ead6', alpha: ca }); text(g, '21', 0, 80, { fam: 'IM Fell English', size: 170, color: '#2a1a10', alpha: ca }); g.restore(); }
      const ka = smooth(clamp((t - half + 0.3) / 0.6));
      if (ka > 0) { g.save(); g.globalAlpha = ka; clockFace(g, 1500, 720, 120, 10, lerp(0, 30, smooth(clamp((t - half) / 1.2))), {}); g.restore(); }
    }],
  ], 0.7);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ Paris: the Count arrives
SCENES.paris = (ctx, S) => {
  const t = S.t, door0 = S.at('door') ?? 0.8, chime = door0 + 3.2, talk = S.at('talk') ?? 8.5;
  const w = (s) => wordAt(S, 'talk', s);
  beats(ctx, S, [
    [0, (g) => {
      g.save(); camKeys(g, t, [[0, 1.12, 900, 560], [chime - 0.3, 1.04, 960, 540], [talk, 1.0, 960, 540]], true);
      salon(g, t, { windows: [380], warm: 1, lx: 1100 });
      // the mantel clock over the fire
      fireplace(g, 920, 940, 300, 280, t);
      const min = t < chime ? lerp(28.5, 29.9, clamp(t / chime)) : 30;
      g.fillStyle = C4; g.fillRect(866, 616, 108, 22);
      clockFace(g, 920, 552, 62, 10, min, {});
      if (t > chime && t < chime + 1.6) glow(g, 920, 552, 200, '#ffe8b0', 0.5 * (1 - (t - chime) / 1.6));
      // Albert and two friends, waiting; one looks at his watch
      const turn = smooth(clamp((t - chime - 0.6) / 0.6)), rim = { dx: 2, dy: -1, color: '#ffcf8a', a: 0.4 };
      const gw = figure(g, 560, 1000, 430, { who: 'gent', outfit: 'coat', color: C4, dir: 1, pose: pose({ nua: 0.75 * (1 - turn), nfa: 1.75 * (1 - turn) + 0.2, head: 0.4 * (1 - turn) }), t, rim });
      if (turn < 0.5) { g.fillStyle = '#d8b25a'; g.beginPath(); g.arc(gw.nearHand[0] + 4, gw.nearHand[1] - 4, 7, 0, TAU); g.fill(); }
      figure(g, 1200, 1000, 440, { who: 'albert', outfit: 'coat', color: C4, dir: turn > 0.5 ? 1 : -1, pose: pose({ nua: 0.2 + 0.5 * turn, nfa: 0.6, head: -0.05 }), t, rim });
      figure(g, 1350, 1000, 420, { who: 'gent', outfit: 'coat', color: C4, dir: turn > 0.5 ? 1 : -1, pose: pose({ nua: 0.1, head: 0.0 }), t, rim });
      // the door opens on the stroke, and he is there
      const op = smooth(clamp((t - chime - 0.2) / 0.5));
      door(g, 1560, 300, 250, 640, op, '#fff2d6', {});
      if (op > 0) { const ent = clamp((t - chime - 0.4) / 1.6); figure(g, lerp(1690, 1610, E.out(ent)), 940, 470, { who: 'count', outfit: 'coat', color: C4, dir: -1, pose: ent < 1 ? walkPose(t * 5, 0.5) : pose({ nua: 0.15, head: 0.05 }), t }); }
      g.restore();
    }],
    [talk - 0.6, (g) => {
      // the boulevards at dusk: his carriage goes by, and everyone talks
      g.save(); camKeys(g, t, [[talk - 0.6, 1.0, 960, 540], [S.dur, 1.06, 980, 560]], true);
      vgrad(g, [[0, '#2a3456'], [0.55, '#9a6a7a'], [1, '#f0b880']], 0, 700);
      parisSkyline(g, t, 700, '#2a2434', { lights: true });
      g.fillStyle = '#16121a'; g.fillRect(-20, 700, W + 40, 400);
      for (const x of [240, 960, 1680]) streetLamp(g, x, 960, 1.05, t, C4, 1);
      const cx = lerp(-500, W + 500, clamp((t - talk + 0.6) / 7.5));
      carriage(g, cx, 900, 1.0, t, { dir: 1, trot: 1.6, horses: 2, dist: cx, window: rgba('#ffcf80', 0.6), lamp: true });
      // gossip on the pavement
      const pairs = [[260, 'pale', w('pale,')], [760, 'polite', w('polite,')], [1240, 'very rich', w('rich,')], [1660, 'very strange', w('strange.')]];
      pairs.forEach(([x, word, w0]) => {
        const lean = win(t, w0 - 0.4, w0 + 2.4, 0.4, 0.5);
        figure(g, x - 60, 1080, 330, { who: 'lady', outfit: 'dress', color: '#07060a', dir: 1, pose: pose({ lean: 0.12 * lean, head: 0.1 * lean, nua: 0.9 * lean, nfa: 1.9 }), t });
        figure(g, x + 60, 1080, 360, { who: 'gent', outfit: 'coat', hat: 'top', color: '#07060a', dir: -1, pose: pose({ lean: 0.1 * lean, head: 0.12 * lean, nua: 0.2, nfa: 0.4 }), t });
        floatWord(g, word, x, 640, w0 - 0.1, t);
      });
      const most = w('talked-about');
      for (let i = 0; i < 7; i++) floatWord(g, 'Monte Cristo', 200 + i * 260, 520 + (i % 2) * 70, most - 0.4 + i * 0.25, t, { size: 34, color: '#ffe0a8', dur: 3.0 });
      g.restore();
    }],
  ], 0.7);
  vignette(ctx, 0.45);
};

// ------------------------------------------------------------ Mercédès sees him
SCENES.recognition = (ctx, S) => {
  const t = S.t, knows = S.at('knows') ?? 7.8, look = wordAt(S, '0', 'Mercédès');
  beats(ctx, S, [
    [0, (g) => {
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [look, 1.1, 940, 560]], true);
      salon(g, t, { windows: [300, 1620], warm: 0.8, lx: 900 });
      g.fillStyle = C4; g.fillRect(340, 700, 170, 14); g.fillRect(410, 714, 30, 220);
      candelabra(g, 425, 700, 0.9, t, C4, 1);
      const rim = (d) => ({ dx: 2 * d, dy: -1, color: '#ffd8a0', a: 0.45 });
      figure(g, 650, 930, 410, { who: 'fernand_old', outfit: 'soldier', color: C4, dir: 1, pose: pose({ nua: 0.1, nfa: 0.3, head: 0.0 }), t, rim: rim(1) });
      figure(g, 790, 930, 380, { who: 'mercedes_old', outfit: 'dress', color: C4, dir: 1, pose: pose({ nua: 0.22, nfa: 1.15, fua: 0.18, ffa: 1.25, head: -0.05 }), t, rim: rim(1) });
      const intro = win(t, 0.6, look + 0.5, 0.4, 0.4);
      figure(g, 1110, 930, 410, { who: 'albert', outfit: 'coat', color: C4, dir: -1, pose: pose({ nua: 0.15 + 0.45 * intro, nfa: 0.2, head: 0.05 }), t, rim: rim(-1) });
      const bow = win(t, 2.2, 4.0, 0.4, 0.5);
      figure(g, 1340, 930, 440, { who: 'count', outfit: 'coat', color: C4, dir: -1, pose: pose({ lean: 0.22 * bow, head: 0.15 * bow, nua: 0.15, fua: 0.1 }), t, rim: rim(-1) });
      g.restore();
    }],
    [look + 0.4, (g) => {
      // two profiles; for a moment she sees the young man he was
      g.save(); camKeys(g, t, [[look + 0.4, 1.0, 960, 540], [S.dur, 1.1, 960, 540]], true);
      radial(g, 960, 520, 1100, [[0, '#6a4a30'], [0.6, '#22160c'], [1, '#050302']]);
      paperTex(g, 0.06);
      profile(g, 600, 420, 260, 'mercedes_old', '#0a0705');
      const mem = win(t, knows - 0.9, knows + 1.7, 0.7, 0.8);
      if (mem > 0) glow(g, 1320, 430, 380, '#ffe2b0', 0.4 * mem);
      g.save(); g.translate(1320, 420); g.scale(-1, 1);
      g.globalAlpha = 1 - mem; profile(g, 0, 0, 260, 'count', '#0a0705');
      if (mem > 0) { g.globalAlpha = mem; profile(g, 0, 0, 260, 'edmond', '#0a0705'); }
      g.restore();
      const hb = t > knows - 1.2 ? Math.max(0, Math.sin((t - knows + 1.2) * 7.5)) ** 8 : 0;
      vignette(g, 0.35 + 0.2 * hb, '#200606');
      g.restore();
    }],
  ], 0.8);
  vignette(ctx, 0.5);
};

// ------------------------------------------------------------ the telegraph
function semaphoreTower(ctx, x, base, s, a1, a2, beam, color) {
  // a Chappe telegraph: a small tower, a mast, a beam and two indicator arms
  ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color;
  ctx.fillRect(x - 40 * s, base - 110 * s, 80 * s, 110 * s);
  ctx.beginPath(); ctx.moveTo(x - 50 * s, base - 110 * s); ctx.lineTo(x, base - 150 * s); ctx.lineTo(x + 50 * s, base - 110 * s); ctx.fill();
  ctx.fillRect(x - 5 * s, base - 300 * s, 10 * s, 160 * s);
  ctx.translate(x, base - 290 * s); ctx.rotate(beam);
  ctx.fillRect(-90 * s, -7 * s, 180 * s, 14 * s);
  for (const [ex, ang] of [[-90, a1], [90, a2]]) { ctx.save(); ctx.translate(ex * s, 0); ctx.rotate(ang); ctx.fillRect(-4 * s, -4 * s, 8 * s, 60 * s); ctx.restore(); }
  ctx.restore();
}
function bankOffice(g, t, mood) {
  radial(g, 760, 520, 1300, [[0, mixc('#7a6040', '#4a4a50', mood)], [0.6, '#22180e'], [1, '#050403']]);
  paperTex(g, 0.06);
  // the strongbox
  g.fillStyle = '#16120e'; g.fillRect(1600, 640, 240, 300); g.strokeStyle = '#3a3a40'; g.lineWidth = 6; g.strokeRect(1610, 650, 220, 280); g.beginPath(); g.arc(1720, 790, 26, 0, TAU); g.stroke();
}
function bankDesk(g, t) {
  desk(g, 300, 1260, 760);
  oilLamp(g, 400, 760, t, 0.8);
}
SCENES.telegraph = (ctx, S) => {
  const t = S.t, sema = S.at('sema') ?? 6.5, loss = S.at('loss') ?? 19.7;
  const towers = wordAt(S, 'sema', 'towers'), bribe = wordAt(S, 'sema', 'bribes'), sells = wordAt(S, 'loss', 'sells'), denied = wordAt(S, 'loss', 'denied.');
  const stackX = [560, 650, 740, 830, 920, 1010, 1100];
  beats(ctx, S, [
    [0, (g) => {
      // Danglars at the end of his desk, holding a coin up to the lamp
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [sema, 1.12, 1060, 560]], true);
      bankOffice(g, t, 0); bankDesk(g, t);
      stackX.forEach((x, i) => coinStack(g, x, 752, 6 + (i * 5) % 7, 24, 1));
      const lift = win(t, 1.6, sema, 0.6, 0.5);
      chairSide(g, 1385, 1010, 1, C4, -1);
      const P = pose({ sit: 1, lean: 0.12, head: -0.15 * lift });
      armsTo(1370, 1010, 450, P, -1, [lerp(1250, 1258, lift), lerp(756, 676, lift)], [1250, 760]);
      const h = figure(g, 1370, 1010, 450, { who: 'danglars_old', outfit: 'coat', color: C4, dir: -1, pose: P, stout: 0.8, rim: { dx: -2, dy: -1, color: '#ffc070', a: 0.5 }, t });
      if (lift > 0.2) { coinSprite(g, h.nearHand[0] - 4, h.nearHand[1] - 20, 18, 0.2 + 0.2 * Math.sin(t * 2), 1); sparkles(g, t, 3, 3, [h.nearHand[0] - 34, h.nearHand[1] - 56, 56, 56], lift, '#fff0b0', 14); }
      g.restore();
    }],
    [sema - 0.6, (g) => {
      // towers on hilltops, each passing the signal to the next
      g.save(); camKeys(g, t, [[sema - 0.6, 1.0, 960, 540], [bribe - 0.8, 1.06, 900, 560]], true);
      vgrad(g, [[0, '#3a4a6a'], [0.6, '#c08a6a'], [1, '#f2c890']], 0, 760);
      ridge(g, 11, 600, 60, '#7a6a70', { scale: 600 }); ridge(g, 12, 700, 80, '#4a3e44', { scale: 500 });
      g.fillStyle = '#2a2026'; g.beginPath(); g.moveTo(-20, H + 20); g.lineTo(-20, 860); g.quadraticCurveTo(300, 740, 620, 860); g.lineTo(W + 20, 900); g.lineTo(W + 20, H + 20); g.fill();
      const up = smooth(clamp((t - sema + 0.4) / 0.9)), go = smooth(clamp((t - towers + 0.2) / 0.6));
      const T = [[330, 800, 1.0], [1060, 640, 0.55], [1560, 590, 0.34]];
      const sig = (i) => { const k = Math.max(0, t - towers) * 1.1 - i * 0.6; return [Math.sin(k) * 1.2 * go, Math.cos(k * 1.3) * 1.4 * go, Math.sin(k * 0.5) * 0.4 * go]; };
      T.forEach(([x, b, s2], i) => { const [a1, a2, bm] = sig(i); g.save(); g.globalAlpha = up; semaphoreTower(g, x, b + (1 - up) * 40, s2, a1, a2, bm, '#140e12'); g.restore(); });
      if (go > 0.3) for (let i = 0; i < 2; i++) {
        const k = ((Math.max(0, t - towers) * 0.5 + i * 0.5) % 1), [xa, ya, sa] = T[i], [xb, yb, sb] = T[i + 1];
        const px = lerp(xa, xb, k), py = lerp(ya - 290 * sa, yb - 290 * sb, k) - Math.sin(k * Math.PI) * 60;
        glow(g, px, py, 50, '#fff0b0', 0.8 * go);
      }
      g.restore();
    }],
    [bribe - 0.5, (g) => {
      // at the foot of a tower: a purse changes hands, and a false message goes out
      g.save(); camKeys(g, t, [[bribe - 0.5, 1.0, 960, 540], [loss - 0.6, 1.06, 940, 560]], true);
      vgrad(g, [[0, '#18203a'], [0.6, '#5a4058'], [1, '#b87a5a']], 0, 860);
      ridge(g, 14, 800, 50, '#2e2636', { scale: 500 });
      g.fillStyle = '#120e14'; g.fillRect(-20, 860, W + 40, 300);
      const send = Math.max(0, t - bribe - 2.4), sg = smooth(clamp(send / 0.5));
      semaphoreTower(g, 470, 870, 2.2, Math.sin(send * 1.6) * 1.3 * sg, Math.cos(send * 2.1) * 1.2 * sg, Math.sin(send * 0.9) * 0.35 * sg, '#0c0a0d');
      g.fillStyle = rgba('#ffcf80', 0.7); g.fillRect(450, 700, 40, 60); glow(g, 470, 730, 160, '#ffb060', 0.35);
      const arr = clamp((t - bribe + 0.5) / 1.6), cx = lerp(1560, 1130, E.out(arr));
      const reachK = win(t, bribe + 0.8, bribe + 2.9, 0.5, 0.6), handed = t > bribe + 1.9;
      const M = [1000, 720];
      const PO = pose({ head: 0.05 });
      armsTo(880, 980, 420, PO, 1, reachK > 0.02 ? [lerp(910, M[0] - 8, reachK), lerp(860, M[1], reachK)] : null, null);
      if (reachK <= 0.02) Object.assign(PO, { nua: handed ? 0.9 : 0.1, nfa: handed ? 1.4 : 0.15 });
      const op = figure(g, 880, 980, 420, { who: 'bandit', outfit: 'coat', hat: 'cap', color: '#0c0a0d', dir: 1, pose: PO, rim: { dx: -2, dy: -1, color: '#ffb070', a: 0.4 }, t });
      const PC = pose({ head: 0.02 });
      armsTo(cx, 980, 460, PC, -1, [lerp(cx - 50, M[0] + 8, reachK), lerp(860, M[1] + 4, reachK)], null);
      const ct = figure(g, cx, 980, 460, { who: 'count_hat', outfit: 'cloak', hat: 'top', color: '#0c0a0d', dir: -1, pose: arr < 1 ? walkPose(t * 5, 0.55) : PC, rim: { dx: 2, dy: -1, color: '#c8b8e0', a: 0.35 }, t });
      const hand = handed ? op.nearHand : ct.nearHand;
      redPurse(g, hand[0], hand[1] + 14, 1.0);
      const m = smooth(clamp((t - bribe - 2.3) / 0.6));
      if (m > 0) { g.save(); g.globalAlpha = m; g.translate(1300, 260); g.rotate(-0.02); g.drawImage(parchment('falseNews', 760, 180, 31, { base: '#efe4cc' }), -380, -90); g.restore(); handwrite(g, ['Don Carlos has escaped', 'and returned to Spain.'], 960, 245, 54, clamp((t - bribe - 2.5) / 2.0), { size: 40, color: '#2a1a10' }); }
      g.restore();
    }],
    [loss - 0.6, (g) => {
      // he sells; the report is denied; the losses keep coming
      g.save(); camKeys(g, t, [[loss - 0.6, 1.0, 960, 540], [S.dur, 1.08, 920, 540]], true);
      bankOffice(g, t, 0.6);
      g.fillStyle = '#e8dcc0'; g.fillRect(560, 170, 620, 400); g.strokeStyle = '#2a1a10'; g.lineWidth = 2; g.strokeRect(580, 190, 580, 360);
      text(g, 'Spanish bonds', 870, 232, { fam: 'IM Fell English', size: 34, color: '#2a1a10' });
      const k = clamp((t - sells) / (S.dur - sells - 1));
      g.strokeStyle = '#8a1c1c'; g.lineWidth = 6; g.beginPath();
      for (let i = 0; i <= 40 * k; i++) { const x = 600 + i * 13.5, y = 280 + i * 4 + Math.sin(i * 1.7) * 12 + (i > 10 ? (i - 10) * 2.6 : 0); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      const dn = smooth(clamp((t - denied + 0.3) / 0.5));
      if (dn > 0) { g.save(); g.globalAlpha = dn; g.translate(1000, 420); g.rotate(-0.2); g.strokeStyle = '#a3141c'; g.lineWidth = 6; g.strokeRect(-150, -40, 300, 80); text(g, 'DENIED', 0, 22, { fam: 'Cinzel', weight: 700, size: 52, ls: 8, color: '#a3141c', alpha: dn }); g.restore(); }
      bankDesk(g, t);
      // the piles shrink and spill off the end of the desk
      const drain = clamp((t - loss - 4.6) / 3.2);
      stackX.forEach((x, i) => { const n = Math.round((6 + (i * 5) % 7) * (1 - clamp(drain * 1.4 - (6 - i) * 0.06))); if (n > 0) coinStack(g, x, 752, n, 24, 1); });
      for (let i = 0; i < 18; i++) {
        const s0 = loss + 4.6 + i * 0.16, kk = t - s0; if (kk < 0) continue;
        const x0 = stackX[i % 7], slide = (x0 - 300) / 1100;
        let x, y; if (kk < slide) { x = x0 - 1100 * kk; y = 744; } else { const f = kk - slide; x = 300 - 180 * f; y = 744 + 1300 * f * f; }
        if (y < 1000) coinSprite(g, x, y, 13, kk * 9 + i, 1);
      }
      despairAt(g, 1370, 1010, 450, 'danglars_old', t);
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.5);
};
function despairAt(ctx, x, y, h, who, t) {
  chairSide(ctx, x + 15, y, h / 440, C4, -1);
  const P = pose({ sit: 1, lean: 0.42, head: 0.62 + 0.02 * Math.sin(t * 0.7) });
  armsTo(x, y, h, P, -1, headAt(x, y, h, P, -1, 0, 5.5, 3.5), headAt(x, y, h, P, -1, 0, 4.0, -3.5));
  return figure(ctx, x, y, h, { who, outfit: 'coat', color: C4, dir: -1, pose: P, stout: who.startsWith('danglars') ? 0.8 : 0, t });
}
