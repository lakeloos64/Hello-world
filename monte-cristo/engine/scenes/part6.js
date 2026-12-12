// ============================================================ Part Six: wait and hope
// The goodbye in Marseille, the night on Monte Cristo, the Count's letter, the white sail, the epilogue.
const C6 = '#0b090c';
Object.assign(PEOPLE, {
  jacopo: { nose: 0.12, hook: 0.05, lip: 0.35, chin: 0.03, hair: 'cap', beard: 'stubble', collar: 'sailor' },
  maquet: { nose: 0.13, hook: 0.05, lip: 0.3, chin: 0.02, hair: 'short', sideburns: 1, collar: 'cravat' },
  picaud: { nose: 0.12, hook: 0.0, lip: 0.35, chin: 0.0, hair: 'short', collar: 'plain' },
  general: { nose: 0.12, hook: -0.1, lip: 0.55, chin: 0.02, hair: 'curly', mustache: 1, collar: 'military', hat: 'bicorne' },
  little_dumas: { nose: 0.06, hook: -0.1, lip: 0.5, chin: -0.03, hair: 'afro', collar: 'plain' },
});

// ------------------------------------------------------------ small helpers
function leafyTree(g, x, base, h, color, seed = 3) {
  // a plane tree: trunk and a round crown
  const r = mulberry32(seed); g.fillStyle = color;
  g.beginPath(); g.moveTo(x - 14, base); g.lineTo(x - 8, base - h * 0.55); g.lineTo(x + 8, base - h * 0.55); g.lineTo(x + 16, base); g.fill();
  for (let i = 0; i < 16; i++) { const a = r() * TAU, d = r() * h * 0.26; g.beginPath(); g.ellipse(x + Math.cos(a) * d * 1.3, base - h * 0.72 + Math.sin(a) * d * 0.8, h * (0.12 + 0.08 * r()), h * (0.09 + 0.06 * r()), 0, 0, TAU); g.fill(); }
}
function littleHouse(g, x, base, s, color, o = {}) {
  // the small house in the Allées de Meilhan where old Dantès lived
  g.save(); g.fillStyle = color;
  g.fillRect(x - 280 * s, base - 400 * s, 560 * s, 400 * s);
  g.beginPath(); g.moveTo(x - 316 * s, base - 396 * s); g.lineTo(x - 240 * s, base - 470 * s); g.lineTo(x + 240 * s, base - 470 * s); g.lineTo(x + 316 * s, base - 396 * s); g.closePath(); g.fill();
  g.fillRect(x + 150 * s, base - 530 * s, 40 * s, 90 * s);
  g.restore();
  const wins = [[-210, -360, 120, 140, o.lit1 || 0], [90, -360, 120, 140, o.lit2 || 0], [-220, -220, 150, 160, o.lit3 || 0]];
  wins.forEach(([wx, wy, ww, wh, L], i) => {
    const X = x + wx * s, Y = base + wy * s, Wd = ww * s, Ht = wh * s;
    g.fillStyle = L > 0 ? rgba(mixc('#2a2026', '#ffcf8a', L)) : '#1c1418';
    g.fillRect(X, Y, Wd, Ht);
    if (L > 0) {
      radial(g, X + Wd / 2, Y + Ht * 0.4, Ht, [[0, '#fff0c8', 0.45 * L], [1, '#000000', 0]], 'lighter');
      if (o.inside) { g.save(); g.beginPath(); g.rect(X, Y, Wd, Ht); g.clip(); o.inside(g, X, Y, Wd, Ht, i); g.restore(); }
    }
    g.fillStyle = color; g.fillRect(X + Wd / 2 - 3 * s, Y, 6 * s, Ht); g.fillRect(X, Y + Ht * 0.45, Wd, 6 * s);
    g.fillRect(X - 8 * s, Y + Ht, Wd + 16 * s, 10 * s);
    if (L > 0) glow(g, X + Wd / 2, Y + Ht / 2, 220 * s, '#ffb860', 0.16 * L);
  });
  g.fillStyle = '#060404'; g.fillRect(x + 40 * s, base - 250 * s, 130 * s, 250 * s);
}
function mcIsland(g, x0, x1, hy, hmax, color, seed = 4) {
  // Monte Cristo seen from the sea: one high rocky hump
  g.fillStyle = color; g.beginPath(); g.moveTo(x0, hy + 4);
  for (let x = x0; x <= x1; x += 8) { const k = (x - x0) / (x1 - x0), env = Math.pow(Math.sin(clamp(k) * Math.PI), 0.65); g.lineTo(x, hy - hmax * env * (0.8 + 0.25 * fbm1(x / 70 + seed, 4))); }
  g.lineTo(x1, hy + 4); g.closePath(); g.fill();
}
function moonPhase(g, x, y, r, ph, a) {
  // ph 0 = new moon, 1 = full
  if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  g.fillStyle = '#ece6d2'; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.fillStyle = '#1a2236'; g.beginPath(); g.arc(x - 2.05 * r * ph, y, r * 1.02, 0, TAU); g.fill();
  g.restore();
  g.save(); g.globalAlpha = a * 0.7; g.strokeStyle = '#8a94aa'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.restore();
}
function grottoHall(g, t, dim = 0) {
  // the Count's rooms under the island: rock vault, Moorish arches, hanging lamps
  radial(g, 960, 420, 1300, [[0, mixc('#6a3a1a', '#3a2418', dim)], [0.55, mixc('#2a140a', '#1a0e0a', dim)], [1, '#070403']]);
  for (let i = 0; i < 3; i++) {
    const ax = 480 + i * 480;
    g.fillStyle = rgba('#1a0c06', 0.9); g.beginPath(); archPath(g, ax, 290, 270, 560); g.fill();
    g.strokeStyle = rgba('#c89a50', 0.35); g.lineWidth = 4; g.beginPath(); archPath(g, ax, 290, 270, 560); g.stroke();
    g.strokeStyle = '#0a0604'; g.lineWidth = 2; g.beginPath(); g.moveTo(ax, 120); g.lineTo(ax, 250); g.stroke();
    g.fillStyle = '#0a0604'; g.beginPath(); g.ellipse(ax, 262, 24, 13, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(ax - 12, 270); g.lineTo(ax, 292); g.lineTo(ax + 12, 270); g.fill();
    const fl = 0.85 + 0.15 * Math.sin(t * 9 + i * 2);
    glow(g, ax, 262, 190, '#ffc070', 0.45 * fl * (1 - 0.5 * dim)); g.fillStyle = '#ffe0a0'; g.beginPath(); g.arc(ax, 258, 5, 0, TAU); g.fill();
  }
  g.fillStyle = '#0a0604'; g.beginPath(); g.moveTo(-20, -20); g.lineTo(W + 20, -20); g.lineTo(W + 20, 130);
  for (let x = W + 20; x >= -20; x -= 20) g.lineTo(x, 110 + 46 * fbm1(x / 160 + 9, 3)); g.closePath(); g.fill();
  g.fillStyle = '#0c0604'; g.fillRect(-20, 900, W + 40, 200);
  g.fillStyle = rgba('#5a1a12', 0.85); g.fillRect(160, 905, 1600, 26); for (let i = 0; i < 40; i++) { g.fillStyle = rgba('#c89a50', 0.5); g.fillRect(172 + i * 40, 914, 16, 8); }
}
function divan(g, x0, x1, y, color = '#140806') {
  g.fillStyle = color; g.fillRect(x0, y - 70, x1 - x0, 70); g.fillRect(x0 - 20, y - 150, 40, 150); g.fillRect(x1 - 20, y - 120, 40, 120);
  g.fillStyle = rgba('#6a2016', 0.9); g.beginPath(); g.ellipse(x0 + 60, y - 92, 56, 24, -0.35, 0, TAU); g.fill();
  g.fillStyle = rgba('#c89a50', 0.6); for (let x = x0 + 14; x < x1 - 14; x += 34) g.fillRect(x, y - 14, 16, 4);
}
function goblet(g, x, y, s, a = 1) {
  // a small gold cup, (x, y) is where the hand holds the stem
  g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s, s); g.fillStyle = '#d8b25a';
  g.beginPath(); g.moveTo(-16, -34); g.quadraticCurveTo(-14, -8, 0, -6); g.quadraticCurveTo(14, -8, 16, -34); g.closePath(); g.fill();
  g.fillRect(-2, -8, 4, 16); g.beginPath(); g.ellipse(0, 9, 9, 3, 0, 0, TAU); g.fill();
  g.restore();
  glow(g, x, y - 20 * s, 40 * s, '#ffd890', 0.35 * a);
}

// ------------------------------------------------------------ Mercédès in Marseille; Albert leaves; the goodbye
SCENES.goodbye = (ctx, S) => {
  const t = S.t, bye = S.at('bye') ?? 11.07;
  const alb = wordAt(S, '0', 'Albert'), army = wordAt(S, '0', 'army'), newN = wordAt(S, '0', 'new name');
  const sky = (g, k) => vgrad(g, [[0, mixc('#2e2a48', '#141228', k)], [0.45, mixc('#a8686a', '#4a3a5a', k)], [0.8, mixc('#f0b07a', '#b8746a', k)], [1, mixc('#f8d8a0', '#e0a070', k)]], 0, 905);
  const town = (g, k) => { ridge(g, 5, 830, 130, rgba(mixc('#6a4a60', '#2a2034', k)), { scale: 420 }); buildingRow(g, 3, 880, 40, 150, rgba(mixc('#3a2638', '#1a1220', k)), { wmin: 40, wmax: 100 }); };
  beats(ctx, S, [
    [0, (g) => {
      // the little house where old Dantès lived; Mercédès sews by the window
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [alb - 0.4, 1.16, 760, 620]], true);
      sky(g, 0); sun(g, 1620, 800, 60, '#fff0c8', 0.9); town(g, 0);
      g.fillStyle = '#120a0a'; g.fillRect(-20, 900, W + 40, 200);
      leafyTree(g, 1460, 905, 520, '#140b0b', 5); leafyTree(g, 160, 905, 460, '#140b0b', 8);
      littleHouse(g, 800, 905, 1.0, '#180e0d', { lit3: 1, lit1: 0.4, inside: (h, X, Y, Wd, Ht, i) => {
        if (i !== 2) return;
        figure(h, X + Wd * 0.48, Y + Ht + 96, 310, { who: 'mercedes_old', outfit: 'dress', color: '#140a0a', dir: 1, pose: pose({ sit: 1, head: 0.34 + 0.03 * Math.sin(t * 0.7), lean: 0.14, nua: 0.35, nfa: 1.75 + 0.08 * Math.sin(t * 3.2), fua: 0.3, ffa: 1.85 }), t });
      } });
      g.restore();
    }],
    [alb - 0.4, (g) => {
      // the harbour: Albert, now a soldier, boards the ship for Africa
      g.save(); camKeys(g, t, [[alb - 0.4, 1.0, 960, 540], [bye - 0.6, 1.06, 1040, 560]], true);
      vgrad(g, [[0, '#3a3a5e'], [0.55, '#c0806a'], [1, '#f4c88e']], 0, 742);
      sun(g, 330, 690, 58, '#fff0c8', 0.9);
      sea(g, t, 740, { top: '#c98a6c', bot: '#2a2440', light: { x: 330, color: '#ffe0b0', a: 0.7 } });
      ship(g, 1560, 884, 1.6, t, { dir: -1, color: '#0e0a0e', sails: 'furled', sailColor: '#2a2026' });
      g.fillStyle = '#0c080a'; g.fillRect(-20, 862, W + 40, 240); g.fillRect(300, 838, 26, 26); g.fillRect(560, 838, 26, 26);
      const P0 = [930, 864], P1 = [1250, 800];
      g.strokeStyle = '#0c080a'; g.lineWidth = 12; g.beginPath(); g.moveTo(P0[0], P0[1]); g.lineTo(P1[0], P1[1]); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(P0[0], P0[1] - 46); g.lineTo(P1[0], P1[1] - 46); g.stroke();
      const along = (x) => x < P0[0] ? P0[1] : lerp(P0[1], P1[1], (x - P0[0]) / (P1[0] - P0[0]));
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.2 + i * 0.27) % 1, x = lerp(960, P1[0], k), a = smooth(clamp(k / 0.12)) * (1 - smooth(clamp((k - 0.86) / 0.14)));
        ghost(g, a, (h) => figure(h, x, along(x), 300, { who: 'gendarme', outfit: 'soldier', hat: 'shako', color: '#0c080a', dir: 1, pose: walkPose(t * 4 + i * 1.3, 0.5), prop: 'musket', t }));
      }
      const turnK = fadeIn(t, army + 0.5, 0.6), up = clamp((t - army - 1.1) / 3.4), wave = win(t, alb - 0.1, army + 0.5, 0.4, 0.4);
      const ax = lerp(760, 1190, E.inOut(up));
      turnFig(g, turnK, (h, dir) => figure(h, ax, along(ax), 360, { who: 'albert', outfit: 'soldier', hat: 'shako', color: '#0c080a', dir: -dir, pose: up > 0 && up < 1 ? walkPose(t * 4.2, 0.55) : pose({ head: -0.1 * wave, nua: 0.15 + 2.3 * wave, nfa: 0.2 + 0.3 * wave }), rim: { dx: -2, dy: -1, color: '#ffd8a0', a: 0.4 }, t }));
      g.restore();
      // his enlistment paper: the family name is struck out
      const ca = fadeIn(t, army - 0.2, 0.6) * (1 - fadeIn(t, bye - 1.2, 0.5));
      if (ca > 0) {
        g.save(); g.globalAlpha = ca; g.translate(130, 120); g.rotate(-0.035);
        g.drawImage(parchment('enlist6', 580, 240, 41, { base: '#eadfc4' }), 0, 0);
        text(g, 'ARMÉE D’AFRIQUE', 290, 54, { fam: 'Cinzel', size: 26, ls: 6, color: '#3a2a1a', alpha: ca });
        text(g, 'Engagé volontaire, 1838', 290, 94, { size: 28, style: 'italic', color: '#4a3a28', alpha: ca });
        g.font = font(50, 'La Belle Aurore'); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        const n1 = 'Albert ', n2 = 'de Morcerf', w1 = g.measureText(n1).width, w2 = g.measureText(n2).width, x0 = 290 - (w1 + w2) / 2;
        g.globalAlpha = ca; g.fillStyle = '#22160c'; g.fillText(n1 + n2, x0, 182);
        const st = clamp((t - newN + 0.1) / 0.5);
        if (st > 0) { g.strokeStyle = '#1a0e08'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 + w1 - 6, 166); g.lineTo(x0 + w1 - 6 + (w2 + 12) * st, 160); g.stroke(); }
        g.restore();
      }
    }],
    [bye - 0.6, (g) => {
      // at the gate, at dusk: their hands meet, then he goes
      g.save(); camKeys(g, t, [[bye - 0.6, 1.0, 960, 540], [S.dur, 1.08, 930, 560]], true);
      sky(g, 1); town(g, 1);
      g.fillStyle = '#0c0708'; g.fillRect(-20, 900, W + 40, 200);
      littleHouse(g, 380, 905, 0.85, '#100a0c', { lit3: 0.9, lit1: 0.35 });
      g.fillStyle = '#0c0708'; g.fillRect(-20, 780, 720, 125); g.fillRect(694, 700, 30, 205); g.beginPath(); g.arc(709, 700, 20, 0, TAU); g.fill();
      leafyTree(g, 1600, 905, 560, '#0c0708', 11);
      const reach = win(t, bye + 0.5, bye + 2.6, 0.7, 0.7), tk = fadeIn(t, bye + 2.9, 0.6), go = Math.max(0, t - bye - 3.3);
      const M = [990, 692], mx = 850, cx = 1130 + go * 115;
      const PMi = pose({ head: 0.05 }); armsTo(mx, 905, 420, PMi, 1, M, null);
      const PM = mixPose(pose({ head: 0.12, nua: 0.2, nfa: 0.55 }), PMi, reach); PM.head += 0.3 * tk;
      figure(g, mx, 905, 420, { who: 'mercedes_old', outfit: 'dress', color: '#0a0608', dir: 1, pose: PM, rim: { dx: 2, dy: -1, color: '#ffb890', a: 0.45 }, t });
      const PCi = pose({ head: 0.06, lean: 0.04 }); armsTo(1130, 905, 445, PCi, -1, M, null);
      const PC = go > 0 ? walkPose(t * 3.4, 0.45) : mixPose(pose({ head: 0.1, nua: 0.1, nfa: 0.3 }), PCi, reach);
      turnFig(g, tk, (h, dir) => figure(h, cx, 905, 445, { who: 'count', outfit: 'coat', color: '#0a0608', dir: -dir, pose: PC, rim: { dx: -2, dy: -1, color: '#ffb890', a: 0.4 }, t }));
      g.fillStyle = rgba('#0a0a1a', 0.3 * clamp((t - bye - 2) / 3)); g.fillRect(-20, -20, W + 40, H + 40);
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.45);
};

// ------------------------------------------------------------ 5 October: Maximilien on Monte Cristo
SCENES.islandNight = (ctx, S) => {
  const t = S.t, dr = S.at('drink') ?? 11.05;
  const waited = wordAt(S, '0', 'waited'), asked = wordAt(S, '0', 'asked'), die = wordAt(S, '0', 'die.');
  const gives = wordAt(S, 'drink', 'gives'), poisonW = wordAt(S, 'drink', 'poison.'), drifts = wordAt(S, 'drink', 'drifts'), sees = wordAt(S, 'drink', 'sees'), alive = wordAt(S, 'drink', 'alive.');
  const night = (g, hy) => { vgrad(g, [[0, '#03050c'], [0.6, '#0c1830'], [1, '#1e3354']], 0, hy + 2); stars(g, 31, 220, t, hy - 30, 0.9); };
  beats(ctx, S, [
    [0, (g) => {
      // a boat comes in under the moon
      const hy = 640;
      g.save(); camKeys(g, t, [[0, 1.08, 820, 560], [waited, 1.0, 960, 540]], true);
      night(g, hy); glow(g, 1480, 190, 320, '#c8d8ff', 0.15); moon(g, 1480, 190, 46, 0.95);
      mcIsland(g, 700, 2000, hy, 330, '#04060b', 4);
      glow(g, 1210, hy - 26, 70, '#ffc070', 0.6); g.fillStyle = '#ffd890'; g.fillRect(1206, hy - 32, 8, 10);
      sea(g, t, hy, { top: '#1b3350', bot: '#040a14', light: { x: 1480, color: '#f3efd9', a: 0.8 } });
      const bx = lerp(260, 900, E.out(clamp(t / 7.5))), by = hy + 160, bob = Math.sin(t * 1.6) * 3 * 0.9, row = Math.sin(t * 2.6);
      figure(g, bx - 70, by + bob - 4, 170, { who: 'jacopo', outfit: 'sailor', color: '#03040a', dir: 1, pose: pose({ sit: 1, lean: 0.25 + 0.15 * row, nua: 1.2 + 0.35 * row, nfa: 0.2 }), t });
      figure(g, bx + 50, by + bob - 4, 175, { who: 'maximilien', outfit: 'soldier', color: '#03040a', dir: 1, pose: pose({ sit: 1, head: 0.45, lean: 0.15, nua: 0.4, nfa: 1.4 }), t });
      g.strokeStyle = '#03040a'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx - 40, by + bob - 64); g.lineTo(bx - 150 - 30 * row, by + bob + 24); g.stroke();
      rowboat(g, bx, by, 0.9, t, { dir: 1, color: '#03040a' });
      glow(g, bx + 112, by + bob - 46, 80, '#ffc070', 0.55); g.fillStyle = '#ffe0a0'; g.fillRect(bx + 108, by + bob - 52, 8, 10);
      g.restore();
    }],
    [waited - 0.5, (g) => {
      // the month is over; the Count waits at the mouth of the grotto
      g.save(); camKeys(g, t, [[waited - 0.5, 1.0, 960, 540], [dr - 0.5, 1.08, 1080, 580]], true);
      night(g, 900); moon(g, 330, 170, 40, 0.9);
      const mr = win(t, waited - 0.2, die - 0.1, 0.4, 0.6), fillK = clamp((t - waited + 0.1) / Math.max(1.0, asked - waited + 0.8));
      for (let i = 0; i < 7; i++) moonPhase(g, 560 + i * 84, 150, 26, i / 6, mr * clamp(fillK * 7 - i));
      g.fillStyle = '#05070c'; g.beginPath(); g.moveTo(1060, 960);
      for (let y = 960; y >= 100; y -= 12) g.lineTo(1080 + 60 * fbm1(y / 80 + 2, 3) + (960 - y) * 0.14, y);
      g.lineTo(W + 20, 80); g.lineTo(W + 20, 960); g.closePath(); g.fill();
      g.save(); g.beginPath(); g.moveTo(1330, 905); g.quadraticCurveTo(1318, 610, 1455, 560); g.quadraticCurveTo(1596, 600, 1584, 905); g.closePath();
      const cg = g.createRadialGradient(1455, 760, 10, 1455, 760, 280); cg.addColorStop(0, '#ffe0a0'); cg.addColorStop(0.5, '#e08a3a'); cg.addColorStop(1, '#5a2a10');
      g.fillStyle = cg; g.fill(); g.restore();
      glow(g, 1455, 760, 460, '#ffb060', 0.3);
      g.fillStyle = '#04050a'; g.fillRect(-20, 900, W + 40, 200);
      for (const [x, y, rx, ry, sd] of [[120, 905, 140, 50, 3], [560, 910, 90, 30, 4], [980, 905, 120, 40, 6]]) { g.fillStyle = '#060810'; rockBlob(g, x, y, rx, ry, sd); g.fill(); }
      figure(g, 1455, 905, 440, { who: 'count', outfit: 'cloak', color: '#050304', dir: -1, pose: pose({ head: 0.05, nua: 0.12, nfa: 0.25 }), rim: { dx: -2, dy: -1, color: '#ffd8a0', a: 0.7 }, t });
      const wk = clamp((t - waited + 0.3) / 5.5), mx = lerp(260, 1150, E.inOut(wk));
      figure(g, mx, 905, 420, { who: 'maximilien', outfit: 'soldier', color: '#04050a', dir: 1, pose: wk < 1 ? mixPose(walkPose(t * 3.0, 0.4), pose({ head: 0.45, lean: 0.12 }), 0.55) : pose({ head: 0.5, lean: 0.1, nua: 0.1, nfa: 0.2 }), rim: { dx: 2, dy: -1, color: '#9ab0d8', a: 0.4 }, t });
      g.restore();
    }],
    [dr - 0.5, (g) => {
      // the cup
      g.save(); camKeys(g, t, [[dr - 0.5, 1.0, 960, 540], [drifts - 0.5, 1.1, 960, 560]], true);
      grottoHall(g, t, 0); divan(g, 1300, 1780, 905);
      const give = E.inOut(clamp((t - gives + 0.5) / 0.9)), take = clamp((t - gives - 0.4) / 0.6), held = take >= 0.5;
      const ret = E.inOut(clamp((t - gives - 0.9) / 0.8)), lift = E.inOut(clamp((t - poisonW + 0.3) / 0.8));
      const M = [960, 660], restC = [1080, 700], restM = [850, 700], mouth = [878, 528];
      const PC = pose({ head: 0.12 }), PX = pose({ head: 0.3 - 0.55 * lift });
      armsTo(1150, 905, 450, PC, -1, held ? [lerp(M[0], restC[0], ret), lerp(M[1], restC[1], ret)] : [lerp(restC[0], M[0], give), lerp(restC[1], M[1], give)], null);
      armsTo(800, 905, 430, PX, 1, lift > 0 ? [lerp(M[0], mouth[0], lift), lerp(M[1], mouth[1], lift)] : [lerp(restM[0], M[0], E.inOut(take)), lerp(restM[1], M[1], E.inOut(take))], null);
      const c = figure(g, 1150, 905, 450, { who: 'count', outfit: 'robe', color: '#0c0604', dir: -1, pose: PC, rim: { dx: -2, dy: -1, color: '#ffc070', a: 0.55 }, t });
      const m = figure(g, 800, 905, 430, { who: 'maximilien', outfit: 'soldier', color: '#0c0604', dir: 1, pose: PX, rim: { dx: 2, dy: -1, color: '#ffc070', a: 0.45 }, t });
      const hp = held ? m.nearHand : c.nearHand;
      goblet(g, hp[0], hp[1] + 4, 1.0);
      g.restore();
    }],
    [drifts - 0.5, (g) => {
      // he falls asleep; Valentine is beside him
      g.save(); camKeys(g, t, [[drifts - 0.5, 1.05, 1180, 600], [S.dur, 1.18, 1230, 630]], true);
      g.save(); g.filter = 'blur(3px)'; grottoHall(g, t, 0.6); g.restore();
      divan(g, 1250, 1800, 905, '#1e0e0a');
      lying(g, 1700, 812, 400, { who: 'maximilien', outfit: 'soldier', color: '#0a0606', pose: pose({ head: -0.15 }), rim: { dx: 2, dy: -2, color: '#ffc880', a: 0.55 }, t }, -1);
      g.fillStyle = rgba('#2a1a10', 0.22); g.fillRect(-20, -20, W + 40, H + 40);
      const va = fadeIn(t, sees - 0.4, 1.6), burst = win(t, alive - 0.4, alive + 1.2, 0.3, 0.8);
      glow(g, 1200, 720, 480, '#fff0d0', 0.3 * va + 0.25 * burst);
      // she kneels at the head of the divan, one hand on his brow
      const PV = pose({ kneel: 1, head: 0.5, lean: 0.28, fua: 0.25, ffa: 1.0 }); armsTo(1200, 905, 340, PV, 1, [1322, 786], null);
      ghost(g, va, (h) => figure(h, 1200, 905, 340, { who: 'valentine', outfit: 'dress', color: '#24160f', dir: 1, pose: PV, rim: { dx: 2, dy: -2, color: '#fff4d8', a: 0.9 }, t }));
      sparkles(g, t, 33, 18, [1000, 440, 460, 460], Math.min(1, 0.6 * va + burst), '#fff6d0', 12);
      g.restore();
    }],
  ], 0.6);
  vignette(ctx, 0.5);
};

// draw a scene once into a spare canvas, then lay it down with a single blur pass
// (a blur filter on the target itself would blur every small shape separately, which is very slow)
let BLUR6 = null;
function blurredInto(g, px, under, draw) {
  if (!BLUR6) { BLUR6 = document.createElement('canvas'); BLUR6.width = W; BLUR6.height = H; }
  const b = BLUR6.getContext('2d');
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; b.filter = 'none'; b.clearRect(0, 0, W, H);
  b.save(); draw(b); b.restore();
  g.save(); g.fillStyle = under; g.fillRect(-20, -20, W + 40, H + 40);
  g.filter = `blur(${px}px)`; g.drawImage(BLUR6, -3 * px, -3 * px, W + 6 * px, H + 6 * px); g.restore();
}

// ------------------------------------------------------------ the letter, then the white sail
SCENES.finale = (ctx, S) => {
  if (S.P.phase === 'sail') return finaleSail(ctx, S);
  const t = S.t, l1 = S.at('l1') ?? 7.08, l1e = S.end('l1') ?? 20.84, l2 = S.at('l2') ?? 21.84, l2e = S.end('l2') ?? 36.65;
  const jac = wordAt(S, '0', 'Jacopo'), hands = wordAt(S, '0', 'hands'), waitW = wordAt(S, 'l2', 'Wait,');
  const textA = (S.L('l1') || {}).text || '', textB = (S.L('l2') || {}).text || '';
  beats(ctx, S, [
    [0, (g) => {
      // morning: the Count is gone; Jacopo brings them a letter
      const hy = 620;
      g.save(); camKeys(g, t, [[0, 1.1, 640, 600], [jac, 1.0, 960, 540]], true);
      vgrad(g, [[0, '#4a5a8a'], [0.55, '#e0a090'], [1, '#ffd8a8']], 0, hy + 2);
      glow(g, 1500, hy - 70, 520, '#ffd8a0', 0.3); sun(g, 1500, hy - 70, 50, '#fff0c8', 0.9);
      sea(g, t, hy, { top: '#b0a0b0', bot: '#2a3050', light: { x: 1500, color: '#ffe8c8', a: 0.75 } });
      g.fillStyle = '#1a1214'; g.beginPath(); g.moveTo(-20, 960);
      for (let y = 960; y >= 60; y -= 12) g.lineTo(470 + 50 * fbm1(y / 90 + 5, 3) - (960 - y) * 0.1, y);
      g.lineTo(-20, 40); g.closePath(); g.fill();
      g.fillStyle = '#060406'; g.beginPath(); g.moveTo(150, 905); g.quadraticCurveTo(150, 620, 260, 590); g.quadraticCurveTo(370, 620, 370, 905); g.closePath(); g.fill();
      g.fillStyle = '#140e10'; g.beginPath(); g.moveTo(-20, 1100); g.lineTo(-20, 900); for (let x = -20; x <= W + 20; x += 20) g.lineTo(x, 902 + 12 * fbm1(x / 120 + 4, 3)); g.lineTo(W + 20, 1100); g.closePath(); g.fill();
      const out = E.out(clamp(t / 2.6)), vx = lerp(250, 600, out), mx = lerp(300, 770, out);
      const jw = clamp((t - jac + 0.8) / 2.2), jx = lerp(2050, 1070, E.out(jw));
      const M = [925, 690], hand = clamp((t - hands + 0.9) / 0.9), held = t > hands - 0.1, readK = fadeIn(t, hands + 0.4, 0.8);
      const PJi = pose({ head: 0.08 }); armsTo(jx, 905, 420, PJi, -1, M, null);
      const PJ = jw < 1 ? walkPose(t * 3.8, 0.5) : mixPose(pose({ head: 0.08, nua: 0.1, nfa: 0.3 }), PJi, held ? 1 - fadeIn(t, hands + 0.2, 0.7) : fadeIn(t, jac + 1.3, 0.6));
      const PM = out < 1 ? walkPose(t * 3.6, 0.45) : pose({ head: 0.05 });
      if (out >= 1) armsTo(mx, 905, 430, PM, 1, held ? [lerp(M[0], 850, readK), lerp(M[1], 600, readK)] : [lerp(830, M[0], hand), lerp(720, M[1], hand)], null);
      if (held && readK > 0) PM.head = 0.05 + 0.3 * readK;
      figure(g, vx, 905, 400, { who: 'valentine', outfit: 'dress', color: '#120a0c', dir: 1, pose: out < 1 ? walkPose(t * 3.6 + 1, 0.4) : pose({ head: 0.1 + 0.2 * readK, nua: 0.25, nfa: 0.8 }), rim: { dx: 2, dy: -1, color: '#ffd0a0', a: 0.5 }, t });
      figure(g, mx, 905, 430, { who: 'maximilien', outfit: 'soldier', color: '#120a0c', dir: 1, pose: PM, prop: held ? 'letter' : null, letterColor: '#f4ead2', rim: { dx: 2, dy: -1, color: '#ffd0a0', a: 0.5 }, t });
      figure(g, jx, 905, 420, { who: 'jacopo', outfit: 'sailor', color: '#120a0c', dir: -1, pose: PJ, prop: held ? null : 'letter', letterColor: '#f4ead2', rim: { dx: -2, dy: -1, color: '#ffd0a0', a: 0.5 }, t });
      g.restore();
    }],
    [l1 - 0.8, (g) => {
      // the letter itself
      blurredInto(g, 10, '#3a3040', (b) => seaScene(b, S, 'dawn', { hy: 560 }));
      g.fillStyle = rgba('#0a0610', 0.35); g.fillRect(0, 0, W, H);
      g.save(); camKeys(g, t, [[l1 - 0.8, 1.0, 960, 540], [l2e, 1.045, 960, 560]], false);
      g.translate(960, 540); g.rotate(-0.012);
      const pw = 1400, ph = 760;
      g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 40; g.shadowOffsetY = 16;
      g.drawImage(parchment('cletter6', pw, ph, 77, { base: '#efe4c8' }), -pw / 2, -ph / 2); g.restore();
      const fo = { size: 42, fam: 'IM Fell English', style: 'italic' };
      const A = wrapLines(g, textA, pw - 230, fo), B = wrapLines(g, textB, pw - 230, fo);
      const lh = 58, x0 = -pw / 2 + 115, yA = -ph / 2 + 120, yB = yA + A.length * lh + 30;
      handwrite(g, A, x0, yA, lh, clamp((t - l1 + 0.2) / Math.max(1, l1e - l1 - 0.3)), Object.assign({ color: '#2a1a0e', alpha: 0.95 }, fo));
      handwrite(g, B, x0, yB, lh, clamp((t - l2 + 0.2) / Math.max(1, l2e - l2 - 0.5)), Object.assign({ color: '#2a1a0e', alpha: 0.95 }, fo));
      const wg = fadeIn(t, waitW - 0.1, 0.9);
      if (wg > 0 && B.length) {
        const last = B[B.length - 1], idx = last.indexOf('Wait');
        if (idx >= 0) {
          g.save(); g.font = font(42, 'IM Fell English', 400, 'italic'); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
          const xw = x0 + g.measureText(last.slice(0, idx)).width;
          g.shadowColor = 'rgba(255,190,90,0.95)'; g.shadowBlur = 26 * wg; g.globalAlpha = wg; g.fillStyle = '#6a3a08';
          g.fillText(last.slice(idx), xw, yB + (B.length - 1) * lh); g.restore();
        }
      }
      const sg = fadeIn(t, l2e - 1.0, 0.8);
      if (sg > 0) {
        const ys = yB + B.length * lh + 26;
        text(g, 'Your friend,', pw / 2 - 120, ys, { fam: 'IM Fell English', style: 'italic', size: 34, align: 'right', color: '#3a2a1a', alpha: sg });
        text(g, 'Edmond Dantès, Count of Monte Cristo', pw / 2 - 120, ys + 56, { fam: 'Pinyon Script', size: 44, align: 'right', color: '#2a1a0e', alpha: sg });
      }
      g.restore();
      vignette(g, 0.45);
    }],
  ], 0.7);
};

function finaleSail(ctx, S) {
  const t = S.t, gone = S.at('gone') ?? 10.48, wt = S.at('wait') ?? 14.01, hy = 600;
  const cnt = wordAt(S, '0', 'Count'), loved = wordAt(S, '0', 'loved'), father = wordAt(S, 'gone', 'father.'), waitW = wordAt(S, 'wait', 'Wait,');
  const dawn = (g, rise) => {
    vgrad(g, [[0, '#3a3e6a'], [0.45, '#b07a8a'], [0.8, '#f0b08a'], [1, '#ffe0b0']], 0, hy + 2);
    const sy = hy - 8 - 70 * rise;
    glow(g, 1500, sy, 760, '#ffd8a0', 0.35 + 0.2 * rise); sun(g, 1500, sy, 54, '#fff4d0', 0.95);
    clouds(g, 77, t, { n: 5, y0: 80, y1: 380, color: '#ffd0c0', alpha: 0.35, speed: 5, w: 760 });
    sea(g, t, hy, { top: '#c8a0a0', bot: '#1e2442', light: { x: 1500, color: '#ffe8c8', a: 0.85 } });
  };
  const rocks = (g) => {
    g.fillStyle = '#120c12'; g.beginPath(); g.moveTo(-20, 1100); g.lineTo(-20, 760);
    for (let x = -20; x <= 1100; x += 16) g.lineTo(x, 790 + 60 * smooth(clamp((x - 300) / 800)) + 22 * fbm1(x / 90 + 2, 3) + (x > 900 ? (x - 900) * 0.9 : 0));
    g.lineTo(1100, 1100); g.closePath(); g.fill();
  };
  const sail = (g, x, s, a = 1) => { if (a > 0) ghost(g, a, (h) => tartane(h, x, hy + 4, s, t, { dir: 1, color: '#1a1420', sailColor: '#fbf4e6' })); };
  const sailX = lerp(1080, 1480, clamp(t / S.dur));
  beats(ctx, S, [
    [0, (g) => {
      // far out, a white sail; the two on the rocks
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [cnt - 0.5, 1.14, 1150, 560]], true);
      dawn(g, 0.1 * t / S.dur); sail(g, sailX, 0.24);
      rocks(g);
      figure(g, 330, 800, 170, { who: 'valentine', outfit: 'dress', color: '#120c12', dir: 1, pose: pose({ head: -0.05 }), t });
      figure(g, 390, 800, 182, { who: 'maximilien', outfit: 'soldier', color: '#120c12', dir: 1, pose: pose({ head: -0.05 }), t });
      g.restore();
    }],
    [cnt - 0.5, (g) => {
      // on board: the Count and Haydée look back at the island
      const rock = Math.sin(t * 0.9) * 0.012;
      vgrad(g, [[0, '#4a4a78'], [0.5, '#c08a90'], [1, '#ffd8b0']], 0, 642);
      glow(g, 1900, 520, 700, '#ffd8a0', 0.4);
      g.save(); g.translate(960, 900); g.rotate(rock); g.translate(-960, -900);
      sea(g, t, 640, { top: '#c8a0a8', bot: '#2a2a48', light: { x: 1800, color: '#ffe8c8', a: 0.6 } });
      mcIsland(g, 60, 640, 640, 110, '#4a3448', 7);
      const sg = g.createLinearGradient(820, 0, 1560, 760); sg.addColorStop(0, '#fffaf2'); sg.addColorStop(1, '#e6d2c4');
      g.fillStyle = sg; g.beginPath(); g.moveTo(820, -40); g.lineTo(1560, 70); g.lineTo(1560, 760); g.quadraticCurveTo(1230 + 30 * Math.sin(t * 1.3), 430, 820, -40); g.closePath(); g.fill();
      g.strokeStyle = '#1e1620'; g.lineWidth = 10; g.beginPath(); g.moveTo(760, -60); g.lineTo(1620, 80); g.stroke();
      g.lineWidth = 18; g.beginPath(); g.moveTo(1560, -40); g.lineTo(1560, 920); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.moveTo(1560, 120); g.lineTo(1880, 880); g.moveTo(1560, 200); g.lineTo(1240, 880); g.stroke();
      g.fillStyle = '#1e1620'; g.fillRect(-20, 770, W + 40, 14); for (let x = 20; x < W; x += 70) g.fillRect(x, 784, 10, 120);
      g.fillStyle = '#140e16'; g.fillRect(-20, 900, W + 40, 200);
      const lean = fadeIn(t, loved - 0.3, 1.2);
      const PH = pose({ head: 0.05 + 0.18 * lean, lean: 0.08 * lean });
      armsTo(1060, 905, 430, PH, -1, [lerp(1020, 934, lean), lerp(700, 560, lean)], null);
      figure(g, 880, 905, 480, { who: 'count', outfit: 'cloak', color: '#120c14', dir: -1, pose: pose({ head: 0.04, nua: 0.1, nfa: 0.25 }), rim: { dx: 2, dy: -1, color: '#ffd8b0', a: 0.55 }, t });
      figure(g, 1060, 905, 430, { who: 'haydee', outfit: 'dress', color: '#120c14', dir: -1, pose: PH, rim: { dx: 2, dy: -1, color: '#ffd8b0', a: 0.55 }, t });
      g.restore();
    }],
    [gone - 0.6, (g) => {
      // on the shore: "Gone! Goodbye, my friend. Goodbye, my father."
      g.save(); camKeys(g, t, [[gone - 0.6, 1.0, 960, 540], [wt - 0.4, 1.06, 900, 560]], true);
      dawn(g, 0.3); sail(g, sailX + 60, 0.14);
      rocks(g);
      const wave = win(t, gone - 0.05, father + 0.3, 0.35, 0.8), down = fadeIn(t, father + 0.2, 1.0);
      figure(g, 640, 820, 400, { who: 'valentine', outfit: 'dress', color: '#120c12', dir: 1, pose: pose({ head: 0.05 + 0.15 * down, nua: 0.2, nfa: 0.7 }), rim: { dx: 2, dy: -1, color: '#ffd0a8', a: 0.6 }, t });
      figure(g, 800, 826, 440, { who: 'maximilien', outfit: 'soldier', color: '#120c12', dir: 1, pose: pose({ head: -0.12 * wave + 0.3 * down, nua: 0.15 + 2.35 * wave, nfa: 0.15 + 0.1 * wave }), rim: { dx: 2, dy: -1, color: '#ffd0a8', a: 0.6 }, t });
      g.restore();
    }],
    [wt - 0.4, (g) => {
      // "Wait, and hope." The sail goes into the sunrise
      g.save(); camKeys(g, t, [[wt - 0.4, 1.22, 760, 640], [waitW - 0.4, 1.22, 760, 640], [waitW + 2.4, 1.0, 960, 540]], true);
      const rise = fadeIn(t, waitW - 0.6, 3.0);
      dawn(g, 0.3 + 0.7 * rise); sail(g, sailX + 60, 0.14, 1 - fadeIn(t, waitW + 0.4, 1.8));
      lightRays(g, 1500, hy - 50 - 50 * rise, -Math.PI / 2, Math.PI * 0.95, 900, '#ffe0a8', 0.12 * rise, 9, t);
      rocks(g);
      const hold = fadeIn(t, wt + 0.8, 1.0), M = [722, 650];
      const PV = pose({ head: 0.02 }), PX = pose({ head: 0.0 });
      armsTo(640, 820, 400, PV, 1, [lerp(660, M[0], hold), lerp(650, M[1], hold)], null);
      armsTo(800, 826, 440, PX, 1, null, [lerp(790, M[0], hold), lerp(660, M[1], hold)]);
      figure(g, 640, 820, 400, { who: 'valentine', outfit: 'dress', color: '#120c12', dir: 1, pose: PV, rim: { dx: 2, dy: -1, color: '#ffd8b0', a: 0.6 + 0.3 * rise }, t });
      figure(g, 800, 826, 440, { who: 'maximilien', outfit: 'soldier', color: '#120c12', dir: 1, pose: PX, rim: { dx: 2, dy: -1, color: '#ffd8b0', a: 0.6 + 0.3 * rise }, t });
      g.restore();
    }],
  ], 0.7);
  vignette(ctx, 0.4);
}

// ------------------------------------------------------------ epilogue: where the story came from
SCENES.epilogue = (ctx, S) => (S.P.phase === 'close' ? epilogueClose(ctx, S) : epilogueDumas(ctx, S));

function dumasStudy(g, t) {
  radial(g, 980, 520, 1300, [[0, '#4a3020'], [0.55, '#1c120c'], [1, '#060403']]);
  paperTex(g, 0.05);
  fireplace(g, 200, 905, 300, 330, t, '#0c0806');
  g.fillStyle = '#0c0806'; g.fillRect(1500, 160, 360, 745);
  for (let r = 0; r < 5; r++) { g.fillStyle = '#1e140c'; g.fillRect(1520, 190 + r * 140, 320, 110); const rr = mulberry32(r + 40); for (let x = 1526; x < 1834;) { const bw = 14 + rr() * 16; g.fillStyle = rgba(mixc('#3a2418', '#6a3a22', rr()), 0.9); g.fillRect(x, 200 + r * 140 + rr() * 16, bw - 3, 100 - rr() * 16); x += bw; } }
  g.fillStyle = '#0a0604'; g.fillRect(-20, 905, W + 40, 200);
}
function writingDesk(g, t) {
  g.fillStyle = '#0c0806'; g.fillRect(760, 690, 520, 22); g.fillRect(780, 712, 26, 193); g.fillRect(1234, 712, 26, 193); g.fillRect(790, 712, 460, 70);
  g.fillStyle = '#efe4c8'; g.save(); g.translate(960, 684); g.rotate(-0.08); g.fillRect(-90, -6, 160, 8); g.restore();
  g.fillStyle = '#e4d8bc'; g.fillRect(1120, 676, 110, 14); g.fillRect(1124, 668, 104, 8);
  oilLamp(g, 1080, 690, t, 0.55);
}
function emptyChair(g, x, y, s, color) {
  // an armchair seen from the side, seat to the left; (x, y) is the middle of the chair on the floor
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round';
  g.lineWidth = 11; g.beginPath(); g.moveTo(-70, -120); g.lineTo(-80, 0); g.moveTo(62, -120); g.lineTo(74, 0); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.moveTo(-74, -40); g.lineTo(68, -40); g.stroke();
  g.beginPath(); g.moveTo(-88, -118); g.quadraticCurveTo(-90, -140, -70, -142); g.lineTo(66, -142); g.lineTo(70, -118); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(50, -130); g.lineTo(80, -330); g.quadraticCurveTo(96, -356, 112, -330); g.lineTo(86, -126); g.closePath(); g.fill();
  g.lineWidth = 12; g.beginPath(); g.moveTo(78, -252); g.quadraticCurveTo(0, -258, -66, -248); g.stroke();
  g.beginPath(); g.arc(-70, -240, 10, 0, TAU); g.fill();
  g.lineWidth = 10; g.beginPath(); g.moveTo(-62, -240); g.quadraticCurveTo(-50, -190, -64, -140); g.stroke();
  g.restore();
}
function bicorneHat(g, x, y, s, color) {
  // a general's two-cornered hat lying on its side; (x, y) is the middle of its lower edge
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = color;
  g.beginPath(); g.moveTo(-74, -6); g.quadraticCurveTo(-56, -12, -44, -32); g.quadraticCurveTo(-6, -72, 40, -34); g.quadraticCurveTo(54, -14, 76, -8); g.quadraticCurveTo(0, 4, -74, -6); g.closePath(); g.fill();
  g.strokeStyle = rgba('#ffd8a0', 0.35); g.lineWidth = 2; g.beginPath(); g.moveTo(-6, -52); g.quadraticCurveTo(26, -52, 40, -34); g.quadraticCurveTo(54, -14, 76, -8); g.stroke();
  g.strokeStyle = rgba('#d8b25a', 0.75); g.lineWidth = 2.5; g.beginPath(); g.moveTo(-70, -8); g.quadraticCurveTo(0, -2, 72, -10); g.stroke();
  for (const [r, c] of [[11, '#b02a2a'], [7.5, '#e8e0d0'], [4, '#2a4a9a']]) { g.fillStyle = c; g.beginPath(); g.arc(-8, -38, r, 0, TAU); g.fill(); }
  g.restore();
}
function sabre(g, x0, y0, x1, y1, color) {
  // a sheathed sabre leaning from its tip (x0, y0) up to the guard (x1, y1)
  const L = Math.hypot(x1 - x0, y1 - y0);
  g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0)); g.lineCap = 'round';
  g.strokeStyle = color; g.lineWidth = 11; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, -L * 0.04, L, 0); g.stroke();
  g.strokeStyle = rgba('#d8b25a', 0.8); g.lineWidth = 3;
  for (const f of [0.03, 0.45, 0.82]) { const yy = -L * 0.08 * f * (1 - f) * 2; g.beginPath(); g.moveTo(L * f, yy - 7); g.lineTo(L * f, yy + 7); g.stroke(); }
  g.strokeStyle = '#d8b25a'; g.lineWidth = 4; g.beginPath(); g.moveTo(L, -12); g.lineTo(L, 12); g.stroke();
  g.beginPath(); g.moveTo(L, 10); g.quadraticCurveTo(L + 30, 22, L + 54, 6); g.stroke();
  g.strokeStyle = color; g.lineWidth = 10; g.beginPath(); g.moveTo(L + 2, 0); g.lineTo(L + 52, -2); g.stroke();
  g.fillStyle = '#d8b25a'; g.beginPath(); g.arc(L + 56, -2, 6, 0, TAU); g.fill();
  g.restore();
}
function epilogueDumas(ctx, S) {
  const t = S.t, fa = S.at('father') ?? 19.38;
  const maq = wordAt(S, '0', 'Maquet.'), idea = wordAt(S, '0', 'idea'), shoe = wordAt(S, '0', 'shoemaker'), pic = wordAt(S, '0', 'Picaud.'), y1807 = wordAt(S, '0', '1807,'), prison = wordAt(S, '0', 'prison.'), got = wordAt(S, '0', 'got'), rev = wordAt(S, '0', 'revenge.');
  const general = wordAt(S, 'father', 'general'), italian = wordAt(S, 'father', 'Italian'), home = wordAt(S, 'father', 'home'), three = wordAt(S, 'father', 'three.');
  beats(ctx, S, [
    [0, (g) => {
      // Dumas and Maquet at work
      g.save(); camKeys(g, t, [[0, 1.0, 960, 540], [idea - 0.4, 1.06, 1000, 560]], true);
      dumasStudy(g, t);
      chairSide(g, 700, 905, 1.0, '#0a0604', -1); chairSide(g, 1360, 905, 1.0, '#0a0604', 1);
      const wr = Math.sin(t * 7) * 0.06;
      const d = figure(g, 700, 905, 460, { who: 'dumas', outfit: 'coat', color: '#0c0806', dir: 1, pose: pose({ sit: 1, lean: 0.25, head: 0.35, nua: 0.95 + wr, nfa: 0.75 - wr, fua: 0.7, ffa: 1.1 }), stout: 0.6, rim: { dx: 2, dy: -1, color: '#ffc880', a: 0.5 }, t });
      quill(g, d.nearHand[0] + 4, d.nearHand[1] - 2, 0.42, -0.6, '#0c0806');
      figure(g, 1360, 905, 440, { who: 'maquet', outfit: 'coat', color: '#0c0806', dir: -1, pose: pose({ sit: 1, lean: 0.1, head: 0.25, nua: 0.9, nfa: 1.2, fua: 0.8, ffa: 1.3 }), prop: 'letter', letterColor: '#efe4c8', rim: { dx: -2, dy: -1, color: '#ffc880', a: 0.5 }, t });
      writingDesk(g, t);
      g.restore();
      text(g, 'Alexandre Dumas', 560, 990, { fam: 'Cinzel', size: 32, ls: 5, color: '#ecdcb8', alpha: fadeIn(t, 0.8, 0.8) });
      text(g, 'Auguste Maquet', 1400, 990, { fam: 'Cinzel', size: 32, ls: 5, color: '#ecdcb8', alpha: fadeIn(t, maq - 1.0, 0.8) });
    }],
    [idea - 0.4, (g) => {
      // a file from the police archives
      g.save(); camKeys(g, t, [[idea - 0.4, 1.0, 960, 540], [shoe - 0.3, 1.1, 960, 520]], false);
      radial(g, 960, 480, 1200, [[0, '#3a2a1c'], [1, '#0a0604']]);
      g.save(); g.translate(960, 540); g.rotate(-0.05);
      g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 40; g.shadowOffsetY = 14;
      g.fillStyle = '#b89a6a'; g.fillRect(-460, -320, 920, 640); g.restore();
      g.fillStyle = '#a8895a'; g.fillRect(-460, -320, 920, 22);
      g.drawImage(parchment('polfile6', 640, 280, 61, { base: '#ecdfc0' }), -320, -230);
      text(g, 'ARCHIVES DE LA POLICE', 0, -170, { fam: 'Cinzel', size: 34, ls: 8, color: '#3a2a1a', alpha: 1 });
      text(g, 'Paris', 0, -122, { size: 32, style: 'italic', color: '#4a3a28', alpha: 1 });
      g.globalAlpha = 1; g.fillStyle = '#3a2a1a'; g.fillRect(-240, -96, 480, 2);
      handwrite(g, ['François Picaud, cordonnier'], -230, -30, 50, clamp((t - idea + 0.1) / 1.4), { size: 46, fam: 'La Belle Aurore', color: '#22160c' });
      g.strokeStyle = '#7a1c14'; g.lineWidth = 4; g.globalAlpha = 0.75; g.beginPath(); g.arc(300, 200, 56, 0, TAU); g.stroke();
      text(g, '1807', 300, 212, { fam: 'Cinzel', size: 30, color: '#7a1c14', alpha: 0.75 });
      g.restore();
      g.restore();
    }],
    [shoe - 0.3, (g) => {
      // the shoemaker at his bench
      g.save(); camKeys(g, t, [[shoe - 0.3, 1.0, 960, 540], [y1807 - 0.4, 1.06, 900, 560]], true);
      radial(g, 900, 480, 1200, [[0, '#5a4230'], [0.6, '#20160e'], [1, '#070504']]);
      rectWindow(g, 1180, 200, 300, 340, (h) => { vgrad(h, [[0, '#8a9ab0'], [1, '#d8c8a8']], 200, 540); buildingRow(h, 12, 540, 40, 160, '#3a3440', { wmin: 40, wmax: 90 }); }, { color: '#0a0604' });
      g.fillStyle = '#0a0604'; g.fillRect(-20, 905, W + 40, 200);
      for (let i = 0; i < 5; i++) { const x = 260 + i * 120; g.strokeStyle = '#0a0604'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 200); g.lineTo(x, 260); g.stroke(); g.fillStyle = '#0a0604'; g.beginPath(); g.moveTo(x - 30, 300); g.lineTo(x + 34, 300); g.quadraticCurveTo(x + 40, 280, x + 10, 272); g.lineTo(x - 22, 262); g.closePath(); g.fill(); }
      g.fillStyle = '#0a0604'; g.fillRect(560, 760, 420, 26); g.fillRect(580, 786, 22, 120); g.fillRect(938, 786, 22, 120);
      const hit = Math.max(0, Math.sin(t * 6.5));
      const p = figure(g, 820, 905, 440, { who: 'picaud', outfit: 'coat', color: '#0a0604', dir: 1, pose: pose({ sit: 1, lean: 0.3, head: 0.4, nua: 1.2 + 0.7 * hit, nfa: 0.4 + 0.5 * hit, fua: 0.9, ffa: 0.6 }), rim: { dx: 2, dy: -1, color: '#ffd8a0', a: 0.4 }, t });
      g.save(); g.translate(p.nearHand[0], p.nearHand[1]); g.rotate(-0.3 - 0.8 * hit); g.fillStyle = '#0a0604'; g.fillRect(-3, -4, 34, 7); g.fillRect(26, -10, 12, 19); g.restore();
      g.fillStyle = '#0a0604'; g.beginPath(); g.moveTo(930, 700); g.lineTo(1000, 700); g.quadraticCurveTo(1010, 684, 990, 680); g.lineTo(944, 674); g.closePath(); g.fill();
      candle(g, 700, 760, 1.0, t, 1, 4);
      g.restore();
      text(g, 'François Picaud', 960, 1000, { fam: 'Cinzel', size: 32, ls: 5, color: '#ecdcb8', alpha: fadeIn(t, pic - 1.4, 0.7) });
    }],
    [y1807 - 0.4, (g) => {
      // jealous friends; then the prison bars come down
      g.save(); camKeys(g, t, [[y1807 - 0.4, 1.0, 960, 540], [got - 0.4, 1.08, 960, 560]], true);
      radial(g, 960, 520, 1200, [[0, '#4a3020'], [0.6, '#1a100a'], [1, '#050302']]);
      g.fillStyle = '#0a0604'; g.fillRect(-20, 905, W + 40, 200);
      chairSide(g, 690, 905, 0.98, '#0a0604', 1); chairSide(g, 1230, 905, 0.98, '#0a0604', -1);
      // one of them writes the letter; the other two lean in over the candle
      const lean = 0.05 * Math.sin(t * 2), wr = Math.sin(t * 8) * 0.04;
      const PD = pose({ sit: 1, lean: 0.4 + lean, head: 0.45 }), PF = pose({ sit: 1, lean: 0.42 - lean, head: 0.4 }), PC = pose({ lean: 0.5, head: 0.5, fua: 0.2, ffa: 1.6 });
      armsTo(690, 905, 430, PD, 1, [896 + 30 * wr, 714], [850, 716]);
      armsTo(1230, 905, 430, PF, -1, [1080, 716], null);
      armsTo(1010, 905, 470, PC, -1, [930, 716], null);
      figure(g, 1010, 905, 470, { who: 'caderousse', outfit: 'coat', color: '#0a0604', dir: -1, pose: PC, rim: { dx: 2, dy: -1, color: '#ffc880', a: 0.35 }, t });
      const dg = figure(g, 690, 905, 430, { who: 'danglars', outfit: 'coat', color: '#0a0604', dir: 1, pose: PD, rim: { dx: 2, dy: -1, color: '#ffc880', a: 0.45 }, t });
      figure(g, 1230, 905, 430, { who: 'fernand', outfit: 'coat', color: '#0a0604', dir: -1, pose: PF, rim: { dx: -2, dy: -1, color: '#ffc880', a: 0.45 }, t });
      g.fillStyle = '#0a0604'; g.fillRect(640, 720, 640, 24); g.fillRect(680, 744, 24, 160); g.fillRect(1216, 744, 24, 160);
      g.fillStyle = '#e8dcc0'; g.save(); g.translate(880, 716); g.rotate(0.04); g.fillRect(-50, -4, 110, 5); g.restore();
      quill(g, dg.nearHand[0] + 4, dg.nearHand[1] - 2, 0.42, -0.6, '#0a0604');
      candle(g, 1000, 720, 1.1, t, 1, 7);
      const bar = E.out(clamp((t - prison + 0.4) / 0.5));
      if (bar > 0) { g.fillStyle = '#050302'; for (let i = 0; i < 9; i++) g.fillRect(150 + i * 205, -1100 + 1100 * bar, 30, 1100); g.fillRect(-20, -1100 + 1100 * bar + 980, W + 40, 30); }
      g.restore();
      const ya = win(t, y1807 - 0.3, prison - 0.4, 0.5, 0.6);
      text(g, '1807', 960, 260, { fam: 'Cinzel', size: 130, ls: 20, color: '#e8c890', alpha: ya });
    }],
    [got - 0.4, (g) => {
      // he walks out of prison; then he takes his revenge
      g.save(); camKeys(g, t, [[got - 0.4, 1.05, 960, 520], [fa - 0.6, 1.0, 960, 540]], true);
      const red = fadeIn(t, rev - 0.3, 1.0);
      g.fillStyle = '#060404'; g.fillRect(-20, -20, W + 40, H + 40);
      const lc = mixc('#fff4dc', '#e04a20', red);
      g.save(); g.beginPath(); g.moveTo(760, 905); g.lineTo(760, 360); g.quadraticCurveTo(960, 220, 1160, 360); g.lineTo(1160, 905); g.closePath();
      g.fillStyle = rgba(lc); g.fill(); g.restore();
      glow(g, 960, 600, 700, lc, 0.5);
      g.fillStyle = rgba(mixc('#2a2018', '#3a1008', red)); g.beginPath(); g.moveTo(760, 905); g.lineTo(1160, 905); g.lineTo(1900, 1100); g.lineTo(20, 1100); g.closePath(); g.fill();
      const k = clamp((t - got + 0.4) / 3.0), x = lerp(960, 960, k), sc = lerp(0.55, 1.0, E.out(k)), y = lerp(905, 1010, E.out(k));
      g.save(); g.globalAlpha = 0.55; g.translate(x, y); g.scale(1, -0.55); g.translate(-x, -y);
      figure(g, x, y, 420 * sc, { who: 'picaud', outfit: 'coat', color: '#000000', dir: 1, pose: walkPose(t * 3, 0.5), t }); g.restore();
      figure(g, x, y, 420 * sc, { who: 'picaud', outfit: 'coat', color: '#050303', dir: 1, pose: walkPose(t * 3, 0.5), t });
      g.restore();
    }],
    [fa - 0.6, (g) => {
      // Dumas stops writing and looks up at his father's portrait
      g.save(); camKeys(g, t, [[fa - 0.6, 1.12, 960, 520], [general - 0.4, 1.2, 1100, 460]], true);
      dumasStudy(g, t);
      cameo(g, 1180, 360, 210, 260, 'general', { bg: 'warm' });
      chairSide(g, 700, 905, 1.0, '#0a0604', -1);
      const look = fadeIn(t, fa + 0.6, 0.8);
      figure(g, 700, 905, 460, { who: 'dumas', outfit: 'coat', color: '#0c0806', dir: 1, pose: pose({ sit: 1, lean: 0.25 - 0.3 * look, head: 0.35 - 0.6 * look, nua: 0.95 - 0.4 * look, nfa: 0.75, fua: 0.7, ffa: 1.1 }), stout: 0.6, rim: { dx: 2, dy: -1, color: '#ffc880', a: 0.5 }, t });
      writingDesk(g, t);
      g.restore();
    }],
    [general - 0.4, (g) => {
      // General Thomas-Alexandre Dumas
      g.save(); camKeys(g, t, [[general - 0.4, 1.0, 960, 540], [italian - 0.4, 1.06, 960, 520]], true);
      vgrad(g, [[0, '#2a1a2a'], [0.5, '#a0402a'], [1, '#e8a060']], 0, 900);
      smokePuffs(g, 400, 820, t, 5, 8, 500, 0.35, '#3a2a2a'); smokePuffs(g, 1500, 840, t, 9, 8, 500, 0.35, '#3a2a2a');
      g.save(); g.translate(1500, 180); const fl = (y) => Math.sin(t * 4 + y * 0.03) * 10;
      [['#1a3a8a', 0], ['#f0e8d8', 1], ['#b02a2a', 2]].forEach(([c, i]) => { g.fillStyle = c; g.beginPath(); g.moveTo(i * 70, fl(0)); g.lineTo(i * 70 + 70, fl(0) + 4); g.lineTo(i * 70 + 70, 180 + fl(180) + 4); g.lineTo(i * 70, 180 + fl(180)); g.closePath(); g.fill(); });
      g.fillStyle = '#0a0608'; g.fillRect(-8, -20, 8, 600); g.restore();
      g.fillStyle = '#0a0608'; g.fillRect(-20, 900, W + 40, 200);
      const tr = Math.sin(t * 2.2);
      horse(g, 900, 905, 1.6, t, { dir: 1, color: '#0a0608', trot: 0.6 });
      figure(g, 880, 905 - 1.6 * 150, 420, { who: 'general', outfit: 'soldier', hat: 'bicorne', color: '#0a0608', dir: 1, pose: pose({ sit: 1, lean: -0.05, nua: 2.6 + 0.1 * tr, nfa: 0.3, fua: 0.9, ffa: 0.8 }), prop: 'sword', rim: { dx: 2, dy: -1, color: '#ffc080', a: 0.5 }, t });
      g.restore();
    }],
    [italian - 0.4, (g) => {
      // two years in an Italian prison
      g.save(); camKeys(g, t, [[italian - 0.4, 1.0, 960, 540], [home - 0.4, 1.08, 820, 560]], true);
      cellSet(g, t, { day: 0.3 });
      tallies(g, Math.floor(clamp((t - italian + 0.2) / 3.0) * 104), 1100, 300, 6, rgba('#d8c8a8', 0.6), 1.1, 21);
      chairSide(g, 760, 930, 1.0, '#050302', -1);
      figure(g, 760, 930, 440, { who: 'general', outfit: 'soldier', hat: 'none', color: '#050302', dir: 1, pose: pose({ sit: 1, lean: 0.35, head: 0.55, nua: 0.7, nfa: 1.3, fua: 0.6, ffa: 1.4 }), rim: { dx: 2, dy: -1, color: '#ffd8a0', a: 0.35 }, t });
      g.restore();
      text(g, '1799 – 1801', 960, 1000, { fam: 'Cinzel', size: 36, ls: 8, color: '#ecdcb8', alpha: win(t, italian, home - 0.3, 0.6, 0.5) });
    }],
    [home - 0.4, (g) => {
      // the empty chair, the hat and the sword; a small boy
      g.save(); camKeys(g, t, [[home - 0.4, 1.0, 960, 540], [S.dur, 1.12, 1080, 640]], true);
      radial(g, 1150, 620, 1100, [[0, '#4a3424'], [0.6, '#180f0a'], [1, '#050302']]);
      g.fillStyle = '#0a0604'; g.fillRect(-20, 905, W + 40, 200);
      // a small round table with the candle, the father's armchair with his hat on the seat and his sabre against it
      g.fillStyle = '#0c0806'; g.beginPath(); g.ellipse(1400, 735, 90, 12, 0, 0, TAU); g.fill(); g.fillRect(1392, 735, 16, 150); g.fillRect(1350, 885, 100, 20);
      candle(g, 1400, 735, 1.2, t, 1, 9);
      emptyChair(g, 1090, 905, 1.15, '#0c0806');
      bicorneHat(g, 1072, 742, 1.15, '#0c0806');
      sabre(g, 1300, 903, 1226, 560, '#0c0806');
      const reachK = fadeIn(t, home + 1.6, 1.4);
      const PB = pose({ head: 0.25 - 0.1 * reachK });
      armsTo(880, 905, 330, PB, 1, [lerp(915, 1000, reachK), lerp(800, 738, reachK)], null);
      figure(g, 880, 905, 330, { who: 'little_dumas', outfit: 'coat', color: '#0a0604', dir: 1, pose: PB, rim: { dx: 2, dy: -1, color: '#ffd8a0', a: 0.5 }, t });
      g.restore();
      g.fillStyle = rgba('#000000', fadeIn(t, three + 0.4, 1.2) * 0.6); g.fillRect(0, 0, W, H);
    }],
  ], 0.6);
  vignette(ctx, 0.5);
}

// ------------------------------------------------------------ epilogue: the book closes
function bookPlate(g, kind, x, y, w, h, t, a) {
  // a small ink picture on the right-hand page
  if (a <= 0) return;
  const ink = '#3a2a1a';
  g.save(); g.globalAlpha = a; g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#e8dcc0'; g.fillRect(x, y, w, h);
  const cx = x + w / 2, by = y + h - 30;
  if (kind === 'injustice') {
    g.fillStyle = ink; g.fillRect(x, by, w, 30);
    figure(g, cx - 90, by, 230, { who: 'gendarme', outfit: 'soldier', hat: 'shako', color: ink, dir: 1, pose: walkPose(t * 2, 0.3), prop: 'musket', t });
    figure(g, cx, by, 220, { who: 'edmond', outfit: 'sailor', color: ink, dir: 1, pose: mixPose(walkPose(t * 2 + 1, 0.3), pose({ head: 0.3, nua: 0.6, nfa: 0.6, fua: 0.6, ffa: 0.6 }), 0.5), t });
    figure(g, cx + 90, by, 230, { who: 'gendarme', outfit: 'soldier', hat: 'shako', color: ink, dir: 1, pose: walkPose(t * 2 + 2, 0.3), prop: 'musket', t });
  } else if (kind === 'escape') {
    g.fillStyle = ink; g.globalAlpha = a * 0.25; g.fillRect(x, by - 40, w, 70); g.globalAlpha = a;
    chateauIf(g, cx + 40, by - 40, 0.42, ink, {});
    const k = (t * 0.5) % 1; sackShape(g, cx - 120, y + 60 + k * (h - 150), 1.2 + k, 0.7, { light: '#8a7a5a', dark: ink });
    g.strokeStyle = ink; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x + 10 + i * 70, by - 20); g.quadraticCurveTo(x + 45 + i * 70, by - 34, x + 80 + i * 70, by - 20); g.stroke(); }
  } else if (kind === 'revenge') {
    g.fillStyle = ink; g.fillRect(x, by, w, 30);
    figure(g, cx, by, 300, { who: 'count_hat', outfit: 'cloak', hat: 'top', color: ink, dir: -1, pose: pose({ head: 0.05, nua: 0.1, nfa: 0.3 }), prop: 'cane', t });
  } else {
    g.fillStyle = rgba('#e0b880', 0.6); g.beginPath(); g.arc(cx + 80, by - 60, 46, 0, TAU); g.fill();
    g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x, by - 40); g.lineTo(x + w, by - 40); g.stroke();
    tartane(g, cx + 20, by - 40, 0.32, t, { dir: 1, color: ink, sailColor: '#f6eedc' });
    g.fillStyle = ink; g.beginPath(); g.moveTo(x, by + 30); g.lineTo(x, by - 30); g.quadraticCurveTo(x + 90, by - 50, x + 150, by + 30); g.fill();
    figure(g, x + 60, by - 26, 100, { who: 'valentine', outfit: 'dress', color: ink, dir: 1, pose: pose({}), t });
    figure(g, x + 84, by - 24, 106, { who: 'maximilien', outfit: 'soldier', color: ink, dir: 1, pose: pose({}), t });
  }
  g.restore();
  g.save(); g.globalAlpha = a; g.strokeStyle = '#5a4428'; g.lineWidth = 3; g.strokeRect(x, y, w, h); g.lineWidth = 1; g.strokeRect(x - 8, y - 8, w + 16, h + 16); g.restore();
}
function epilogueClose(ctx, S) {
  const t = S.t;
  const inj = wordAt(S, '0', 'injustice,'), esc = wordAt(S, '0', 'escape,'), rev = wordAt(S, '0', 'revenge'), hope = wordAt(S, '0', 'hope.');
  const shut0 = S.dur - 2.0, shut1 = S.dur - 1.2, k = E.inOut(clamp((t - shut0) / (shut1 - shut0)));
  radial(ctx, 960, 520, 1300, [[0, '#3a2818'], [0.6, '#140c08'], [1, '#050302']]);
  candle(ctx, 1690, 760, 1.3, t, 1, 12);
  ctx.save(); camKeys(ctx, t, [[0, 1.0, 960, 540], [shut0 - 0.2, 1.04, 960, 540], [S.dur, 1.1, 1270, 540]], false);
  const cx = 960, cy = 540, pw = 620, ph = 760;
  // the back cover under the right-hand pages
  ctx.fillStyle = rgba('#000000', 0.35); ctx.fillRect(cx - (1 - k) * (pw + 24), cy + ph / 2 + 20, (2 - k) * (pw + 24), 18);
  ctx.fillStyle = '#4a1612'; ctx.fillRect(cx, cy - ph / 2 - 20, pw + 24, ph + 40);
  // right-hand page with the pictures
  const page = (g, x0, w) => { const pg = g.createLinearGradient(x0, 0, x0 + w, 0); pg.addColorStop(0, '#d8c8a8'); pg.addColorStop(0.08, '#efe4c8'); pg.addColorStop(1, '#e8dcc0'); g.fillStyle = pg; g.fillRect(x0, cy - ph / 2, w, ph); };
  page(ctx, cx, pw);
  const pl = [['injustice', Math.min(inj - 0.4, 0.3)], ['escape', esc - 0.3], ['revenge', rev - 0.3], ['hope', hope - 1.6]];
  for (let i = 0; i < pl.length; i++) {
    const a = fadeIn(t, pl[i][1], 0.5) * (i < pl.length - 1 ? 1 - fadeIn(t, pl[i + 1][1], 0.5) : 1);
    bookPlate(ctx, pl[i][0], cx + 80, cy - 260, pw - 160, 420, t, a);
  }
  const capA = fadeIn(t, 0.2, 0.8);
  text(ctx, 'Wait and hope.', cx + pw / 2, cy + 260, { fam: 'Pinyon Script', size: 56, color: '#5a3a1a', alpha: capA * fadeIn(t, hope - 0.6, 0.8) });
  // the left half: title page, then it swings over as the book closes
  const sx = Math.cos(Math.PI * k);
  ctx.save(); ctx.translate(cx, 0);
  if (sx > 0) {
    ctx.scale(sx, 1);
    ctx.fillStyle = '#4a1612'; ctx.fillRect(-pw - 24, cy - ph / 2 - 20, pw + 24, ph + 40);
    page(ctx, -pw, pw);
    const sg = ctx.createLinearGradient(-60, 0, 0, 0); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(60,40,20,0.35)'); ctx.fillStyle = sg; ctx.fillRect(-60, cy - ph / 2, 60, ph);
    text(ctx, 'THE COUNT', -pw / 2, cy - 150, { fam: 'Cinzel', size: 54, ls: 8, color: '#3a2412', alpha: 1 });
    text(ctx, 'OF', -pw / 2, cy - 90, { fam: 'Cinzel', size: 30, ls: 8, color: '#3a2412', alpha: 1 });
    text(ctx, 'MONTE CRISTO', -pw / 2, cy - 30, { fam: 'Cinzel', size: 54, ls: 8, color: '#3a2412', alpha: 1 });
    ornamentRule(ctx, -pw / 2, cy + 30, 240, 1, '#8a6a3a');
    text(ctx, 'Alexandre Dumas', -pw / 2, cy + 100, { size: 40, style: 'italic', color: '#4a3020', alpha: 1 });
    text(ctx, '1844 – 1846', -pw / 2, cy + 150, { fam: 'Cinzel', size: 26, ls: 6, color: '#6a5030', alpha: 1 });
  } else {
    ctx.scale(-sx, 1);
    ctx.fillStyle = '#5a1a14'; ctx.fillRect(0, cy - ph / 2 - 20, pw + 24, ph + 40);
    const lg = ctx.createLinearGradient(0, 0, pw, 0); lg.addColorStop(0, 'rgba(0,0,0,0.35)'); lg.addColorStop(0.1, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(255,220,160,0.08)'); ctx.fillStyle = lg; ctx.fillRect(0, cy - ph / 2 - 20, pw + 24, ph + 40);
    ctx.strokeStyle = '#d8b25a'; ctx.lineWidth = 3; ctx.strokeRect(40, cy - ph / 2 + 20, pw - 56, ph - 40);
    text(ctx, 'THE COUNT', pw / 2 + 12, cy - 90, { fam: 'Cinzel', size: 52, ls: 8, color: '#e8c878', alpha: 1 });
    text(ctx, 'OF', pw / 2 + 12, cy - 34, { fam: 'Cinzel', size: 28, ls: 8, color: '#e8c878', alpha: 1 });
    text(ctx, 'MONTE CRISTO', pw / 2 + 12, cy + 24, { fam: 'Cinzel', size: 52, ls: 8, color: '#e8c878', alpha: 1 });
    text(ctx, 'ALEXANDRE DUMAS', pw / 2 + 12, cy + 120, { fam: 'Cinzel', size: 24, ls: 8, color: '#d8b25a', alpha: 1 });
  }
  ctx.restore();
  ctx.restore();
  vignette(ctx, 0.5);
}
