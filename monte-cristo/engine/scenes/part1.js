/* part1.js — Marseille 1815: the harbor, the letter, the feast and the arrest, Villefort, the Chateau d'If. */
'use strict';

const INK = '#0c0907';
const RIM_WARM = { dx: -3, dy: -1, color: '#ffcf8a', a: 0.65 };

// ------------------------------------------------------------ Marseille harbor
function marseilleSkyline(ctx, t, hy, tod, seed = 2) {
  const far = tod === 'grey' ? '#7d858c' : tod === 'sunrise' ? '#6b5a78' : '#7f97ad';
  const mid = tod === 'grey' ? '#4e565d' : tod === 'sunrise' ? '#3a2f45' : '#4f6478';
  const near = tod === 'grey' ? '#262a2e' : tod === 'sunrise' ? '#1c1624' : '#26303c';
  // hills with the chapel on the hill of La Garde
  ridge(ctx, 5, hy - 40, 150, far, { scale: 420 });
  ctx.fillStyle = far;
  const gx = 520, gy = hy - 226;
  ctx.fillRect(gx - 30, gy - 40, 60, 46); ctx.fillRect(gx - 9, gy - 92, 18, 56); ctx.beginPath(); ctx.moveTo(gx - 13, gy - 92); ctx.lineTo(gx, gy - 118); ctx.lineTo(gx + 13, gy - 92); ctx.fill();
  ctx.beginPath(); ctx.moveTo(gx - 160, hy); ctx.quadraticCurveTo(gx - 60, gy + 10, gx, gy + 6); ctx.quadraticCurveTo(gx + 70, gy + 10, gx + 200, hy); ctx.fill();
  buildingRow(ctx, seed, hy - 4, 40, 110, mid, { wmin: 40, wmax: 90 });
  // churches and towers
  ctx.fillStyle = mid;
  [[980, 150], [1240, 120], [1560, 135]].forEach(([x, h]) => { ctx.fillRect(x - 14, hy - h, 28, h); ctx.beginPath(); ctx.moveTo(x - 18, hy - h); ctx.lineTo(x, hy - h - 40); ctx.lineTo(x + 18, hy - h); ctx.fill(); });
  ctx.beginPath(); ctx.arc(1380, hy - 92, 34, Math.PI, 0); ctx.fill(); ctx.fillRect(1346, hy - 92, 68, 92);
  buildingRow(ctx, seed + 7, hy + 2, 20, 70, near, { wmin: 60, wmax: 130, windows: tod === 'sunrise' ? 26 : 0, t, wcolor: '#ffcf7a' });
  // Fort Saint-Jean at the harbor mouth (right)
  ctx.fillStyle = near;
  ctx.fillRect(1700, hy - 120, 120, 122); for (let i = 1700; i < 1820; i += 16) ctx.fillRect(i, hy - 130, 9, 12);
  ctx.beginPath(); ctx.arc(1660, hy - 80, 48, Math.PI, 0); ctx.fill(); ctx.fillRect(1612, hy - 80, 96, 82);
  ctx.fillRect(1820, hy - 60, 140, 62);
}
function mooredMasts(ctx, t, hy, color, seed = 9) {
  const r = mulberry32(seed);
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color;
  for (let i = 0; i < 16; i++) {
    const x = 60 + r() * 1700, h = 140 + r() * 140, sway = Math.sin(t * 0.7 + i) * 0.012;
    ctx.save(); ctx.translate(x, hy + 6); ctx.rotate(sway);
    ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-34, -h * 0.72); ctx.lineTo(34, -h * 0.72); ctx.moveTo(-26, -h * 0.45); ctx.lineTo(26, -h * 0.45); ctx.stroke();
    ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(-60, 0); ctx.moveTo(0, -h); ctx.lineTo(60, 0); ctx.stroke();
    const hw = 55 + r() * 25; ctx.beginPath(); ctx.moveTo(-hw - 8, -12); ctx.lineTo(hw + 14, -14); ctx.quadraticCurveTo(hw, 6, hw - 14, 6); ctx.lineTo(-hw + 6, 6); ctx.quadraticCurveTo(-hw - 6, 0, -hw - 8, -12); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function quay(ctx, t, y, color, seed = 3) {
  ctx.save(); ctx.fillStyle = color;
  ctx.fillRect(-10, y, W + 20, H - y + 10);
  ctx.fillRect(-10, y - 8, W + 20, 10);
  const r = mulberry32(seed);
  for (let i = 0; i < 6; i++) { const x = 120 + i * 330 + r() * 60; ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x - 11, y - 34); ctx.quadraticCurveTo(x, y - 46, x + 11, y - 34); ctx.lineTo(x + 14, y); ctx.fill(); }
  for (let i = 0; i < 4; i++) { const x = 300 + r() * 1300; ctx.fillRect(x, y - 42, 54, 42); ctx.beginPath(); ctx.ellipse(x + 100, y - 22, 20, 26, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}
SCENES.harbor = (ctx, S) => {
  const t = S.t, P = S.P, tod = P.tod;
  const hy = 640;
  const SK = {
    sunrise: [[0, '#28345e'], [0.45, '#a8708a'], [0.8, '#f2b88a'], [1, '#ffe0a8']],
    grey: [[0, '#5b636b'], [0.6, '#8f979c'], [1, '#b2b6b4']],
    day: [[0, '#3d7bb8'], [0.65, '#9fc8e4'], [1, '#e6ecdc']],
  }[tod];
  const id = S.id;
  ctx.save();
  if (id === 'harbor_arrival') camKeys(ctx, t, [[0, 1.0, 960, 540], [8.5, 1.05, 1000, 560], [13.5, 1.5, 1060, 540], [20, 1.62, 1060, 540]]);
  else if (id === 'new_pharaon') camKeys(ctx, t, [[0, 1.05, 860, 560], [8.2, 1.12, 900, 560], [10.0, 1.55, 1300, 700], [14, 1.6, 1320, 700]], true);
  else camKeys(ctx, t, [[0, 1.08, 960, 560], [9, 1.0, 960, 540]]);
  vgrad(ctx, SK, -200, hy + 2);
  if (tod === 'sunrise') sun(ctx, 1230, hy - 30, 50, '#fff0c8', 0.95);
  if (tod === 'day') glow(ctx, 1500, 80, 520, '#fff6dc', 0.45);
  clouds(ctx, 51, t, { n: tod === 'grey' ? 10 : 6, y0: 40, y1: hy - 220, color: tod === 'grey' ? '#6c7379' : tod === 'sunrise' ? '#ffc8a8' : '#ffffff', alpha: tod === 'grey' ? 0.95 : 0.6, speed: 5, w: 900 });
  marseilleSkyline(ctx, t, hy, tod);
  const seaTop = tod === 'grey' ? '#6a7378' : tod === 'sunrise' ? '#b88a8a' : '#4f8fb5';
  const seaBot = tod === 'grey' ? '#262c30' : tod === 'sunrise' ? '#2a2440' : '#123a58';
  sea(ctx, t, hy, { top: seaTop, bot: seaBot, rough: 0.5, speed: 0.6, light: tod === 'sunrise' ? { x: 1230, color: '#ffe0b0', a: 0.8 } : tod === 'day' ? { x: 1500, color: '#ffffff', a: 0.45 } : null });
  mooredMasts(ctx, t, hy + 10, tod === 'grey' ? '#2c3135' : tod === 'sunrise' ? '#231b2c' : '#1f2a36');
  // the ship
  if (P.ship === 'arrive' || P.ship === 'pharaon') {
    const enter = P.ship === 'arrive' ? E.out(clamp(t / 13)) : E.out(clamp(t / 9));
    const sx = lerp(2300, 1060, enter), sy = hy + 120;
    const shipCol = tod === 'sunrise' ? '#140f18' : '#111821';
    ship(ctx, sx, sy, 0.78, t, { dir: -1, color: shipCol, sails: enter > 0.97 && P.ship === 'arrive' ? 'full' : 'full', sailColor: tod === 'sunrise' ? '#f3d2b4' : '#f4efe2' });
    // flag with the ship's name on the stern
    text(ctx, 'PHARAON', sx + 150, sy - 18, { fam: 'Cinzel', size: 15, ls: 3, color: rgba('#e8d2a0', 0.75) });
    waveBand(ctx, t, sy + 2, 4, 70, 0.9, rgba(mixc(seaTop, seaBot, 0.55), 0.95), 3);
    if (P.ship === 'arrive') {
      // Edmond at the bow, in command
      const ex = sx - 175 * 0.78, ey = sy - 50 * 0.78 + Math.sin(t * 1.1) * 3 * 0.78;
      const k = smooth(clamp((t - 9) / 1.2));
      figure(ctx, ex, ey, 64, { who: 'edmond', outfit: 'sailor', hat: 'cap', dir: -1, color: shipCol, pose: pose({ nua: 2.2 * k, nfa: 0.2, head: -0.05 }), rim: { dx: 1.5, dy: -1, color: '#ffd9a0', a: 0.9 } });
      if (k > 0) glow(ctx, ex, ey - 40, 90, '#ffd28a', 0.18 * k);
    }
  }
  // people on the quay
  const qy = 1000;
  quay(ctx, t, qy, tod === 'grey' ? '#121518' : '#0d0b10');
  if (P.ship === 'pharaon') {
    const r = mulberry32(77);
    for (let i = 0; i < 22; i++) {
      const x = 120 + i * 62 + r() * 30, h = 150 + r() * 40, ph = r() * TAU;
      const wave = Math.max(0, Math.sin(t * 5 + ph));
      const p = pose({ nua: i % 3 === 0 ? 2.7 + wave * 0.3 : 0.1, nfa: i % 3 === 0 ? -0.3 : 0.12, head: -0.15 });
      figure(ctx, x, qy + 2, h, { color: '#0d0b10', dir: x < 1060 ? 1 : -1, outfit: i % 4 === 1 ? 'dress' : 'coat', hair: i % 4 === 1 ? 'woman' : 'short', hat: i % 4 === 1 ? 'none' : (i % 2 ? 'top' : 'cap'), pose: p });
    }
    // Morrel, overcome
    figure(ctx, 1180, qy + 2, 190, { who: 'morrel', outfit: 'coat', hat: 'top', color: '#0d0b10', dir: -1, pose: pose({ head: 0.35, nua: 2.0, nfa: 1.3, lean: 0.12 }) });
    // the stranger who turns away
    const st = S.at('stranger') || 8.6;
    const turn = t > st + 2.6;
    const walk = clamp((t - st - 2.6) / 4);
    const sx2 = 1560 + walk * 420;
    const ph = t * 6;
    figure(ctx, sx2, qy + 2, 205, { who: 'count_hat', outfit: 'cloak', hat: 'top', color: '#07060a', dir: turn ? 1 : -1, t, pose: turn ? walkPose(ph, 0.8) : pose({ head: 0.05 }), rim: { dx: 2, dy: -1, color: '#fff2d0', a: 0.6 } });
  } else if (tod === 'grey') {
    // a lone figure walking the quay in the rain
    const wx = lerp(260, 900, clamp(t / S.dur));
    figure(ctx, wx, qy + 2, 200, { outfit: 'cloak', hat: 'top', color: '#0a0c0e', t, pose: walkPose(t * 5.5, 0.7), wind: 0.4 });
  } else {
    const r = mulberry32(5);
    for (let i = 0; i < 5; i++) {
      const x = 200 + i * 360 + r() * 80, wk = (i % 2 ? 1 : -1);
      const xx = x + wk * t * 22;
      figure(ctx, xx, qy + 2, 150 + r() * 25, { color: '#0d0b10', dir: wk, outfit: i === 2 ? 'sailor' : 'coat', hat: i === 2 ? 'cap' : 'top', t, pose: walkPose(t * 5 + i, 0.8) });
    }
  }
  ctx.restore();
  if (tod === 'grey') { rain(ctx, t, 420, 0.28, 0.12, 30, '#c9d2da'); ctx.fillStyle = 'rgba(60,68,76,0.18)'; ctx.fillRect(0, 0, W, H); }
  if (tod === 'sunrise') { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(255,170,100,0.18)'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
};

// ------------------------------------------------------------ the anonymous letter
const DENUNCIATION = 'The Crown Prosecutor is informed, by a friend of the throne, that one Edmond Dantès, mate of the ship Pharaon, has been entrusted by the usurper with a letter for the Bonapartist committee in Paris. Proof of this crime will be found on arresting him.';
function arbor(ctx, t, color = INK) {
  // vine-covered trellis framing the top
  ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color;
  ctx.fillRect(-10, 0, W + 20, 26);
  ctx.fillRect(40, 0, 26, 1080); ctx.fillRect(W - 66, 0, 26, 1080);
  ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(53, 220); ctx.lineTo(260, 20); ctx.moveTo(W - 53, 220); ctx.lineTo(W - 260, 20); ctx.stroke();
  const r = mulberry32(31);
  for (let i = 0; i < 160; i++) {
    const x = r() * W, y = 20 + Math.pow(r(), 2.2) * 260, s = 14 + r() * 20, a = r() * TAU + Math.sin(t * 0.8 + i) * 0.08;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s, -s * 0.6, s * 1.6, 0); ctx.quadraticCurveTo(s, s * 0.6, 0, 0); ctx.fill(); ctx.restore();
  }
  for (let i = 0; i < 8; i++) { const x = 140 + r() * 1600; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 30); ctx.quadraticCurveTo(x + 30, 120, x + 10, 220 + r() * 120); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 10, 230 + r() * 120, 12, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function letterPage(ctx, S, p, o = {}) {
  // close-up of the sheet, with the left hand writing
  const t = S.t;
  fillAll(ctx, '#140c07');
  glow(ctx, 360, 120, 900, '#ffb453', 0.35);
  ctx.save(); ctx.translate(980, 560); ctx.rotate(-0.06 + (o.rot || 0)); ctx.scale(o.scale || 1, o.scale || 1);
  const pw = 1380, ph = 820;
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
  ctx.drawImage(parchment('denunc', pw, ph, 11, { ruled: null }), -pw / 2, -ph / 2);
  ctx.shadowColor = 'transparent';
  // wine ring
  ctx.strokeStyle = 'rgba(110,30,30,0.14)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(560, 300, 58, 0, TAU); ctx.stroke();
  const lines = wrapLines(ctx, DENUNCIATION, pw - 220, { size: 60, fam: 'La Belle Aurore' });
  const pen = handwrite(ctx, lines, -pw / 2 + 110, -ph / 2 + 150, 92, p, { size: 60, fam: 'La Belle Aurore', color: '#22160c', slant: 4 });
  if (o.hand !== false) {
    const [px, py] = pen || [-pw / 2 + 110, -ph / 2 + 150];
    const jig = Math.sin(t * 22) * 2, jx = Math.sin(t * 9) * 3;
    writingHand(ctx, px + 2 + jx, py + jig, 0.78, '#0b0705', { cuff: '#3b2c1d' });
  }
  ctx.restore();
  vignette(ctx, 0.6);
}
SCENES.tavernLetter = (ctx, S) => {
  const t = S.t, P = S.P;
  if (P.phase === 'write') {
    const rd = S.L('read');
    beats(ctx, S, [
      [0, (g, lt) => {
        // the arbor at La Reserve: three men at a table under a lantern
        radial(g, 960, 420, 1300, [[0, '#d9934a'], [0.55, '#6a3a1e'], [1, '#1a0e08']]);
        paperTex(g, 0.07);
        g.save(); camKeys(g, lt, [[0, 1.0, 960, 560], [12, 1.12, 960, 600]]);
        arbor(g, lt);
        const lx = 960, ly = 330 + Math.sin(lt * 1.2) * 4;
        g.fillStyle = INK; g.fillRect(lx - 2, 20, 4, ly - 20); g.fillRect(lx - 22, ly, 44, 60); g.beginPath(); g.moveTo(lx - 28, ly); g.lineTo(lx, ly - 26); g.lineTo(lx + 28, ly); g.fill();
        glow(g, lx, ly + 30, 520, '#ffc06a', 0.55); glow(g, lx, ly + 30, 60, '#fff2c0', 0.9);
        const k = smooth(clamp((lt - 6) / 2));
        figure(g, 640, 930, 330, { who: 'danglars', outfit: 'coat', stout: 1, color: INK, dir: 1, pose: pose({ nua: 1.3 + 0.3 * k, nfa: 0.6, lean: 0.1, head: 0.12 }), rim: RIM_WARM, prop: k > 0.5 ? 'letter' : null });
        figure(g, 960, 935, 320, { who: 'caderousse', outfit: 'coat', hat: 'cap', color: INK, dir: 1, pose: pose({ nua: 2.3, nfa: 0.9, head: -0.1 + Math.sin(lt) * 0.04 }), rim: RIM_WARM, prop: 'glass' });
        figure(g, 1280, 930, 335, { who: 'fernand', outfit: 'coat', color: INK, dir: -1, pose: pose({ nua: 0.4, nfa: 1.2, lean: 0.06, head: 0.1 }), rim: { dx: 3, dy: -1, color: '#ffcf8a', a: 0.65 } });
        tableFront(g, 560, 1360, 800, 170, INK);
        bottle(g, 860, 800, 1.2); wineGlass(g, 1040, 800, 1.3); wineGlass(g, 780, 800, 1.3);
        g.restore();
      }],
      [rd ? rd.start - 1.2 : 11.6, (g) => {
        const p = rd ? clamp((S.t - rd.start + 0.2) / (rd.dur * 0.97)) : 0;
        letterPage(g, S, p);
        const l2 = S.L('2');
        if (l2 && S.t > l2.start - 0.3) {
          const k = smooth(clamp((S.t - l2.start + 0.3) / 1.2));
          g.save(); g.globalAlpha = k * 0.85; cameo(g, 1640, 300, 220, 280, 'napoleon', { bg: 'cream' }); g.restore();
          text(g, 'the usurper', 1640, 500, { size: 36, style: 'italic', color: '#f3e2bd', alpha: k, shadow: 'rgba(0,0,0,0.9)', blur: 10 });
        }
      }],
    ], 0.6);
  } else {
    const toss = S.L('toss'), pick = S.L('pick');
    const tp = pick ? pick.start : 6.1;
    beats(ctx, S, [
      [0, (g, lt) => {
        // the sheet crumples in his fist
        const k = E.inOut(clamp((lt - 0.4) / 1.8));
        g.save(); fillAll(g, '#140c07'); glow(g, 360, 120, 900, '#ffb453', 0.35);
        g.translate(960 + Math.sin(lt * 31) * 4 * k, 560 + Math.cos(lt * 27) * 4 * k); g.rotate(-0.06 + k * 0.5); g.scale(1 - k * 0.82, 1 - k * 0.78);
        const pw = 1380, ph = 820;
        g.save(); g.beginPath();
        const r = mulberry32(3), n = 26;
        for (let i = 0; i < n; i++) { const a = i / n * TAU; const rx = pw / 2 * (1 - k * 0.25 * r()), ry = ph / 2 * (1 - k * 0.3 * r()); const c = Math.cos(a), s = Math.sin(a); const sq = Math.max(Math.abs(c), Math.abs(s)); g.lineTo(c / sq * rx * (1 - k * 0.2) + (r() - 0.5) * 60 * k, s / sq * ry * (1 - k * 0.2) + (r() - 0.5) * 60 * k); }
        g.closePath(); g.clip();
        g.drawImage(parchment('denunc', pw, ph, 11), -pw / 2, -ph / 2);
        const lines = wrapLines(g, DENUNCIATION, pw - 220, { size: 60, fam: 'La Belle Aurore' });
        handwrite(g, lines, -pw / 2 + 110, -ph / 2 + 150, 92, 1, { size: 60, fam: 'La Belle Aurore', color: '#22160c', slant: 4 });
        g.strokeStyle = 'rgba(60,40,20,0.5)'; g.lineWidth = 3;
        for (let i = 0; i < 18 * k; i++) { g.beginPath(); g.moveTo((r() - 0.5) * pw, (r() - 0.5) * ph); g.lineTo((r() - 0.5) * pw, (r() - 0.5) * ph); g.stroke(); }
        g.restore(); g.restore();
        vignette(g, 0.6);
      }],
      [2.4, (g, lt) => {
        // a corner of the arbor: the ball lands, Fernand picks it up
        radial(g, 760, 300, 1400, [[0, '#b8743e'], [0.6, '#4f2c17'], [1, '#140b06']]);
        paperTex(g, 0.07);
        arbor(g, lt);
        glow(g, 520, 260, 700, '#ffc06a', 0.25);
        g.fillStyle = INK; g.fillRect(-10, 860, W + 20, 230);
        g.fillStyle = '#1c120b'; for (let x = -40; x < W; x += 140) g.fillRect(x, 860, 6, 230);
        // the table edge and a bench at the left
        g.fillStyle = INK; g.fillRect(-10, 690, 300, 26); g.fillRect(40, 716, 18, 150); g.fillRect(230, 716, 18, 150);
        g.fillRect(-10, 780, 380, 16); g.fillRect(330, 796, 14, 68);
        const fly = clamp((lt) / 0.6);
        const lp = S.t - (tp - 0.6);
        let bx, by, rot;
        if (fly < 1) { bx = lerp(180, 1000, fly); by = lerp(420, 838, fly) - Math.sin(fly * Math.PI) * 260; rot = fly * 8; }
        else { const roll = E.out(clamp((lt - 0.6) / 0.9)); bx = lerp(1000, 1090, roll); by = 838; rot = 8 + roll * 3; }
        const ball = (x, y, rr, sc = 1) => {
          g.save(); g.translate(x, y); g.rotate(rr); g.scale(sc, sc); g.fillStyle = '#e8d8b2';
          const r = mulberry32(8); g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, q = 26 + r() * 12; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill();
          g.strokeStyle = 'rgba(90,70,40,0.7)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo((r() - .5) * 40, (r() - .5) * 40); g.lineTo((r() - .5) * 40, (r() - .5) * 40); g.stroke(); }
          g.restore();
        };
        const held = lp > 1.55;
        if (!held) { ball(bx, by, rot); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(bx, 868, 34, 6, 0, 0, TAU); g.fill(); }
        // Fernand comes for it
        if (lp > 0) {
          const walkK = clamp(lp / 1.0), x = lerp(2000, 1250, E.out(walkK));
          const bend = smooth(clamp((lp - 1.0) / 0.5)) * (1 - smooth(clamp((lp - 1.9) / 0.6)));
          const pz = walkK < 1 ? walkPose(lp * 6, 0.9) : pose({ squat: 1, lean: 0.75 * bend, crouch: 0.75 * bend, nua: 0.35 + 0.35 * bend + (lp > 1.9 ? 0.6 * smooth(clamp((lp - 1.9) / 0.6)) : 0), nfa: 0.25, fua: -0.2, head: 0.35 * bend });
          const f = figure(g, x, 870, 560, { who: 'fernand', outfit: 'coat', color: INK, dir: -1, t: S.t, pose: pz, rim: { dx: -3, dy: -1, color: '#ffbf7a', a: 0.6 } });
          if (held) ball(f.nearHand[0] - 6, f.nearHand[1] - 4, 11, 0.62);
        }
      }],
      [tp + 1.9, (g, lt) => {
        // the letter goes into the post
        radial(g, 960, 480, 1200, [[0, '#4a3b2c'], [1, '#0d0906']]);
        paperTex(g, 0.08);
        g.fillStyle = '#1a120b'; g.fillRect(560, 640, 800, 70); g.fillStyle = '#050302'; g.fillRect(600, 662, 720, 26);
        text(g, 'LETTRES', 960, 620, { fam: 'Cinzel', size: 40, ls: 14, color: '#c9a36a' });
        const k = E.in(clamp((lt - 0.4) / 1.1));
        g.save(); g.beginPath(); g.rect(0, 0, W, 676); g.clip();
        g.translate(960, 460 + k * 360); g.rotate(-0.04);
        g.fillStyle = '#efe3c4'; g.fillRect(-300, -170, 600, 340);
        g.strokeStyle = 'rgba(90,60,30,0.6)'; g.lineWidth = 2; g.strokeRect(-300, -170, 600, 340);
        handwrite(g, ['To the Crown Prosecutor', 'Marseille'], -230, -40, 70, 1, { size: 50, fam: 'La Belle Aurore', color: '#22160c' });
        g.fillStyle = '#8a1c1c'; g.beginPath(); g.arc(200, 100, 30, 0, TAU); g.fill();
        g.restore();
      }],
    ], 0.35);
  }
};

// ------------------------------------------------------------ the feast and the arrest
const FEAST_TABLE_Y = 800;
function harborView(g) {
  vgrad(g, [[0, '#8fb6d8'], [0.6, '#e9e0c8'], [1, '#f6e8c8']], 0, 700);
  ridge(g, 2, 560, 60, '#a3a7b5', { scale: 300 });
  vgrad(g, [[0, '#7aa2bf'], [1, '#3d6788']], 560, 900);
  glow(g, 900, 250, 700, '#fff6de', 0.5);
  mooredMasts(g, 0, 600, rgba('#4d5a68', 0.7), 21);
}
function feastRoom(ctx, t, cool = 0) {
  const c1 = mixc('#e0a868', '#8c9aa8', cool), c2 = mixc('#5a2f18', '#1c222a', cool);
  radial(ctx, 960, 360, 1350, [[0, c1], [0.6, mixc(c1, c2, 0.6)], [1, c2]]);
  paperTex(ctx, 0.07);
  // windows onto the harbor
  [380, 760, 1140].forEach((x) => archWindow(ctx, x, 150, 250, 470, harborView, { cols: 2, rows: 4 }));
  glow(ctx, 760, 400, 900, '#fff0d0', 0.18 * (1 - cool));
  // garlands
  ctx.save(); ctx.fillStyle = INK; ctx.strokeStyle = INK;
  const r = mulberry32(12);
  for (let i = 0; i < 5; i++) {
    const x0 = i * 420 - 80, x1 = x0 + 420;
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0, 70); ctx.quadraticCurveTo((x0 + x1) / 2, 150 + Math.sin(t * 0.8 + i) * 4, x1, 70); ctx.stroke();
    for (let j = 0; j < 18; j++) { const a = j / 17, x = lerp(x0, x1, a), y = 70 + Math.sin(a * Math.PI) * 80; ctx.save(); ctx.translate(x, y); ctx.rotate(r() * TAU); ctx.beginPath(); ctx.ellipse(0, 0, 14, 6, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.beginPath(); ctx.arc(x1, 74, 16, 0, TAU); ctx.fill();
  }
  ctx.fillRect(-10, 0, W + 20, 60);
  ctx.restore();
  // right-hand door frame
  ctx.fillStyle = INK; ctx.fillRect(1560, 0, 380, 1080);
}
const GUESTS = [
  // x, who, outfit, hat, hair, dir, height
  [250, 'caderousse', 'coat', 'cap', null, 1, 350], [370, 'danglars', 'coat', 'none', null, 1, 360], [490, 'fernand', 'coat', 'none', null, 1, 362],
  [640, 'father', 'coat', 'none', null, 1, 340], [1180, 'morrel', 'coat', 'none', null, -1, 360], [1310, null, 'dress', 'none', 'woman', -1, 335], [1430, null, 'coat', 'none', 'beard', -1, 352],
];
function feastGuests(ctx, t, o = {}) {
  GUESTS.forEach(([x, who, outfit, hat, hair, dir, h], i) => {
    const toast = o.toast ? smooth(clamp((t - o.toast - i * 0.08) / 0.5)) * (1 - smooth(clamp((t - o.toast - 2.2) / 0.8))) : 0;
    const recoil = o.recoil ? smooth(clamp((t - o.recoil - i * 0.05) / 0.4)) : 0;
    const look = o.lookRight ? smooth(clamp((t - o.lookRight) / 0.5)) : 0;
    const d = look > 0.5 ? 1 : dir;
    const p = pose({ head: Math.sin(t * 0.7 + i * 2) * 0.05 - recoil * 0.12, nua: 0.3 + toast * 2.1 + recoil * 0.6, nfa: 0.5 - toast * 0.3, lean: -recoil * 0.12 + toast * 0.04 });
    figure(ctx, x, 1040, h, { who, outfit, hat, hair, dir: d, color: INK, pose: p, rim: RIM_WARM, prop: toast > 0.2 ? 'glass' : null, stout: who === 'danglars' ? 1 : 0, t });
  });
}
function feastTable(ctx, t) {
  tableFront(ctx, 150, 1530, FEAST_TABLE_Y, 200, INK);
  candelabra(ctx, 330, FEAST_TABLE_Y, 1.0, t); candelabra(ctx, 1360, FEAST_TABLE_Y, 1.0, t);
  bottle(ctx, 560, FEAST_TABLE_Y, 1.1); bottle(ctx, 1240, FEAST_TABLE_Y, 1.1);
  [430, 700, 1100, 1460].forEach(x => wineGlass(ctx, x, FEAST_TABLE_Y, 1.2));
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(840, FEAST_TABLE_Y - 14, 70, 20, 0, Math.PI, 0); ctx.fill();
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(800 + i * 16, FEAST_TABLE_Y - 30 - (i % 2) * 10, 13, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#060403'; ctx.fillRect(-10, 1000, W + 20, 90);
}
SCENES.feast = (ctx, S) => {
  const t = S.t, P = S.P;
  if (P.phase === 'feast') {
    ctx.save();
    camKeys(ctx, t, [[0, 1.0, 960, 560], [10.6, 1.12, 900, 560], [12.6, 1.95, 905, 620], [18.2, 2.05, 905, 620]]);
    feastRoom(ctx, t, 0);
    feastGuests(ctx, t, { toast: 2.4 });
    // the couple, hand in hand
    const sp = S.talk('EDMOND'), mp = S.talk('MERCEDES');
    figure(ctx, 850, 1040, 390, { who: 'edmond', outfit: 'coat', color: INK, dir: 1, pose: pose({ fua: 0.9, ffa: 0.3, nua: 0.3, nfa: 0.4, head: -0.04 * sp }), rim: RIM_WARM, t });
    figure(ctx, 960, 1040, 362, { who: 'mercedes', outfit: 'dress', color: INK, dir: -1, pose: pose({ fua: 0.9, ffa: 0.3, nua: 0.2, nfa: 0.5, head: -0.05 + 0.04 * mp }), rim: RIM_WARM, t });
    feastTable(ctx, t);
    ctx.restore();
    glow(ctx, 905, 520, 600, '#ffd9a0', 0.1 * smooth(clamp((t - 11) / 2)));
  } else if (P.phase === 'arrest') {
    const law = S.at('law') || 3.2, iam = S.at('iam') || 6.4, arr = S.at('arrest') || 9.1, cry = S.at('cry') || 11.4, back = S.at('back') || 12.9;
    const opened = smooth(clamp((t - 1.9) / 0.35));
    ctx.save();
    if (t > 0.6 && t < 1.4) shake(ctx, S, 7, 0.6, 0.5);
    if (t > 1.9 && t < 2.6) shake(ctx, S, 12, 1.9, 0.6);
    camKeys(ctx, t, [[0, 1.12, 900, 560], [2.0, 1.05, 1000, 560], [6, 1.05, 1050, 560], [9.5, 1.3, 1200, 600], [12.0, 1.25, 1050, 600], [18, 1.3, 1050, 600]]);
    feastRoom(ctx, t, 0.35 * opened);
    // doorway on the right with cold light
    door(ctx, 1640, 300, 220, 700, opened, '#d6e2f0', { color: INK });
    feastGuests(ctx, t, { recoil: 2.0, lookRight: 2.1 });
    // Edmond stands up (taller than the seated guests) and goes along the table to face them
    const rise = smooth(clamp((t - iam + 0.7) / 0.6));
    const ex = lerp(850, 1290, E.inOut(clamp((t - iam - 0.1) / 2.0)));
    const walking = t > iam - 0.1 && t < iam + 1.9;
    const tb = smooth(clamp((t - back + 0.3) / 0.5));
    const edir = tb > 0.5 ? -1 : 1;
    figure(ctx, ex, 1040 - rise * 70, 390, { who: 'edmond', outfit: 'coat', color: INK, dir: edir, t, pose: walking ? walkPose(t * 6, 0.8) : pose({ nua: tb * 1.2, nfa: 0.4, head: 0.05 }), rim: RIM_WARM });
    // Mercedes reaches after him
    const reach = smooth(clamp((t - cry + 0.2) / 0.4));
    figure(ctx, 960, 1040, 362, { who: 'mercedes', outfit: 'dress', color: INK, dir: 1, pose: pose({ nua: 0.3 + reach * 1.4, nfa: 0.2, fua: 0.2 + reach * 1.2, ffa: 0.2, lean: 0.1 * reach }), rim: RIM_WARM, t });
    feastTable(ctx, t);
    // soldiers march in, in front of the table
    const inK = clamp((t - 2.0) / 2.2);
    const sold = [[0, 'officer'], [1, 's'], [2, 's'], [3, 's']];
    sold.forEach(([i, kind]) => {
      const x0 = 2050 + i * 150, x1 = 1560 - i * 0 + i * 130;
      const k = E.out(clamp(inK * 1.2 - i * 0.12));
      let x = lerp(x0, i === 0 ? 1520 : x1, k);
      const marching = k > 0 && k < 1;
      let p = marching ? walkPose(t * 6.5 + i, 0.9) : pose({ nua: 0.05 });
      if (kind === 'officer') {
        // raises the warrant at "In the name of the law", points at Edmond at "you are under arrest"
        const raise = win(t, law - 0.2, iam + 0.3, 0.3, 0.5), point = win(t, arr - 0.2, arr + 2.6, 0.3, 0.4);
        if (!marching) p = pose({ nua: 0.1 + raise * 2.3 + point * 1.45, nfa: raise * 0.2 - point * 0.1, head: 0.02 - raise * 0.05 });
        figure(ctx, x, 1100, 470, { outfit: 'coat', hat: 'bicorne', color: '#07070a', dir: -1, t, pose: p, prop: raise > 0.3 ? 'letter' : null, rim: { dx: 3, dy: -2, color: '#cfe0f0', a: 0.55 } });
      } else {
        figure(ctx, x, 1100, 455, { outfit: 'soldier', hat: 'shako', color: '#07070a', dir: -1, t, pose: p, prop: 'musket', rim: { dx: 3, dy: -2, color: '#cfe0f0', a: 0.5 } });
      }
    });
    ctx.restore();
    if (t > 9.2 && t < 9.6) { ctx.fillStyle = `rgba(255,255,255,${0.12 * (1 - (t - 9.2) / 0.4)})`; ctx.fillRect(0, 0, W, H); }
  } else {
    // after: he is led out; the camera finds the three men who did this
    const l0 = S.L('0');
    const dT = wordAt(S, '0', 'Danglars'), fT = wordAt(S, '0', 'Fernand'), cT = wordAt(S, '0', 'Caderousse');
    ctx.save();
    camKeys(ctx, t, [[0, 1.2, 1300, 600], [Math.max(0.6, dT - 2.0), 1.2, 1250, 600], [dT - 0.1, 1.75, 380, 640], [S.dur, 1.85, 380, 640]]);
    feastRoom(ctx, t, 0.45);
    door(ctx, 1640, 300, 220, 700, 1, '#d6e2f0', { color: INK });
    feastGuests(ctx, t, { lookRight: -1 });
    figure(ctx, 960, 1040, 362, { who: 'mercedes', outfit: 'dress', color: INK, dir: 1, pose: pose({ nua: 2.2, nfa: 1.4, fua: 2.0, ffa: 1.5, head: 0.4, lean: 0.15 }), rim: RIM_WARM, t });
    feastTable(ctx, t);
    const k = clamp(t / 4.5);
    ['s', 'e', 's', 's'].forEach((kind, i) => {
      const x = lerp(1250 + i * 120, 1960 + i * 120, k);
      const p = k < 1 ? walkPose(t * 6.5 + i * 0.7, 0.85) : pose();
      if (kind === 'e') figure(ctx, x, 1100, 440, { who: 'edmond', outfit: 'coat', color: '#07070a', dir: 1, t, pose: Object.assign({}, p, { head: 0.15, nua: 0.3, fua: 0.3 }), rim: { dx: -3, dy: -2, color: '#cfe0f0', a: 0.5 } });
      else figure(ctx, x, 1100, 455, { outfit: 'soldier', hat: 'shako', color: '#07070a', dir: 1, t, pose: p, prop: 'musket' });
    });
    ctx.restore();
    // spotlights on the three
    const spots = [[dT, 0, 'Danglars'], [fT, 0, 'Fernand'], [cT, 0, 'Caderousse']];
    const sx = { Danglars: 960 + (370 - 380) * 1.8, Fernand: 960 + (490 - 380) * 1.8, Caderousse: 960 + (250 - 380) * 1.8 };
    spots.forEach(([st, , name], i) => {
      const a = win(t, st - 0.2, (spots[i + 1] ? spots[i + 1][0] : S.dur) + 0.1, 0.4, 0.5);
      if (a <= 0) return;
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(0,0,0,${0.45 * a})`; ctx.fillRect(0, 0, W, H); ctx.restore();
      glow(ctx, sx[name], 700, 300, name === 'Fernand' ? '#d8e6ff' : '#ffd9a0', 0.45 * a);
      text(ctx, name, sx[name], 560, { fam: 'Cinzel', size: 44, ls: 6, color: '#f3e3c0', alpha: a, shadow: 'rgba(0,0,0,0.9)', blur: 14 });
    });
  }
};

// ------------------------------------------------------------ Villefort's office
function officeRoom(ctx, t, cold = 0) {
  radial(ctx, 900, 520, 1300, [[0, mixc('#7a5a3a', '#3a4a5c', cold)], [0.6, mixc('#3a2818', '#1a222c', cold)], [1, '#07090b']]);
  paperTex(ctx, 0.06);
  // tall window with the night outside
  rectWindow(ctx, 1500, 160, 300, 560, (g) => { vgrad(g, [[0, '#0b1426'], [1, '#2a3e5c']], 160, 720); moon(g, 1560, 260, 30); stars(g, 4, 40, t, 700); buildingRow(g, 4, 720, 40, 160, '#0a0f18', { x0: 1300, x1: 1700, windows: 8, t }); }, { cols: 2, rows: 4, color: INK });
  // bookshelves
  ctx.fillStyle = INK; ctx.fillRect(80, 120, 480, 900);
  const r = mulberry32(5);
  for (let s = 0; s < 6; s++) { const y = 170 + s * 140; ctx.fillStyle = '#2a1d12'; for (let x = 110; x < 530;) { const w = 14 + r() * 18, h = 70 + r() * 50; ctx.fillRect(x, y + 110 - h, w - 3, h); x += w; } ctx.fillStyle = INK; ctx.fillRect(80, y + 110, 480, 12); }
  // wall clock
  clockFace(ctx, 1000, 250, 70, 9, 40 + t * 0.3, { face: '#d9c8a2' });
  ctx.fillStyle = INK; ctx.fillRect(-10, 980, W + 20, 110);
}
function desk(ctx, x0, x1, y) {
  ctx.fillStyle = INK; ctx.fillRect(x0, y, x1 - x0, 24); ctx.fillRect(x0 + 20, y, 40, 980 - y + 20); ctx.fillRect(x1 - 60, y, 40, 980 - y + 20); ctx.fillRect(x0 + 20, y + 24, x1 - x0 - 40, 90);
}
function oilLamp(ctx, x, y, t, a = 1) {
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(x, y, 30, 8, 0, 0, TAU); ctx.fill(); ctx.fillRect(x - 6, y - 60, 12, 60); ctx.beginPath(); ctx.ellipse(x, y - 64, 26, 20, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = '#ffe7b0'; ctx.beginPath(); ctx.ellipse(x, y - 110, 18, 30, 0, 0, TAU); ctx.fill(); ctx.restore();
  const fl = 0.9 + 0.1 * noise1(t * 5);
  glow(ctx, x, y - 110, 700 * fl, '#ffb85a', 0.4 * a); glow(ctx, x, y - 110, 90, '#fff3c8', 0.8 * a);
}
SCENES.office = (ctx, S) => {
  const t = S.t;
  const white = S.L('white'), shown = S.L('shown'), who = S.L('who');
  const tW = white ? white.start - 0.3 : 17, tS = shown ? shown.start - 0.6 : 27, tWho = who ? who.start - 0.4 : 9;
  const two = (g, lt, z0, z1) => {
    g.save(); camKeys(g, S.t, [[0, z0, 960, 560], [S.dur, z1, 960, 600]]);
    officeRoom(g, S.t, S.t > tW ? 0.5 : 0);
    const vtalk = S.talk('VILLEFORT'), etalk = S.talk('EDMOND');
    figure(g, 620, 1000, 430, { who: 'edmond', outfit: 'sailor', color: INK, dir: 1, pose: pose({ head: -0.03 * etalk, nua: 0.15 + etalk * 0.4, nfa: 0.6 }), rim: RIM_WARM, t: S.t });
    // Villefort seated behind the desk
    g.fillStyle = INK; g.fillRect(1236, 880, 104, 14); g.fillRect(1318, 650, 18, 350); g.fillRect(1240, 894, 14, 106);
    g.beginPath(); g.ellipse(1327, 650, 16, 10, 0, 0, TAU); g.fill();
    figure(g, 1270, 1000, 440, { who: 'villefort', outfit: 'coat', color: INK, dir: -1, pose: pose({ sit: 1, nth: 0.1, fth: -0.05, nua: 1.4 + vtalk * 0.3, nfa: 0.9, head: 0.05 }), rim: RIM_WARM, prop: 'letter', t: S.t });
    desk(g, 900, 1450, 760);
    oilLamp(g, 1000, 760, S.t);
    g.fillStyle = '#efe3c4'; g.save(); g.translate(1220, 752); g.rotate(0.05); g.fillRect(-70, -8, 140, 8); g.restore();
    g.restore();
  };
  beats(ctx, S, [
    [0, (g, lt) => two(g, lt, 1.0, 1.1)],
    [tWho, (g, lt) => two(g, lt, 1.45, 1.55)],
    [tW, (g, lt) => {
      // close on Villefort as he reads the address
      const k = clamp(lt / 8);
      radial(g, 1200, 520, 1300, [[0, mixc('#6a4a2e', '#3a4a60', k)], [1, '#07090c']]);
      paperTex(g, 0.06);
      g.save(); g.translate((noise1(S.t * 9) * 2) * k, 0);
      profile(g, 1340, 470, 560, 'villefort', INK);
      g.restore();
      glow(g, 760, 1000, 900, '#ffb85a', 0.25 * (1 - k * 0.5));
      // the envelope in the foreground
      g.save(); g.translate(640, 760); g.rotate(-0.1);
      g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 30;
      g.drawImage(parchment('noirtierEnv', 760, 380, 5), -380, -190); g.shadowColor = 'transparent';
      handwrite(g, ['To Monsieur Noirtier,', 'Rue Coq-Héron, nº 13,', 'Paris'], -320, -80, 84, clamp(lt / 1.4), { size: 62, fam: 'La Belle Aurore', color: '#1e140b' });
      g.restore();
      g.fillStyle = `rgba(10,30,60,${0.25 * k})`; g.fillRect(0, 0, W, H);
    }],
    [tS, (g, lt) => two(g, lt, 1.5, 1.62)],
  ], 0.45);
};

// ------------------------------------------------------------ the letter burns
SCENES.burnLetter = (ctx, S) => {
  const t = S.t;
  fillAll(ctx, '#0a0604');
  const ign = 0.6, p = E.inOut(clamp((t - ign) / 5.8));
  glow(ctx, 900, 820, 1100, '#ff8a30', 0.35 + 0.25 * Math.min(1, p * 3));
  // Villefort's profile watching, warm-lit
  ctx.save(); ctx.globalAlpha = 0.95; profile(ctx, 1560, 430, 520, 'villefort', '#050302'); ctx.restore();
  // the sheet, drawn into its own buffer so the burnt part can be cut away
  const pw = 700, ph = 470;
  const pb = cached('burnBuf', pw + 40, ph + 40, () => {});
  const g = pb.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pw + 40, ph + 40);
  g.drawImage(parchment('noirtierLetter', pw, ph, 19), 20, 20);
  handwrite(g, ['Monsieur Noirtier,', 'Rue Coq-Héron, nº 13 —', 'on the part of the', 'Emperor, from Elba ...'], 70, 110, 78, 1, { size: 52, fam: 'La Belle Aurore', color: '#22160c' });
  const cx = pw + 10, cy = ph + 10; // burning corner (bottom right)
  const R = p * Math.hypot(pw, ph) * 1.15;
  const curve = [];
  for (let i = 0; i <= 40; i++) { const a = Math.PI + (i / 40) * (Math.PI / 2); const rr = R * (1 + 0.22 * fbm1(i * 0.35 + t * 0.6, 3)); curve.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  if (R > 1) {
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(cx + 40, cy + 40); curve.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill(); g.restore();
    g.save(); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(40,18,4,0.9)'; g.lineWidth = 46; g.lineJoin = 'round'; g.beginPath(); curve.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    g.strokeStyle = 'rgba(120,60,20,0.6)'; g.lineWidth = 90; g.stroke(); g.restore();
  }
  ctx.save(); ctx.translate(880, 470); ctx.rotate(-0.18 + Math.sin(t * 0.8) * 0.01);
  ctx.drawImage(pb, -pw / 2 - 20, -ph / 2 - 20);
  if (R > 1 && p < 1) {
    ctx.save(); ctx.translate(-pw / 2 - 20, -ph / 2 - 20);
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,170,60,0.9)'; ctx.lineWidth = 5; ctx.shadowColor = '#ff8a2a'; ctx.shadowBlur = 24;
    ctx.beginPath(); curve.forEach(([x, y], i) => { const inside = x > 20 && y > 20 && x < pw + 20 && y < ph + 20; if (i && inside) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke();
    ctx.shadowColor = 'transparent';
    curve.forEach(([x, y], i) => { if (i % 3 || x < 20 || y < 20 || x > pw + 20 || y > ph + 20) return; flame(ctx, x, y + 6, 26, 70 + 30 * noise1(i + t * 4), t, i, 0.9); });
    ctx.restore();
  }
  ctx.restore();
  // the candle that lit it
  candle(ctx, 1120, 820, 2.2, t, 1, 3);
  embers(ctx, t, 6, 40, 900, 520, 500, 500, Math.min(1, p * 4) * (1 - smooth(clamp((t - 6.5) / 1))));
  // ash drifting
  const r = mulberry32(44);
  for (let i = 0; i < 26; i++) { const st = 1 + r() * 5; if (t < st) continue; const k = (t - st); ctx.fillStyle = `rgba(30,24,20,${0.8 * clamp(1 - k / 3)})`; ctx.save(); ctx.translate(900 + (r() - .5) * 400 + Math.sin(k * 2 + i) * 30, 500 + (r() - .5) * 200 + k * 60); ctx.rotate(k + i); ctx.fillRect(-8, -5, 16, 10); ctx.restore(); }
};

// ------------------------------------------------------------ night crossing
SCENES.boatNight = (ctx, S) => {
  const t = S.t;
  const ifL = S.L('if');
  ctx.save();
  camKeys(ctx, t, [[0, 1.0, 960, 540], [S.dur, 1.18, 1000, 560]]);
  vgrad(ctx, [[0, '#03060d'], [0.6, '#0d1a30'], [1, '#1f3352']], -100, 620);
  stars(ctx, 13, 200, t, 600);
  moon(ctx, 420, 200, 40, 0.9);
  clouds(ctx, 61, t, { n: 7, y0: 120, y1: 420, color: '#41506a', alpha: 0.7, speed: 9, w: 900 });
  const hy = 620;
  // the fortress ahead, growing as they near it
  const k = clamp(t / S.dur);
  chateauIf(ctx, 1500, hy + 4, 0.52 + k * 0.12, '#03050a', { lit: 2 });
  sea(ctx, t, hy, { top: '#1a2c45', bot: '#02060c', light: { x: 420, color: '#dfe6f6', a: 0.7, width: 90 }, speed: 1.2 });
  // the boat
  const bx = 820 + t * 14, by = 860 + Math.sin(t * 1.3) * 6, rock = Math.sin(t * 1.0) * 0.025;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(rock);
  const C = '#04060a', rim = { dx: -2.5, dy: -1.5, color: '#b9c8e6', a: 0.55 };
  const row = Math.sin(t * 2.0);
  // two oarsmen, two guards with muskets, Edmond in the middle
  figure(ctx, -250, 20, 230, { outfit: 'soldier', hat: 'shako', color: C, dir: 1, pose: pose({ crouch: 1, nua: 1.3 + row * 0.5, nfa: 0.2 - row * 0.2, lean: -0.15 - row * 0.15 }), rim });
  figure(ctx, -120, 20, 230, { outfit: 'soldier', hat: 'shako', color: C, dir: 1, pose: pose({ crouch: 1, nua: 1.3 + row * 0.5, nfa: 0.2 - row * 0.2, lean: -0.15 - row * 0.15 }), rim });
  const stand = ifL ? smooth(clamp((t - ifL.start + 0.5) / 0.6)) * (1 - smooth(clamp((t - ifL.end - 0.6) / 0.8))) : 0;
  figure(ctx, 20, 20, 240, { who: 'edmond', outfit: 'sailor', color: C, dir: 1, pose: pose({ crouch: 1 - stand * 0.7, nua: 0.4 + stand * 1.2, nfa: 0.1, head: -0.05 - stand * 0.1, lean: 0.1 * stand }), rim });
  figure(ctx, 150, 20, 236, { outfit: 'soldier', hat: 'shako', color: C, dir: -1, pose: pose({ crouch: 1, nua: 0.3, nfa: 0.4, head: S.talk('GENDARME') * 0.08 }), prop: 'musket', rim });
  figure(ctx, 270, 20, 236, { outfit: 'soldier', hat: 'shako', color: C, dir: -1, pose: pose({ crouch: 1, nua: 0.3, nfa: 0.4 }), prop: 'musket', rim });
  // hull over their legs, and the oars
  ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(-380, -40); ctx.lineTo(400, -50); ctx.quadraticCurveTo(360, 30, 260, 40); ctx.lineTo(-300, 40); ctx.quadraticCurveTo(-370, 20, -380, -40); ctx.fill();
  ctx.strokeStyle = C; ctx.lineWidth = 7;
  [-250, -120].forEach((ox) => { const a = 2.5 + row * 0.35; ctx.beginPath(); ctx.moveTo(ox + 30, -60); ctx.lineTo(ox + 30 + Math.cos(a) * 260, -60 + Math.sin(a) * 30 + 120); ctx.stroke(); });
  ctx.restore();
  waveBand(ctx, t, by + 30, 10, 120, 1.1, 'rgba(3,8,14,0.95)', 1);
  ctx.restore();
};

// ------------------------------------------------------------ the gates close
SCENES.gate = (ctx, S) => {
  const t = S.t;
  fillAll(ctx, '#020203');
  const close = E.in(clamp((t - 0.6) / 2.0));
  const shut = t >= 2.6;
  ctx.save();
  if (shut) shake(ctx, S, 16, 2.6, 0.7);
  // the doorway: moonlit sky and sea outside
  const dx = 760, dw = 400, dy = 230, dh = 700;
  ctx.save(); ctx.beginPath(); archPath(ctx, dx + dw / 2, dy, dw, dh); ctx.clip();
  vgrad(ctx, [[0, '#0c1830'], [1, '#3a5578']], dy, dy + dh * 0.7);
  moon(ctx, dx + 300, dy + 160, 34);
  sea(ctx, t, dy + dh * 0.68, { top: '#2a4466', bot: '#0a1422', light: { x: dx + 300, color: '#e6ecf8', a: 0.7, width: 50 } });
  ctx.restore();
  // Edmond and the guards walk in from the light
  const wk = clamp(t / 2.0);
  const px = lerp(880, 1360, wk);
  [-120, 0, 120].forEach((o, i) => figure(ctx, px + o, dy + dh + 10, 330, { who: i === 1 ? 'edmond' : null, outfit: i === 1 ? 'sailor' : 'soldier', hat: i === 1 ? 'none' : 'shako', color: '#030304', dir: 1, t, pose: walkPose(t * 6 + i, 0.8), prop: i === 1 ? null : 'musket' }));
  // the two door leaves, swinging shut toward the middle
  const leafW = dw / 2 * close;
  ctx.fillStyle = '#0d0a08';
  ctx.fillRect(dx, dy - 10, leafW, dh + 20); ctx.fillRect(dx + dw - leafW, dy - 10, leafW, dh + 20);
  ctx.fillStyle = 'rgba(150,140,120,0.35)';
  for (let r = 0; r < 9; r++) for (let c = 0; c < 3; c++) {
    const y = dy + 40 + r * 75; ctx.beginPath(); ctx.arc(dx + leafW - 30 - c * 50, y, 5, 0, TAU); ctx.arc(dx + dw - leafW + 30 + c * 50, y, 5, 0, TAU); ctx.fill();
  }
  // stone around the arch
  ctx.fillStyle = '#060504'; ctx.beginPath(); ctx.rect(0, 0, W, H); archPath(ctx, dx + dw / 2, dy, dw, dh); ctx.fill('evenodd');
  // light spilling on the floor, narrowing
  const gap = dw * (1 - close);
  if (gap > 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(170,190,230,0.12)'; ctx.beginPath(); ctx.moveTo(dx + dw / 2 - gap / 2, dy + dh); ctx.lineTo(dx + dw / 2 + gap / 2, dy + dh); ctx.lineTo(dx + dw / 2 + gap * 1.6, H); ctx.lineTo(dx + dw / 2 - gap * 1.6, H); ctx.fill(); ctx.restore(); }
  ctx.restore();
  if (shut) { const k = clamp((t - 2.6) / 1.1); dust(ctx, t, 17, 60, [600, 200, 700, 800], '#b8a890', 0.4 * (1 - k), 2.5); }
};

// ------------------------------------------------------------ Napoleon returns; the prison register
SCENES.register = (ctx, S) => {
  const t = S.t;
  const fileL = S.L('file');
  const tBook = 5.4;
  beats(ctx, S, [
    [0, (g, lt) => {
      radial(g, 960, 520, 1300, [[0, '#5a4a36'], [1, '#120d08']]);
      paperTex(g, 0.08);
      g.save(); camKeys(g, lt, [[0, 1.0, 960, 540], [6, 1.12, 960, 520]]);
      g.translate(960, 540); g.rotate(-0.02);
      g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 40; g.drawImage(parchment('broadside', 900, 980, 3, { base: '#e9dcbc' }), -450, -490); g.shadowColor = 'transparent';
      text(g, 'PROCLAMATION', 0, -380, { fam: 'IM Fell English SC', size: 64, color: '#1d150d' });
      g.fillStyle = '#1d150d'; g.fillRect(-360, -350, 720, 4);
      // eagle silhouette
      g.save(); g.translate(0, -200); g.fillStyle = '#1d150d';
      g.beginPath(); g.moveTo(0, -80); g.quadraticCurveTo(30, -70, 24, -40); g.lineTo(140, -90); g.quadraticCurveTo(110, -20, 40, 0); g.lineTo(60, 70); g.lineTo(0, 40); g.lineTo(-60, 70); g.lineTo(-40, 0); g.quadraticCurveTo(-110, -20, -140, -90); g.lineTo(-24, -40); g.quadraticCurveTo(-30, -70, 0, -80); g.fill();
      g.restore();
      text(g, 'THE EMPEROR HAS LANDED', 0, 0, { fam: 'IM Fell English SC', size: 58, color: '#1d150d' });
      text(g, 'at Golfe-Juan, the first of March, 1815', 0, 60, { fam: 'IM Fell English', style: 'italic', size: 38, color: '#3a2a1a' });
      g.fillStyle = 'rgba(40,30,20,0.4)'; for (let i = 0; i < 9; i++) g.fillRect(-330, 130 + i * 34, 660 - (i % 3) * 60, 8);
      g.restore();
    }],
    [tBook, (g, lt) => {
      // the register of the Chateau d'If
      radial(g, 960, 480, 1200, [[0, '#4d3a26'], [1, '#0b0805']]);
      const closeK = E.inOut(clamp((S.t - (S.dur - 0.9)) / 0.7));
      g.save(); camKeys(g, S.t, [[tBook, 1.0, 960, 560], [fileL ? fileL.start : 11, 1.15, 1180, 560], [S.dur, 1.22, 1180, 560]]);
      g.translate(960, 560);
      g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 50; g.fillStyle = '#2a170c'; g.fillRect(-760, -420, 1520, 860); g.shadowColor = 'transparent';
      // left page
      g.drawImage(parchment('regL', 720, 820, 8, { ruled: [150, 56] }), -740, -410);
      text(g, 'CHÂTEAU D’IF', -380, -330, { fam: 'IM Fell English SC', size: 40, color: '#2a1d12' });
      text(g, 'Register of Prisoners, 1815', -380, -285, { fam: 'IM Fell English', style: 'italic', size: 30, color: '#3a2a1a' });
      const r = mulberry32(14); g.fillStyle = 'rgba(40,28,16,0.55)';
      for (let i = 0; i < 9; i++) { g.fillRect(-700, -200 + i * 56, 60, 6); g.fillRect(-610, -200 + i * 56, 200 + r() * 200, 6); }
      // right page: the new entry
      if (closeK < 0.5) {
        g.drawImage(parchment('regR', 720, 820, 9, { ruled: [150, 56] }), 20, -410);
        handwrite(g, ['Nº 34', 'Edmond Dantès'], 70, -300, 64, clamp(lt / 1.5), { size: 56, fam: 'La Belle Aurore', color: '#1e140b' });
        if (fileL) {
          const p = clamp((S.t - fileL.start) / (fileL.dur * 0.95));
          handwrite(g, ['An inveterate Bonapartist;', 'took an active part in the', 'return from Elba. To be kept', 'in complete solitary confine-', 'ment, and strictly watched', 'and guarded.'], 70, -150, 60, p, { size: 46, fam: 'La Belle Aurore', color: '#1e140b' });
          if (p >= 1) text(g, '— de Villefort', 560, 300, { fam: 'La Belle Aurore', size: 44, color: '#1e140b', align: 'right' });
        }
      }
      // the cover swinging shut over the right page
      if (closeK > 0) {
        const sx = Math.cos(closeK * Math.PI);
        g.save(); g.scale(sx, 1); g.fillStyle = sx > 0 ? '#2a170c' : '#3a2010'; g.fillRect(0, -420, 760, 840); if (sx < 0) { g.strokeStyle = PAL.gold; g.lineWidth = 3; g.strokeRect(40, -380, 680, 760); } g.restore();
      }
      g.restore();
    }],
  ], 0.6);
};
