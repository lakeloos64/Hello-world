// Render the whole film to video chunks.
// Each worker is one browser page. It takes the next chunk of frames, renders them as JPEG
// and pipes them into its own ffmpeg process, which encodes the chunk with x264.
// Finished chunks are kept, so a stopped run can be started again and carries on.
//
// usage: node render/render.js [--workers 3] [--chunk 60] [--out build/chunks] [--from SEC] [--to SEC] [--q 0.95]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const WORKERS = +arg('workers', 3), CHUNK_SEC = +arg('chunk', 60), OUT = arg('out', 'build/chunks'), Q = +arg('q', 0.95);
const PORT = process.env.PORT || 8765;
const TL = JSON.parse(fs.readFileSync(path.join(__dirname, '../build/timeline.json'), 'utf8'));
const FPS = TL.fps, TOTAL = Math.round(TL.duration * FPS);
const F0 = Math.round(+arg('from', 0) * FPS), F1 = Math.min(TOTAL, Math.round(+arg('to', TL.duration) * FPS));
fs.mkdirSync(OUT, { recursive: true });

// chunk list, aligned to whole chunks of the film so that partial runs reuse the same files
const per = CHUNK_SEC * FPS, jobs = [];
for (let c = 0; c * per < TOTAL; c++) {
  const a = c * per, b = Math.min(TOTAL, a + per);
  if (b <= F0 || a >= F1) continue;
  const file = path.join(OUT, `chunk_${String(c).padStart(3, '0')}.mp4`);
  if (fs.existsSync(file)) continue;
  jobs.push({ c, a, b, file });
}
console.log(`${TOTAL} frames in all; ${jobs.length} chunks to render with ${WORKERS} workers`);

function encoder(file) {
  // JPEG (full-range BT.601) -> BT.709 limited-range 4:2:0, with accurate rounding
  return spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-tune', 'animation', '-threads', '1',
    '-x264-params', `keyint=${FPS * 4}:min-keyint=${FPS}`,
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-f', 'mp4', file + '.part'], { stdio: ['pipe', 'inherit', 'inherit'] });
}
const write = (stream, buf) => new Promise((res) => { if (stream.write(buf)) res(); else stream.once('drain', res); });

const t0 = Date.now();
let done = 0;
async function worker(id) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: TL.W, height: TL.H }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://localhost:${PORT}/engine/index.html`);
  await page.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
  while (jobs.length) {
    const job = jobs.shift(), ff = encoder(job.file);
    const exited = new Promise((res) => ff.on('close', res));
    ff.stdin.on('error', (e) => console.log(`w${id} ffmpeg input error on chunk ${job.c}:`, e.message));
    const tj = Date.now();
    for (let f = job.a; f < job.b; f++) {
      const url = await page.evaluate(([f, q]) => window.renderAt(f, q), [f, Q]);
      await write(ff.stdin, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
      done++;
      if (f % 300 === 0) {
        const el = (Date.now() - t0) / 1000;
        console.log(`w${id} chunk ${job.c} frame ${f}  ${done} done  ${(done / el).toFixed(2)} fps overall  ${el.toFixed(0)}s`);
      }
    }
    ff.stdin.end();
    const code = await exited;
    if (code !== 0) throw new Error(`ffmpeg failed on chunk ${job.c} (code ${code})`);
    fs.renameSync(job.file + '.part', job.file);
    console.log(`w${id} finished chunk ${job.c} (${job.b - job.a} frames, ${((Date.now() - tj) / 1000).toFixed(0)}s)`);
    if (errors.length) { console.log(`w${id} page errors:`, [...new Set(errors)].slice(0, 10)); errors.length = 0; }
  }
  await browser.close();
}

(async () => {
  await Promise.all(Array.from({ length: WORKERS }, (_, i) => worker(i)));
  console.log(`all done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
})().catch(e => { console.error(e); process.exit(1); });
