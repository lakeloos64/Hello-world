// Render individual frames to PNG for visual checks.
// usage: node render/snap.js OUTDIR SEC ...       (seconds into the film)
//        node render/snap.js OUTDIR SHOTID@SEC ... (seconds into a shot, e.g. plea@4)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {

const [outDir, ...specs] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const port = process.env.PORT || 8765;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
await page.goto(`http://localhost:${port}/engine/index.html`);
await page.waitForFunction(() => window.READY === true, null, { timeout: 60000 });
const shots = await page.evaluate(() => window.shotTimes());
for (const spec of specs) {
  let T = parseFloat(spec), name = spec;
  const m = spec.match(/^([\w]+)@([\d.]+)$/);
  if (m) {
    const s = shots.find(x => x[0] === m[1]);
    if (!s) { console.log('no shot', m[1]); continue; }
    T = s[1] + parseFloat(m[2]); name = `${m[1]}_${m[2]}`;
  }
  const t0 = Date.now();
  const url = await page.evaluate((T) => { window.renderTime(T); return document.getElementById('c').toDataURL('image/png'); }, T);
  const f = path.join(outDir, `${name}.png`);
  fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${f}  T=${T.toFixed(2)}  ${Date.now() - t0}ms`);
}
if (errors.length) { console.log('ERRORS:'); for (const e of [...new Set(errors)].slice(0, 30)) console.log('  ' + e); }
await browser.close();
})();
