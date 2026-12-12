/* engine.js — timeline playback, transitions, overlays, capture hooks. */
'use strict';

let TL = null, FPS = 30, GEO = null;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const buf = mk(W, H), bctx = buf.getContext('2d');
const SHOT_CACHE = new Map();

function shotCache(id) { let c = SHOT_CACHE.get(id); if (!c) { c = {}; SHOT_CACHE.set(id, c); } return c; }

function makeS(shot, t) {
  const lines = shot.lines;
  const find = (id) => lines.find(l => l.id === String(id) || String(l.idx) === String(id));
  const S = {
    id: shot.id, t, dur: shot.dur, p: clamp(t / shot.dur), P: shot.params || {}, lines, shot,
    seed: hashStr(shot.id), cache: shotCache(shot.id),
    L: find,
    at(id, off = 0) { const l = find(id); return l ? l.start + off : null; },
    end(id, off = 0) { const l = find(id); return l ? l.end + off : null; },
    since(id, off = 0) { const l = find(id); return l ? t - l.start - off : -1e9; },
    // 0..1 ramp between two times (seconds, shot-local)
    k(a, b) { return clamp((t - a) / (b - a)); },
    // how much `who` is speaking right now (smoothed envelope)
    talk(who) {
      let v = 0;
      for (const l of lines) {
        if (!l.who.split('+').includes(who)) continue;
        v = Math.max(v, smooth(clamp((t - l.start + 0.1) / 0.25)) * smooth(clamp((l.end + 0.15 - t) / 0.25)));
      }
      return v;
    },
  };
  return S;
}

function drawShot(g, shot, T) {
  const fn = SCENES[shot.scene];
  const t = T - shot.start;
  const S = makeS(shot, t);
  g.save();
  if (fn) fn(g, S); else { fillAll(g, '#300'); text(g, 'missing scene ' + shot.scene, W / 2, H / 2, { size: 50 }); }
  g.restore();
  if (S.P.label) drawLabel(g, S, shot.lb);
}

function drawLabel(g, S, lb) {
  const [place, date] = S.P.label; const t = S.t;
  const a = smooth(clamp((t - 1.0) / 0.8)) * smooth(clamp((Math.min(S.dur - 0.6, 8.5) - t) / 0.8));
  if (a <= 0) return;
  const x = 120, y = lb ? H - 252 : H - 130;
  g.save(); g.globalAlpha = a;
  g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 16;
  text(g, place.toUpperCase(), x, y, { fam: 'Cinzel', size: 34, weight: 600, align: 'left', ls: 6, color: PAL.paleGold });
  const wline = Math.max(measure(g, place.toUpperCase(), { fam: 'Cinzel', size: 34, weight: 600, ls: 6 }), 200) * smooth(clamp((t - 1.2) / 1.0));
  g.fillStyle = rgba(PAL.gold, 0.9); g.fillRect(x, y + 14, wline, 2);
  text(g, date, x, y + 54, { size: 32, style: 'italic', align: 'left', color: PAL.cream });
  g.restore();
}

function lbAmount(T) {
  let v = 0;
  for (const s of TL.shots) {
    if (!s.lb || T < s.start - 1 || T > s.start + s.dur + 1) continue;
    const inR = s.lbPrev ? 1 : smooth(clamp((T - s.start) / 0.9));
    const outR = s.lbNext ? 1 : smooth(clamp((s.start + s.dur - T) / 0.9));
    if (T >= s.start && T <= s.start + s.dur) v = Math.max(v, Math.min(inR, outR));
  }
  return v;
}

function renderFrame(T) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  fillAll(ctx, '#000'); // every frame starts from black, so nothing from the last frame can show through
  const act = TL.shots.filter(s => T >= s.start && T < s.start + s.dur);
  if (!act.length) { fillAll(ctx, '#000'); return; }
  const cur = act[act.length - 1];
  const prev = act.length > 1 ? act[act.length - 2] : null;
  const tin = T - cur.start;
  if (prev && cur.xin > 0 && tin < cur.xin) {
    const k = tin / cur.xin;
    if (cur.trans === 'black') {
      if (k < 0.5) { drawShot(ctx, prev, T); ctx.fillStyle = `rgba(0,0,0,${smooth(k * 2)})`; ctx.fillRect(0, 0, W, H); }
      else { drawShot(ctx, cur, T); ctx.fillStyle = `rgba(0,0,0,${smooth((1 - k) * 2)})`; ctx.fillRect(0, 0, W, H); }
    } else if (cur.trans === 'white') {
      const pk = 0.3;
      if (k < pk) { drawShot(ctx, prev, T); ctx.fillStyle = `rgba(255,250,240,${smooth(k / pk)})`; ctx.fillRect(0, 0, W, H); }
      else { drawShot(ctx, cur, T); ctx.fillStyle = `rgba(255,250,240,${smooth((1 - k) / (1 - pk))})`; ctx.fillRect(0, 0, W, H); }
    } else {
      drawShot(ctx, prev, T);
      bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.globalAlpha = 1; bctx.globalCompositeOperation = 'source-over';
      fillAll(bctx, '#000');
      drawShot(bctx, cur, T);
      ctx.save(); ctx.globalAlpha = E.sine(k); ctx.drawImage(buf, 0, 0); ctx.restore();
    }
  } else {
    drawShot(ctx, cur, T);
  }
  // global finishing
  vignette(ctx, 0.5);
  grain(ctx, T, 0.04);
  const lb = lbAmount(T);
  if (lb > 0) { const bh = 138 * lb; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
  // fade in from black at the very start, out at the very end
  const fadeIn = clamp(T / 1.5), fadeOut = clamp((TL.duration - T) / 2.5);
  const f = Math.min(fadeIn, fadeOut);
  if (f < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - f})`; ctx.fillRect(0, 0, W, H); }
}

async function boot(tlUrl) {
  const fams = [['Cinzel', 400], ['Cinzel', 600], ['Cinzel', 700], ['Cinzel Decorative', 400], ['Cinzel Decorative', 700], ['Cormorant Garamond', 400], ['Cormorant Garamond', 500], ['Cormorant Garamond', 600], ['Cormorant Garamond', 700],
    ['IM Fell English', 400], ['IM Fell English SC', 400], ['Pinyon Script', 400], ['Mrs Saint Delafield', 400], ['La Belle Aurore', 400], ['Reenie Beanie', 400]];
  await Promise.all(fams.map(([f, w]) => document.fonts.load(`${w} 40px '${f}'`)));
  await Promise.all([['Cormorant Garamond', 400], ['Cormorant Garamond', 500], ['Cormorant Garamond', 600], ['IM Fell English', 400]].map(([f, w]) => document.fonts.load(`italic ${w} 40px '${f}'`)));
  TL = await (await fetch(tlUrl)).json();
  GEO = await (await fetch('../assets/geo/med.json')).json();
  FPS = TL.fps;
  TL.shots.forEach((s, i) => { s.lbPrev = i > 0 && TL.shots[i - 1].lb; s.lbNext = i < TL.shots.length - 1 && TL.shots[i + 1].lb; });
  window.READY = true;
}

window.renderAt = (frame, q = 0.92) => { renderFrame(frame / FPS); return canvas.toDataURL('image/jpeg', q); };
window.renderTime = (T) => { renderFrame(T); return true; };
window.shotTimes = () => TL.shots.map(s => [s.id, s.start, s.dur]);

(async () => {
  const qs = new URLSearchParams(location.search);
  await boot(qs.get('tl') || '../build/timeline.json');
  if (qs.get('play')) {
    const au = new Audio(qs.get('audio') || '../build/final_audio.m4a');
    document.body.addEventListener('click', () => au.paused ? au.play() : au.pause());
    const loop = () => { renderFrame(au.currentTime || 0); requestAnimationFrame(loop); };
    loop();
  } else if (qs.get('t')) {
    renderFrame(parseFloat(qs.get('t')));
  }
})();
