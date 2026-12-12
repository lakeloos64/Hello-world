/* art.js — drawing toolkit for the film (deterministic, time-based). */
'use strict';
const W = 1920, H = 1080;
const TAU = Math.PI * 2;
const SCENES = {};

// ------------------------------------------------------------ math
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, x) => clamp((x - a) / (b - a));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const E = {
  in: t => t * t * t,
  out: t => 1 - Math.pow(1 - clamp(t), 3),
  inOut: t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  sine: t => -(Math.cos(Math.PI * clamp(t)) - 1) / 2,
  back: t => { t = clamp(t); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  expo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t)),
};
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function h1(n) { n = (n << 13) ^ n; return 1.0 - ((n * (n * n * 15731 + 789221) + 1376312589) & 0x7fffffff) / 1073741824.0; }
function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u); }
function fbm1(x, oct = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * noise1(x * f + i * 17.3); f *= 2; a *= 0.5; } return s; }
function h2(x, y) { return h1(x * 374761393 + y * 668265263 | 0); }
function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(h2(ix, iy), h2(ix + 1, iy), ux), lerp(h2(ix, iy + 1), h2(ix + 1, iy + 1), ux), uy);
}
function fbm2(x, y, oct = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }

// ------------------------------------------------------------ colour
function hex(c) { if (c[0] !== '#') return c; const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgba(c, a = 1) { if (typeof c === "string" && c[0] !== "#") return c; const [r, g, b] = Array.isArray(c) ? c : hex(c); return `rgba(${r | 0},${g | 0},${b | 0},${a})`; }
function mixc(c1, c2, t) { const a = Array.isArray(c1) ? c1 : hex(c1), b = Array.isArray(c2) ? c2 : hex(c2); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

const PAL = {
  ink: '#0a0a10', ink2: '#141320', gold: '#d8b25a', gold2: '#f2d98f', paleGold: '#f6e7b8',
  parch: '#eadbb9', parchDark: '#c9b083', sepia: '#6b4a2b', blood: '#8a1c1c', night: '#08111f',
  sea: '#123a5a', cream: '#f4ead2',
};

// ------------------------------------------------------------ canvases & cache
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
const GCACHE = new Map();
function cached(key, w, h, draw) {
  let c = GCACHE.get(key);
  if (!c) { c = mk(w, h); draw(c.getContext('2d'), c); GCACHE.set(key, c); }
  return c;
}

// ------------------------------------------------------------ basic fills
function fillAll(ctx, color) { ctx.fillStyle = color; ctx.fillRect(-10, -10, W + 20, H + 20); }
function vgrad(ctx, stops, y0 = 0, y1 = H, x0 = -10, x1 = W + 10) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c, a] of stops) g.addColorStop(o, rgba(c, a === undefined ? 1 : a));
  ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}
function radial(ctx, x, y, r, stops, comp) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, c, a] of stops) g.addColorStop(o, rgba(c, a === undefined ? 1 : a));
  if (comp) { ctx.save(); ctx.globalCompositeOperation = comp; }
  ctx.fillStyle = g;
  // beyond r the last stop continues: if it is visible, cover the whole frame
  const last = stops[stops.length - 1], la = last[2] === undefined ? 1 : last[2];
  if (la > 0.001) ctx.fillRect(-200, -200, W + 400, H + 400); else ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  if (comp) ctx.restore();
}
function glow(ctx, x, y, r, color, a = 1) {
  radial(ctx, x, y, r, [[0, color, a], [0.25, color, a * 0.45], [0.6, color, a * 0.12], [1, color, 0]], 'lighter');
}
function vignette(ctx, amount = 0.55, color = '#000') {
  const k = 'vig' + amount + color;
  const c = cached(k, W, H, (g) => {
    const gr = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.05);
    gr.addColorStop(0, rgba(color, 0)); gr.addColorStop(0.6, rgba(color, amount * 0.45)); gr.addColorStop(1, rgba(color, amount));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  });
  ctx.drawImage(c, 0, 0);
}
// static film-grain tiles (subtle, slowly cycling so compression stays sane)
function grain(ctx, t, amount = 0.05) {
  const idx = Math.floor(t * 8) % 4;
  const c = cached('grain' + idx, 512, 512, (g) => {
    const im = g.createImageData(512, 512); const r = mulberry32(1000 + idx);
    for (let i = 0; i < im.data.length; i += 4) { const v = r() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
  });
  ctx.save(); ctx.globalAlpha = amount; ctx.globalCompositeOperation = 'overlay';
  const pat = ctx.createPattern(c, 'repeat'); ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H); ctx.restore();
}

// ------------------------------------------------------------ text
function font(size, fam = 'Cormorant Garamond', weight = 400, style = 'normal') { return `${style} ${weight} ${size}px '${fam}'`; }
function text(ctx, s, x, y, o = {}) {
  ctx.save();
  ctx.font = font(o.size || 40, o.fam || 'Cormorant Garamond', o.weight || 400, o.style || 'normal');
  ctx.textAlign = o.align || 'center'; ctx.textBaseline = o.base || 'alphabetic';
  if (o.ls !== undefined) ctx.letterSpacing = o.ls + 'px';
  ctx.globalAlpha = (o.alpha === undefined ? 1 : o.alpha);
  if (o.shadow) { ctx.shadowColor = o.shadow; ctx.shadowBlur = o.blur || 18; }
  if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.sw || 2; ctx.strokeText(s, x, y); }
  ctx.fillStyle = o.color || PAL.cream; ctx.fillText(s, x, y);
  ctx.restore();
}
function measure(ctx, s, o) { ctx.save(); ctx.font = font(o.size || 40, o.fam || 'Cormorant Garamond', o.weight || 400, o.style || 'normal'); if (o.ls !== undefined) ctx.letterSpacing = o.ls + 'px'; const w = ctx.measureText(s).width; ctx.restore(); return w; }
function wrapLines(ctx, s, maxW, o) {
  const words = s.split(' '); const lines = []; let cur = '';
  for (const w of words) { const test = cur ? cur + ' ' + w : w; if (measure(ctx, test, o) > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
  if (cur) lines.push(cur); return lines;
}
// letters fade/rise in one after another
function textReveal(ctx, s, x, y, p, o = {}) {
  ctx.save();
  ctx.font = font(o.size || 40, o.fam || 'Cormorant Garamond', o.weight || 400, o.style || 'normal');
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  if (o.ls !== undefined) ctx.letterSpacing = o.ls + 'px';
  const total = ctx.measureText(s).width;
  let cx = o.align === 'left' ? x : o.align === 'right' ? x - total : x - total / 2;
  const n = s.length, spread = o.spread || 0.5;
  for (let i = 0; i < n; i++) {
    const ch = s[i]; const w = ctx.measureText(ch).width + (o.ls || 0) * 0;
    const st = (i / Math.max(1, n - 1)) * (1 - spread), lp = clamp((p - st) / spread);
    const a = E.out(lp);
    if (a > 0.001) {
      ctx.globalAlpha = a * (o.alpha === undefined ? 1 : o.alpha);
      if (o.shadow) { ctx.shadowColor = o.shadow; ctx.shadowBlur = o.blur || 20; }
      ctx.fillStyle = o.color || PAL.cream;
      ctx.fillText(ch, cx, y + (1 - a) * (o.rise === undefined ? 14 : o.rise));
    }
    cx += ctx.measureText(ch).width;
  }
  ctx.restore();
}
// handwriting: reveal characters left to right along wrapped lines with a soft pen edge
function handwrite(ctx, lines, x, y, lh, p, o = {}) {
  ctx.save();
  ctx.font = font(o.size || 40, o.fam || 'Reenie Beanie', o.weight || 400, o.style || 'normal');
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const totalChars = lines.reduce((a, l) => a + l.length, 0);
  let shown = p * totalChars, pen = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; if (shown <= 0) break;
    const k = Math.min(l.length, shown); const full = Math.floor(k);
    const yy = y + i * lh + (o.slant ? i * o.slant : 0);
    ctx.fillStyle = o.color || '#2a1a10'; ctx.globalAlpha = o.alpha === undefined ? 0.92 : o.alpha;
    const part = l.slice(0, full); ctx.fillText(part, x, yy);
    const pw = ctx.measureText(part).width;
    if (full < l.length) {
      const frac = k - full; ctx.globalAlpha *= frac; ctx.fillText(l[full], x + pw, yy);
      pen = [x + pw + ctx.measureText(l[full]).width * frac, yy];
    } else pen = [x + pw, yy];
    shown -= l.length;
  }
  ctx.restore();
  return pen;
}

// ------------------------------------------------------------ sky & atmosphere
function stars(ctx, seed, n, t, y1 = H * 0.6, a = 1) {
  const r = mulberry32(seed);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = Math.pow(r(), 1.4) * y1, s = r() * 1.6 + 0.3, ph = r() * TAU, sp = 0.5 + r() * 2;
    const tw = 0.55 + 0.45 * Math.sin(t * sp + ph);
    ctx.globalAlpha = a * tw * (0.35 + 0.65 * (1 - y / y1));
    ctx.fillStyle = '#e8eeff'; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function moon(ctx, x, y, r, a = 1, tint = '#f1ecd8') {
  glow(ctx, x, y, r * 9, '#9fb4d8', 0.22 * a);
  glow(ctx, x, y, r * 3.2, '#dfe6f4', 0.35 * a);
  ctx.save(); ctx.globalAlpha = a;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  radial(ctx, x - r * 0.25, y - r * 0.25, r * 1.4, [[0, '#fbf8ec'], [0.6, tint], [1, '#bdb59c']]);
  const rr = mulberry32(77);
  for (let i = 0; i < 7; i++) { ctx.fillStyle = rgba('#b9b29a', 0.35); ctx.beginPath(); ctx.arc(x + (rr() - .5) * r * 1.3, y + (rr() - .5) * r * 1.3, r * (0.12 + rr() * 0.22), 0, TAU); ctx.fill(); }
  ctx.restore();
}
function sun(ctx, x, y, r, color = '#fff1c4', a = 1) {
  glow(ctx, x, y, r * 14, '#ffb35c', 0.35 * a);
  glow(ctx, x, y, r * 5, '#ffd28a', 0.55 * a);
  radial(ctx, x, y, r * 1.1, [[0, '#fffdf2', a], [0.7, color, a], [1, color, 0]]);
}
// soft cloud sprite built from many blobs
function cloudSprite(seed, w, h, color) {
  return cached(`cloud${seed}_${w}_${h}_${color}`, w, h, (g) => {
    const r = mulberry32(seed);
    for (let i = 0; i < 46; i++) {
      const bx = w * (0.12 + r() * 0.76), by = h * (0.35 + r() * 0.4) + (Math.abs(bx - w / 2) / w) * h * 0.25;
      const br = h * (0.18 + r() * 0.3);
      const gr = g.createRadialGradient(bx, by, 0, bx, by, br);
      gr.addColorStop(0, rgba(color, 0.22)); gr.addColorStop(0.6, rgba(color, 0.09)); gr.addColorStop(1, rgba(color, 0));
      g.fillStyle = gr; g.fillRect(bx - br, by - br, br * 2, br * 2);
    }
  });
}
function clouds(ctx, seed, t, o = {}) {
  const r = mulberry32(seed); const n = o.n || 6;
  for (let i = 0; i < n; i++) {
    const w = (o.w || 700) * (0.6 + r() * 0.8), h = w * (o.aspect || 0.32);
    const sp = (o.speed || 6) * (0.6 + r() * 0.8);
    let x = ((r() * (W + w) + t * sp) % (W + w)) - w;
    const y = (o.y0 || 60) + r() * ((o.y1 || 420) - (o.y0 || 60));
    const spr = cloudSprite(seed * 31 + i, Math.round(w), Math.round(h), o.color || '#ffffff');
    ctx.save(); ctx.globalAlpha = (o.alpha || 0.8) * (0.6 + r() * 0.4); ctx.drawImage(spr, x, y - h / 2); ctx.restore();
  }
}
function lightRays(ctx, x, y, ang, spread, len, color, a, n = 7, t = 0) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0 : i / (n - 1) - 0.5;
    const an = ang + k * spread, w = spread / n * (0.6 + 0.4 * Math.sin(i * 7.1 + t * 0.4));
    const aa = a * (0.5 + 0.5 * Math.sin(i * 3.7 + t * 0.6));
    const x2 = x + Math.cos(an) * len, y2 = y + Math.sin(an) * len;
    const g = ctx.createLinearGradient(x, y, x2, y2);
    g.addColorStop(0, rgba(color, aa)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(an - w) * len, y + Math.sin(an - w) * len);
    ctx.lineTo(x + Math.cos(an + w) * len, y + Math.sin(an + w) * len); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function dust(ctx, t, seed, n, rect, color = '#ffe9b8', a = 0.6, size = 2.2) {
  const r = mulberry32(seed); const [x0, y0, w, h] = rect || [0, 0, W, H];
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const bx = r() * w, by = r() * h, sp = 4 + r() * 10, ph = r() * TAU, s = (0.4 + r()) * size;
    const x = x0 + ((bx + Math.sin(t * 0.3 + ph) * 30 + t * sp * 0.4) % w + w) % w;
    const y = y0 + ((by - t * sp * 0.6 + Math.cos(t * 0.25 + ph) * 20) % h + h) % h;
    ctx.globalAlpha = a * (0.3 + 0.7 * Math.abs(Math.sin(t * 0.7 + ph)));
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function embers(ctx, t, seed, n, x0, y0, wid, height, a = 1) {
  const r = mulberry32(seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const life = 2 + r() * 3, off = r() * life, sp = 60 + r() * 120, sx = (r() - .5) * wid, drift = (r() - .5) * 60;
    const lt = ((t + off) % life) / life;
    const x = x0 + sx + Math.sin((t + i) * 2) * 8 + drift * lt, y = y0 - lt * height * (sp / 150);
    ctx.globalAlpha = a * (1 - lt) * 0.9; ctx.fillStyle = lt < 0.3 ? '#fff0b0' : '#ff9a3c';
    ctx.beginPath(); ctx.arc(x, y, 1.2 + (1 - lt) * 1.8, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function sparkles(ctx, t, seed, n, rect, a = 1, color = '#fff6d0', size = 14) {
  const r = mulberry32(seed); const [x0, y0, w, h] = rect;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * w, y = y0 + r() * h, per = 1.2 + r() * 2.5, ph = r() * per;
    const k = ((t + ph) % per) / per; const v = Math.max(0, Math.sin(k * Math.PI)) ** 6;
    if (v < 0.02) continue;
    const s = size * (0.5 + r()) * v;
    ctx.globalAlpha = a * v;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.12, y - s * 0.12); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.12, y + s * 0.12);
    ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.12, y + s * 0.12); ctx.lineTo(x - s, y); ctx.lineTo(x - s * 0.12, y - s * 0.12); ctx.closePath(); ctx.fill();
    glow(ctx, x, y, s * 1.5, color, 0.5 * v);
  }
  ctx.restore();
}
function rain(ctx, t, n, a = 0.35, ang = 0.18, len = 34, color = '#c8d6ea', seed = 5) {
  const r = mulberry32(seed);
  ctx.save(); ctx.strokeStyle = rgba(color, a); ctx.lineWidth = 1.3; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const sp = 1300 + r() * 700, x0 = r() * (W + 400) - 200, y0 = r() * H, ph = r();
    const y = ((y0 + t * sp) % (H + 100)) - 50, x = x0 + (y - y0) * ang;
    ctx.moveTo(x, y); ctx.lineTo(x + ang * len, y + len);
  }
  ctx.stroke(); ctx.restore();
}
function fogBand(ctx, y, h, t, color = '#c9d4e6', a = 0.25, speed = 10, seed = 3) {
  clouds(ctx, seed, t, { n: 5, w: 900, aspect: 0.22, y0: y, y1: y + h, color, alpha: a, speed });
}
function lightning(ctx, x, y0, y1, seed, a) {
  if (a <= 0) return;
  const r = mulberry32(seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const pts = [[x, y0]]; let cx = x;
  for (let y = y0; y < y1; y += 22 + r() * 30) { cx += (r() - 0.5) * 70; pts.push([cx, y]); }
  for (const [lw, al] of [[14, 0.12], [6, 0.35], [2.2, 1]]) {
    ctx.strokeStyle = rgba('#e4ecff', a * al); ctx.lineWidth = lw; ctx.lineJoin = 'round';
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------ water
function waveY(x, t, base, amp, wl, sp, ph = 0) {
  return base + amp * (Math.sin(x / wl + t * sp + ph) * 0.6 + Math.sin(x / (wl * 0.43) - t * sp * 1.3 + ph * 2) * 0.25 + Math.sin(x / (wl * 2.3) + t * sp * 0.6) * 0.15);
}
function waveBand(ctx, t, base, amp, wl, sp, fill, ph = 0, bottom = H + 20) {
  ctx.beginPath(); ctx.moveTo(-20, bottom);
  for (let x = -20; x <= W + 20; x += 16) ctx.lineTo(x, waveY(x, t, base, amp, wl, sp, ph));
  ctx.lineTo(W + 20, bottom); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
// layered sea from horizon down; opts: top, bot (colours), light {x, color} for glitter path
function sea(ctx, t, hy, o = {}) {
  const top = o.top || '#1d3b57', bot = o.bot || '#06121f';
  vgrad(ctx, [[0, top], [1, bot]], hy, H + 10);
  const layers = o.layers || 9; const rough = o.rough || 1;
  for (let i = 0; i < layers; i++) {
    const k = i / (layers - 1);
    const base = hy + Math.pow(k, 1.7) * (H - hy) * 1.05 + 2;
    const amp = (1.5 + k * 16) * rough, wl = 30 + k * 170;
    const c = mixc(top, bot, 0.15 + k * 0.85);
    waveBand(ctx, t, base, amp, wl, (0.6 + k * 0.5) * (o.speed || 1), rgba(c, 0.55 + 0.4 * k), i * 1.7);
  }
  if (o.light) {
    const { x, color = '#f6efd6', a = 0.8, width = 140 } = o.light;
    const r = mulberry32(9);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 260; i++) {
      const k = Math.pow(r(), 1.3); const y = hy + 3 + k * (H - hy);
      const spread = width * (0.25 + k * 2.2);
      const xx = x + (r() - 0.5) * spread * 2 + Math.sin(t * 1.7 + i) * 6 * (1 + k * 3);
      const len = 6 + k * 40 * r(), fl = 0.5 + 0.5 * Math.sin(t * (2 + r() * 3) + i * 1.3);
      ctx.globalAlpha = a * fl * (1 - Math.abs(xx - x) / (spread * 1.2)) * (0.4 + 0.6 * (1 - k * 0.6));
      ctx.fillStyle = color; ctx.fillRect(xx - len / 2, y, len, 1 + k * 2.5);
    }
    ctx.restore();
  }
}

// ------------------------------------------------------------ land & buildings
function ridge(ctx, seed, base, amp, color, o = {}) {
  ctx.beginPath(); ctx.moveTo(-20, H + 20);
  const sc = o.scale || 380, x0 = o.x0 === undefined ? -20 : o.x0, x1 = o.x1 === undefined ? W + 20 : o.x1;
  for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, base - amp * (fbm1(x / sc + seed * 13.1, 5) + 0.5) * (o.shape ? o.shape(x) : 1));
  ctx.lineTo(x1, H + 20); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
// rocky island silhouette, centred at x, waterline y
function rockIsland(ctx, x, y, w, h, seed, color, o = {}) {
  const r = mulberry32(seed);
  ctx.beginPath(); ctx.moveTo(x - w / 2, y + 4);
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const k = i / n; const xx = x - w / 2 + k * w;
    const prof = Math.pow(Math.sin(Math.PI * k), o.pow || 0.7);
    const jag = (fbm1(k * 6 + seed, 4) + 0.5) * 0.45 + 0.55;
    ctx.lineTo(xx, y - h * prof * jag + (r() - 0.5) * 3);
  }
  ctx.lineTo(x + w / 2, y + 4); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
// the Chateau d'If: square keep with three round towers, ramparts on a rock
function chateauIf(ctx, x, y, s, color, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = color;
  // rock
  ctx.beginPath(); ctx.moveTo(-330, 6);
  const pts = [[-320, -8], [-290, -22], [-240, -30], [-190, -40], [-120, -44], [-40, -48], [60, -46], [150, -42], [210, -36], [260, -26], [300, -14], [330, 6]];
  pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.fill();
  // rampart walls
  ctx.fillRect(-250, -78, 470, 40);
  for (let i = -250; i < 220; i += 18) ctx.fillRect(i, -86, 10, 10);
  // bastion left
  ctx.beginPath(); ctx.moveTo(-290, -38); ctx.lineTo(-260, -96); ctx.lineTo(-200, -96); ctx.lineTo(-190, -38); ctx.fill();
  // central keep
  ctx.fillRect(-110, -190, 200, 140);
  for (let i = -110; i < 90; i += 16) ctx.fillRect(i, -198, 9, 9);
  // three round towers (rendered as rectangles with domed tops)
  const tower = (tx, tw, th) => { ctx.fillRect(tx - tw / 2, -50 - th, tw, th); ctx.beginPath(); ctx.ellipse(tx, -50 - th, tw / 2, 6, 0, 0, TAU); ctx.fill(); for (let i = -tw / 2; i < tw / 2 - 4; i += 12) ctx.fillRect(tx + i, -58 - th, 7, 9); };
  tower(-120, 62, 170); tower(95, 66, 176); tower(-10, 54, 160);
  // little watch turret
  ctx.fillRect(160, -120, 26, 70); ctx.beginPath(); ctx.moveTo(156, -120); ctx.lineTo(173, -146); ctx.lineTo(190, -120); ctx.fill();
  // windows
  if (o.lit) {
    ctx.globalCompositeOperation = 'lighter';
    const wins = [[-60, -150], [30, -120], [-120, -170], [95, -165], [60, -160]];
    wins.slice(0, o.lit).forEach(([wx, wy], i) => { ctx.fillStyle = rgba('#ffc46b', 0.9); ctx.fillRect(wx, wy, 6, 10); glow(ctx, wx + 3, wy + 5, 26, '#ffb24d', 0.5); });
  }
  ctx.restore();
}
// generic building row: returns path of rooftops (with chimneys)
function buildingRow(ctx, seed, base, hmin, hmax, color, o = {}) {
  const r = mulberry32(seed); let x = o.x0 === undefined ? -40 : o.x0; const x1 = o.x1 === undefined ? W + 40 : o.x1;
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, H + 10);
  while (x < x1) {
    const w = (o.wmin || 50) + r() * ((o.wmax || 120) - (o.wmin || 50));
    const h = hmin + r() * (hmax - hmin);
    const roof = r();
    ctx.lineTo(x, base - h);
    if (roof < 0.45) { ctx.lineTo(x + w / 2, base - h - w * 0.28); ctx.lineTo(x + w, base - h); }
    else if (roof < 0.7 && o.mansard) { ctx.lineTo(x + w * 0.12, base - h - w * 0.3); ctx.lineTo(x + w * 0.88, base - h - w * 0.3); ctx.lineTo(x + w, base - h); }
    else { ctx.lineTo(x + w, base - h); }
    if (r() < 0.5) { const cx = x + w * (0.2 + r() * 0.6); ctx.lineTo(x + w, base - h); ctx.moveTo(x + w, base - h); ctx.rect(cx, base - h - w * 0.32 - 18, 9, 30); ctx.moveTo(x + w, base - h); }
    x += w;
  }
  ctx.lineTo(x, H + 10); ctx.closePath(); ctx.fill();
  if (o.windows) {
    const rr = mulberry32(seed + 9); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < o.windows; i++) {
      const wx = rr() * W, wy = base - rr() * hmin * 0.9;
      const fl = 0.7 + 0.3 * Math.sin((o.t || 0) * (0.5 + rr()) + i);
      ctx.fillStyle = rgba(o.wcolor || '#ffcf7a', 0.85 * fl); ctx.fillRect(wx, wy, 5, 8);
      glow(ctx, wx + 2.5, wy + 4, 18, o.wcolor || '#ffb347', 0.25 * fl);
    }
    ctx.restore();
  }
}
function cypress(ctx, x, y, h, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y - h);
  ctx.bezierCurveTo(x + h * 0.1, y - h * 0.7, x + h * 0.14, y - h * 0.25, x + h * 0.04, y);
  ctx.lineTo(x - h * 0.04, y); ctx.bezierCurveTo(x - h * 0.14, y - h * 0.25, x - h * 0.1, y - h * 0.7, x, y - h); ctx.fill();
}
function umbrellaPine(ctx, x, y, h, color, seed = 1) {
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = h * 0.045; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + h * 0.08, y - h * 0.4, x - h * 0.02, y - h * 0.72); ctx.stroke();
  const r = mulberry32(seed);
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(x - h * 0.02 + (r() - 0.5) * h * 0.7, y - h * 0.8 + (r() - 0.5) * h * 0.08, h * (0.14 + r() * 0.1), h * (0.07 + r() * 0.04), 0, 0, TAU); ctx.fill(); }
}
function bushes(ctx, seed, base, n, color, size = 40) {
  const r = mulberry32(seed); ctx.fillStyle = color;
  for (let i = 0; i < n; i++) { const x = r() * W, s = size * (0.5 + r()); ctx.beginPath(); ctx.ellipse(x, base, s, s * 0.6, 0, Math.PI, 0); ctx.fill(); }
}

// ------------------------------------------------------------ boats
// three-masted ship, facing right; y = waterline. o: sails('full'|'furled'), sailColor, color, t (bob)
function ship(ctx, x, y, s, t, o = {}) {
  const bob = Math.sin(t * 1.1) * 3 * s, rock = Math.sin(t * 0.8) * 0.018;
  ctx.save(); ctx.translate(x, y + bob); ctx.rotate(rock); ctx.scale(s * (o.dir || 1), s);
  const C = o.color || PAL.ink;
  ctx.fillStyle = C; ctx.strokeStyle = C;
  // hull
  ctx.beginPath(); ctx.moveTo(-200, -52); ctx.lineTo(205, -46); ctx.quadraticCurveTo(190, -10, 150, 8);
  ctx.lineTo(-150, 8); ctx.quadraticCurveTo(-195, -10, -214, -64); ctx.lineTo(-200, -52); ctx.fill();
  ctx.fillRect(-214, -76, 40, 16);  // stern castle
  // bowsprit
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(190, -50); ctx.lineTo(300, -86); ctx.stroke();
  // masts
  const masts = [[-120, 300], [10, 360], [130, 300]];
  ctx.lineWidth = 7; for (const [mx, mh] of masts) { ctx.beginPath(); ctx.moveTo(mx, -50); ctx.lineTo(mx, -50 - mh); ctx.stroke(); }
  // rigging lines
  ctx.lineWidth = 1.4; ctx.globalAlpha = 0.85;
  ctx.beginPath(); for (const [mx, mh] of masts) { ctx.moveTo(mx, -50 - mh); ctx.lineTo(mx - 90, -50); ctx.moveTo(mx, -50 - mh); ctx.lineTo(mx + 90, -50); }
  ctx.moveTo(130, -350); ctx.lineTo(300, -86); ctx.moveTo(10, -410); ctx.lineTo(130, -350); ctx.stroke();
  ctx.globalAlpha = 1;
  // flags
  const fl = Math.sin(t * 5) * 6;
  ctx.beginPath(); ctx.moveTo(10, -410); ctx.lineTo(60, -404 + fl); ctx.lineTo(10, -396); ctx.fill();
  // sails
  if (o.sails !== 'none') {
    const sc = o.sailColor || '#efe2c2';
    const furled = o.sails === 'furled';
    for (const [mx, mh] of masts) {
      const tiers = 3;
      for (let i = 0; i < tiers; i++) {
        const top = -50 - mh + 24 + i * (mh * 0.29), hgt = mh * 0.25, wid = 96 + i * 16;
        if (furled) { ctx.fillStyle = sc; ctx.fillRect(mx - wid / 2, top, wid, 7); continue; }
        const billow = 12 + Math.sin(t * 1.3 + i + mx) * 2;
        const g = ctx.createLinearGradient(0, top, 0, top + hgt);
        g.addColorStop(0, sc); g.addColorStop(1, o.sailShade === false ? sc : rgba(mixc(sc, '#000000', 0.18), 1));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(mx - wid / 2, top); ctx.lineTo(mx + wid / 2, top);
        ctx.quadraticCurveTo(mx + wid / 2 + billow * 0.4, top + hgt / 2, mx + wid / 2 - 3, top + hgt);
        ctx.quadraticCurveTo(mx, top + hgt + billow * 0.5, mx - wid / 2 + 3, top + hgt);
        ctx.quadraticCurveTo(mx - wid / 2 + billow * 0.4, top + hgt / 2, mx - wid / 2, top); ctx.fill();
        ctx.fillStyle = C; ctx.fillRect(mx - wid / 2 - 6, top - 3, wid + 12, 4);
      }
    }
    // jib sails
    ctx.fillStyle = sc; ctx.beginPath(); ctx.moveTo(140, -330); ctx.lineTo(290, -90); ctx.lineTo(160, -80); ctx.closePath(); if (!furled) ctx.fill();
  }
  ctx.restore();
}
function rowboat(ctx, x, y, s, t, o = {}) {
  const bob = Math.sin(t * 1.6) * 3 * s;
  ctx.save(); ctx.translate(x, y + bob); ctx.rotate(Math.sin(t * 1.2) * 0.03); ctx.scale(s * (o.dir || 1), s);
  ctx.fillStyle = o.color || PAL.ink; ctx.strokeStyle = o.color || PAL.ink;
  ctx.beginPath(); ctx.moveTo(-120, -18); ctx.lineTo(130, -24); ctx.quadraticCurveTo(110, 6, 70, 8); ctx.lineTo(-90, 8); ctx.quadraticCurveTo(-118, 2, -120, -18); ctx.fill();
  // oars
  const ph = t * (o.rowSpeed || 2.2);
  ctx.lineWidth = 4;
  for (const ox of [-40, 30]) { const a = Math.sin(ph) * 0.5; ctx.beginPath(); ctx.moveTo(ox, -20); ctx.lineTo(ox + Math.cos(2.4 + a) * 120, -20 + Math.sin(2.4 + a) * -60 + 70); ctx.stroke(); }
  ctx.restore();
}
function tartane(ctx, x, y, s, t, o = {}) {
  const bob = Math.sin(t * 1.3) * 3 * s;
  ctx.save(); ctx.translate(x, y + bob); ctx.rotate(Math.sin(t * 0.9) * 0.025); ctx.scale(s * (o.dir || 1), s);
  ctx.fillStyle = o.color || PAL.ink; ctx.strokeStyle = o.color || PAL.ink;
  ctx.beginPath(); ctx.moveTo(-140, -24); ctx.lineTo(150, -30); ctx.quadraticCurveTo(130, 4, 90, 8); ctx.lineTo(-110, 8); ctx.quadraticCurveTo(-138, 0, -140, -24); ctx.fill();
  ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(10, -26); ctx.lineTo(0, -240); ctx.stroke();
  // lateen sail
  ctx.fillStyle = o.sailColor || '#e9dcc0'; ctx.beginPath(); ctx.moveTo(-120, -50); ctx.lineTo(120, -260);
  ctx.quadraticCurveTo(90, -120, 40, -40); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------ fire & light
function flame(ctx, x, y, w, h, t, seed = 1, a = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const layers = [['#ff6a1a', 1.0, 0.55], ['#ffb43c', 0.75, 0.7], ['#fff1b8', 0.42, 0.9]];
  for (const [c, sc, al] of layers) {
    const ww = w * sc, hh = h * sc * (0.85 + 0.15 * noise1(t * 6 + seed));
    const sway = noise1(t * 3 + seed * 5) * w * 0.35;
    ctx.globalAlpha = al * a; ctx.fillStyle = c; ctx.beginPath();
    ctx.moveTo(x - ww / 2, y);
    ctx.bezierCurveTo(x - ww / 2, y - hh * 0.45, x + sway * 0.5 - ww * 0.15, y - hh * 0.7, x + sway, y - hh);
    ctx.bezierCurveTo(x + sway * 0.5 + ww * 0.15, y - hh * 0.7, x + ww / 2, y - hh * 0.45, x + ww / 2, y);
    ctx.quadraticCurveTo(x, y + ww * 0.3, x - ww / 2, y); ctx.fill();
  }
  ctx.restore();
}
function candle(ctx, x, y, s, t, a = 1, seed = 1) {
  ctx.fillStyle = '#d9c9a8'; ctx.fillRect(x - 7 * s, y, 14 * s, 60 * s);
  ctx.fillStyle = '#20160c'; ctx.fillRect(x - 1, y - 5 * s, 2, 6 * s);
  const fl = 0.85 + 0.15 * noise1(t * 7 + seed);
  glow(ctx, x, y - 14 * s, 260 * s * fl, '#ffb04a', 0.35 * a);
  glow(ctx, x, y - 14 * s, 60 * s, '#ffd27a', 0.6 * a);
  flame(ctx, x, y - 3 * s, 11 * s, 34 * s * fl, t, seed, a);
}
function bigFire(ctx, x, y, w, h, t, seed = 2, a = 1) {
  glow(ctx, x, y - h * 0.4, w * 2.2, '#ff7a28', 0.45 * a);
  const r = mulberry32(seed);
  for (let i = 0; i < 9; i++) { const ox = (r() - 0.5) * w * 0.8; flame(ctx, x + ox, y, w * (0.25 + r() * 0.2), h * (0.5 + r() * 0.5), t * (0.9 + r() * 0.3), seed + i, a); }
  embers(ctx, t, seed, 30, x, y - h * 0.5, w, h * 1.5, a);
}
