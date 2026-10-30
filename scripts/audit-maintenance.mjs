// Exercise the construction artifact and Vercel route contract; optionally verify a live URL.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
if (config.buildCommand !== 'npm run build:maintenance') {
  console.log('Maintenance audit skipped: public app deployment is enabled');
  process.exit(0);
}
const out = 'dist-check/maintenance'; mkdirSync(out, { recursive: true });
const checks = [];
function check(ok, label) { assert(ok, label); checks.push(label); console.log('PASS ' + label); }
const live = process.argv[2];
let server, browser;
const legacyWorker = `self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('/'))); else e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request))); });`;
try {
  const files = readdirSync('dist').sort();
  check(JSON.stringify(files) === JSON.stringify(['favicon.svg', 'index.html', 'maintenance.js', 'robots.txt', 'sw.js']), 'Artifact contains only five construction files; no app, guides or examples');
  if (!live) {
    server = createServer((req, res) => {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (path === '/legacy-offline-worker.js') {
        res.writeHead(200, { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store' }); res.end(legacyWorker); return;
      }
      const route = config.routes.find(item => new RegExp(item.src).test(path));
      const dest = path.replace(new RegExp(route.src), route.dest);
      const types = { '.js': 'application/javascript', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
      const type = Object.entries(types).find(([ext]) => dest.endsWith(ext))?.[1] ?? 'text/html';
      res.writeHead(route.status ?? 200, { 'Content-Type': type, ...route.headers });
      res.end(req.method === 'HEAD' ? undefined : readFileSync(resolve('dist', '.' + dest)));
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
  }
  const base = (live ?? `http://127.0.0.1:${server.address().port}`).replace(/\/$/, '');
  const representative = ['/', '/index.html', '/kicad-project', '/impedance', '/creepage-clearance', '/gerber-viewer', '/tools', '/privacy', '/terms', '/guides', '/guides/creepage-clearance-mains', '/kicad-impedance', '/sitemap.xml', '/guides/feed.xml', '/examples/linkbench-4/linkbench-4.kicad_pcb', '/assets/index-B5qDZxl3.js', '/anything/nested', '/api/test', '/kicad-project?view=thermal#demo'];
  const sitemap = [...readFileSync('public/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(match => new URL(match[1]).pathname);
  const paths = [...new Set([...representative, ...(live ? [] : sitemap)])];
  for (let offset = 0; offset < paths.length; offset += 12) {
    await Promise.all(paths.slice(offset, offset + 12).map(async path => {
      const response = await fetch(base + path);
      assert.equal(response.status, 503, path + ' status');
      assert.equal(response.headers.get('retry-after'), '3600', path + ' retry');
      assert.match(response.headers.get('cache-control'), /no-store/, path + ' cache');
      assert.match(await response.text(), /id="maintenance"/, path + ' construction body');
    }));
  }
  check(true, `${paths.length} public paths return only construction HTML with temporary 503 and no-store`);
  const head = await fetch(base + '/kicad-project', { method: 'HEAD' });
  check(head.status === 503 && (await head.text()) === '', 'HEAD requests preserve maintenance status without a body');
  for (const file of ['favicon.svg', 'maintenance.js', 'sw.js', 'robots.txt']) {
    const response = await fetch(base + '/' + file);
    assert.equal(response.status, 200, file);
    assert.match(response.headers.get('cache-control'), /no-store/, file);
    if (file.endsWith('.js')) assert.match(response.headers.get('content-type'), /javascript/);
  }
  check(true, 'Logo, cache retirement scripts and robots are served without caching');
  browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'msedge', headless: true });
  const errors = [], external = [];
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (new URL(request.url()).origin !== new URL(base).origin) external.push(request.url()); });
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 740 });
    await page.goto(base + '/kicad-project?view=thermal');
    await page.getByRole('heading', { name: 'Under maintenance.' }).waitFor();
    assert.equal(await page.locator('time').getAttribute('datetime'), '2026-11-02');
    assert.match(await page.locator('time').innerText(), /November 2, 2026/);
    const layout = await page.evaluate(() => ({ width: innerWidth, content: document.documentElement.scrollWidth, logo: document.querySelector('img').naturalWidth }));
    check(layout.content <= layout.width && layout.logo > 0, `${width}px layout fits and displays the logo: ${JSON.stringify(layout)}`);
    assert.equal(await page.locator('a, button, input, iframe, canvas').count(), 0);
    await page.screenshot({ path: `${out}/${live ? 'live-' : ''}${width}.png`, fullPage: true });
  }
  check(external.length === 0 && errors.length === 0, 'No analytics, external requests, interactive tools or script errors');
  await context.close();
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const plain = await noJs.newPage(); await plain.goto(base + '/gerber-viewer');
  check(await plain.getByRole('heading', { name: 'Under maintenance.' }).isVisible(), 'Maintenance page also works with JavaScript disabled');
  await noJs.close();
  if (!live) {
    const returning = await browser.newContext();
    const oldPage = await returning.newPage();
    await oldPage.route('**/maintenance.js', route => route.abort());
    await oldPage.goto(base);
    await oldPage.evaluate(async () => {
      localStorage.setItem('pcbplanner-preserve-test', 'saved work');
      const registration = await navigator.serviceWorker.register('/legacy-offline-worker.js');
      await navigator.serviceWorker.ready;
      if (!registration.active) await new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
      const cache = await caches.open('pcbplanner-old-version');
      await cache.put('/', new Response('<h1>Old calculator app</h1>'));
      await cache.put('/assets/old.js', new Response('old app code'));
      await caches.open('unrelated-preserve-test');
    });
    await oldPage.unroute('**/maintenance.js');
    await oldPage.goto(base + '/impedance');
    await oldPage.waitForFunction(async () => !(await caches.keys()).some(key => key.startsWith('pcbplanner-')) && (await navigator.serviceWorker.getRegistrations()).length === 0);
    check(await oldPage.evaluate(async () => localStorage.getItem('pcbplanner-preserve-test') === 'saved work' && (await caches.keys()).includes('unrelated-preserve-test')), 'Returning offline users lose old app caches and worker while saved work and unrelated caches remain');
    await oldPage.reload();
    check(await oldPage.getByRole('heading', { name: 'Under maintenance.' }).isVisible(), 'Returning users remain on maintenance after another reload');
    await returning.close();
  }
  writeFileSync(`${out}/${live ? 'live-' : ''}report.json`, JSON.stringify({ base, checks, date: new Date().toISOString() }, null, 2));
  console.log(`${checks.length} maintenance checks passed`);
} finally {
  await browser?.close();
  if (server) await new Promise(done => server.close(done));
}
