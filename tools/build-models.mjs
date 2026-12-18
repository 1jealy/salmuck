/* Rebuilds models/*.glb from tools/models.js.
   Needs Node 18+ and Playwright with Chromium.
     node tools/build-models.mjs
   Set THREE_DIR to a local three@0.170.0 package to skip the CDN. */
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const cache = path.join(here, '.cache');
fs.mkdirSync(cache, { recursive: true });

const PH = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brushed_concrete_04/brushed_concrete_04_';
const NASA = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/textures/planets/';
const TEX = {
  'bc4_diff.jpg': PH + 'diff_1k.jpg', 'bc4_rough.jpg': PH + 'rough_1k.jpg', 'bc4_nor_gl.jpg': PH + 'nor_gl_1k.jpg',
  'earth_atmos_2048.jpg': NASA + 'earth_atmos_2048.jpg', 'earth_lights_2048.png': NASA + 'earth_lights_2048.png',
  'earth_specular_2048.jpg': NASA + 'earth_specular_2048.jpg', 'earth_clouds_1024.png': NASA + 'earth_clouds_1024.png'
};
for (const [f, url] of Object.entries(TEX)) {
  const p = path.join(cache, f);
  if (!fs.existsSync(p)) { console.log('fetch', f); execFileSync('curl', ['-sSfL', '-m', '60', '-o', p, url]); }
}

const CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';
const html = `<!DOCTYPE html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@600;700&family=IBM+Plex+Mono:wght@600&display=block">
<script type="importmap">{"imports":{"three":"${CDN}build/three.module.js","three/addons/":"${CDN}examples/jsm/"}}</script>
</head><body><span style="font:700 20px 'Noto Sans KR'">가</span><span style="font:600 20px 'IBM Plex Mono'">A</span>
<script type="module" src="/models.js"></script></body></html>`;

const browser = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
const page = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
page.on('pageerror', e => console.error('page error:', e.message));
await page.route('http://build.local/**', r => {
  const u = new URL(r.request().url());
  if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: html });
  if (u.pathname === '/models.js') return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'models.js')) });
  const f = path.join(cache, path.basename(u.pathname));
  if (u.pathname.startsWith('/tex/') && fs.existsSync(f)) return r.fulfill({ contentType: f.endsWith('.png') ? 'image/png' : 'image/jpeg', body: fs.readFileSync(f) });
  return r.fulfill({ status: 404, body: '' });
});
if (process.env.THREE_DIR) await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/(.*)$/, r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(process.env.THREE_DIR, r.request().url().replace(/^.*three@0\.170\.0\//, ''))) }));
await page.goto('http://build.local/');
await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
const out = await page.evaluate(() => window.build());
fs.mkdirSync(path.join(root, 'models'), { recursive: true });
for (const [n, b64] of Object.entries(out)) {
  const buf = Buffer.from(b64, 'base64'); fs.writeFileSync(path.join(root, 'models', n + '.glb'), buf);
  console.log(`models/${n}.glb  ${(buf.length / 1024).toFixed(0)} KB`);
}
await browser.close();
