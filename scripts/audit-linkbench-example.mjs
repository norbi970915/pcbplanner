// Public LinkBench-4 examples: public Gerber downloads and revision differences.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { chromium } from 'playwright-core';
const base = (process.argv[2] ?? 'http://127.0.0.1:4197').replace(/\/$/, '');
const out = 'dist-check/linkbench-example'; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'msedge', headless: true });
const context = await browser.newContext({ viewport: { width: 1500, height: 1050 }, serviceWorkers: 'block', acceptDownloads: true });
await context.addInitScript(() => localStorage.setItem('pcbplanner:analytics-consent', JSON.stringify({ choice: 'declined', version: 2, updatedAt: new Date().toISOString() })));
const page = await context.newPage(), errors = [], checks = [];
page.on('pageerror', error => errors.push(error.message)); page.setDefaultTimeout(30000);
const check = (ok, label) => { assert(ok, label); checks.push(label); console.log('PASS ' + label); };
const gerberReady = async () => { await page.waitForFunction(() => { const button = [...document.querySelectorAll('button')].find(button => button.textContent === 'PNG'); return button && !button.disabled; }); };
const pixels = () => page.locator('.gerber-canvas-wrap canvas').evaluate(canvas => {
  const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  let common = 0, changed = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] === 125 && data[i + 1] === 135 && data[i + 2] === 145) common++;
    if ((data[i] === 208 && data[i + 1] === 138 && data[i + 2] === 60) || (data[i] === 61 && data[i + 1] === 143 && data[i + 2] === 224)) changed++;
  }
  return { common, changed };
});
try {
  await page.goto(base + '/');
  check(await page.getByRole('navigation', { name: 'Find an engineering tool' }).getByRole('link', { name: /Compare Gerbers/ }).isVisible(), 'Home links to Gerber Compare');
  const zip = await page.request.get(base + '/examples/linkbench-4/LinkBench-4-example.zip');
  check(zip.ok(), 'Gerber example download is available');
  const files = unzipSync(await zip.body());
  check(Object.keys(files).length === 13 && Object.keys(files).every(path => path === 'README.md' || path.startsWith('gerbers/')), 'Download contains the readme and twelve Gerber files');
  await page.goto(base + '/gerber-viewer');
  await page.getByRole('button', { name: 'Try sample board', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('.gerber-layer-row').length === 6); await gerberReady();
  check(await page.getByTestId('gerber-example').count() === 1, 'Inspection loads six native layers and explains the sample');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Compare revisions', exact: true }).click();
  await page.getByRole('button', { name: 'Try sample comparison', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('.gerber-layer-row').length === 12); await gerberReady();
  check(await page.locator('.gerber-import-warnings').count() === 0, 'All twelve native layers import without warnings');
  const overlay = await pixels(); check(overlay.common > 1000 && overlay.changed > 100, 'Top copper shows shared geometry and actual revision changes');
  await page.getByRole('button', { name: 'Focus view', exact: true }).click(); await gerberReady();
  await page.screenshot({ path: out + '/gerber-overlay.png' });
  await page.getByRole('radio', { name: 'Differences only', exact: true }).click();
  await page.waitForFunction(() => { const canvas = document.querySelector('.gerber-canvas-wrap canvas'), data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data; for (let i = 0; i < data.length; i += 4) if (data[i] === 125 && data[i + 1] === 135 && data[i + 2] === 145) return false; return true; });
  await gerberReady();
  const differences = await pixels(); check(differences.common === 0 && differences.changed > 100, 'Differences only hides shared copper and retains real changes');
  await page.screenshot({ path: out + '/gerber-differences.png' });
  await page.getByRole('radio', { name: 'Overlay', exact: true }).click();
  for (const side of ['A', 'B']) {
    const section = page.locator('.properties-section').filter({ has: page.getByRole('button', { name: new RegExp('Layout ' + side + ' layers') }) });
    await section.getByRole('button', { name: 'Hide all', exact: true }).click();
    await section.locator('.gerber-layer-row').filter({ hasText: 'Edge_Cuts' }).locator('input[type=checkbox]').check();
  }
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  // Thin profile strokes may fall below the comparison's documented 50% pixel threshold.
  // Verify source coordinates too, rather than requiring a minimum number of grey outline pixels.
  const profiles = await Promise.all(['a', 'b'].map(async rev => {
    const response = await page.request.get(base + `/examples/linkbench-4/gerbers/rev-${rev}/LinkBench-4-Edge_Cuts.gm1`);
    assert(response.ok()); return (await response.text()).split('\n').filter(line => !/^%TF\.(CreationDate|ProjectId)|^G04 Created/.test(line)).join('\n');
  }));
  check(profiles[0] === profiles[1], 'Native revision outlines have identical geometry and export origin');
  await gerberReady(); const outline = await pixels(); console.log('OUTLINE ' + JSON.stringify(outline));
  check(outline.changed === 0, 'Matching outline comparison does not invent revision differences');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  const failedDownload = '**/examples/linkbench-4/gerbers/rev-a/LinkBench-4-F_Cu.gtl';
  await context.route(failedDownload, route => route.fulfill({ status: 404, body: 'Not found' }));
  await page.getByRole('button', { name: 'Try sample board', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'HTTP 404' }).waitFor();
  check(await page.locator('.gerber-layer-row').count() === 0, 'A missing example download produces a readable error instead of partial artwork');
  await context.unroute(failedDownload);
  await page.getByRole('button', { name: 'Try sample board', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('.gerber-layer-row').length === 6); await gerberReady();
  check(await page.getByRole('alert').count() === 0, 'Retry recovers after a failed sample download');
  const native = await page.request.get(base + '/examples/linkbench-4/gerbers/rev-a/LinkBench-4-F_Cu.gtl');
  await page.getByLabel('Open layout A files', { exact: true }).setInputFiles({ name: 'LinkBench-4-F_Cu.gtl', mimeType: 'text/plain', buffer: await native.body() });
  await page.waitForFunction(() => document.querySelectorAll('.gerber-layer-row').length === 1); await gerberReady();
  check(await page.getByTestId('gerber-example').count() === 0, 'Manual files with the sample filename never inherit example annotations');
  for (const width of [390, 320]) { await page.setViewportSize({ width, height: 900 }); await page.waitForFunction(width => innerWidth === width && document.querySelector('.gerber-canvas-wrap canvas').getBoundingClientRect().width <= width, width); check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), width + ' px Gerber example has no page overflow'); }
  check(errors.length === 0, 'No browser runtime errors: ' + errors.join('; '));
  writeFileSync(out + '/report.json', JSON.stringify({ base, checks, errors, overlay, differences, outline, passed: true }, null, 2));
  console.log(checks.length + ' LinkBench example checks passed');
} catch (error) {
  console.error('Layout diagnostics: ' + JSON.stringify(await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, outside: [...document.querySelectorAll('body *')].filter(element => element.getBoundingClientRect().right > innerWidth + 1).slice(0, 12).map(element => ({ tag: element.tagName, class: element.className, right: element.getBoundingClientRect().right, text: element.textContent?.slice(0, 70) })) }))));
  await page.screenshot({ path: out + '/failure.png', fullPage: true }).catch(() => {});
  writeFileSync(out + '/report.json', JSON.stringify({ base, checks, errors, passed: false, error: String(error.stack ?? error) }, null, 2));
  console.error('::error title=LinkBench example regression::' + String(error.stack ?? error).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')); process.exitCode = 1;
} finally { await browser.close(); }
