// Direct demonstration actions and complete clearance examples, including cancellation and state recovery.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const base = (process.argv[2] ?? 'http://127.0.0.1:4198').replace(/\/$/, '');
const out = 'dist-check/demo-presets'; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'msedge', headless: true });
const errors = [], checks = [];
let page;
const check = (ok, label) => { assert(ok, label); checks.push(label); console.log('PASS ' + label); };
async function fresh() {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1050 }, serviceWorkers: 'block', acceptDownloads: true });
  await context.addInitScript(() => localStorage.setItem('pcbplanner:analytics-consent', JSON.stringify({ choice: 'declined', version: 2, updatedAt: new Date().toISOString() })));
  page = await context.newPage(); page.setDefaultTimeout(30000); page.on('pageerror', error => errors.push(error.message));
  return context;
}
const nav = () => page.getByRole('navigation', { name: 'Project views' });
const view = async name => { await nav().getByRole('button', { name, exact: true }).click(); await page.getByRole('heading', { name: name === 'Overview' ? 'Check summary' : name, exact: true }).waitFor(); };
const idle = () => page.waitForFunction(() => !document.querySelector('[data-result-busy="true"]'), null, { timeout: 90000 });
const values = () => page.locator('main .headline-result [data-copy-value]').allTextContents().then(items => items.map(Number));
const actions = () => page.getByRole('group', { name: 'LinkBench-4 demonstrations', exact: true });
const examples = () => page.getByRole('group', { name: 'Clearance worked examples', exact: true });
try {
  let context = await fresh(), thermalWorkers = 0;
  page.on('request', request => { if (/kicadThermal\.worker/.test(request.url())) thermalWorkers++; });
  await page.goto(base + '/kicad-project');
  await actions().waitFor({ state: 'visible' });
  check(await actions().getByRole('button').count() === 3, 'Empty project offers three direct demo actions');
  await actions().getByRole('button', { name: 'Explore routing', exact: true }).click();
  await page.getByRole('heading', { name: 'Board', exact: true }).waitFor(); await idle();
  check(await nav().getByRole('button', { name: 'Board', exact: true }).getAttribute('aria-current') === 'page', 'Routing demo opens the actual board view');
  await page.getByRole('button', { name: 'Focus view', exact: true }).click(); await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForFunction(() => { const box = document.querySelector('.board-canvas'), canvas = box?.querySelector('canvas'); return box && canvas && box.clientHeight === canvas.getBoundingClientRect().height; });
  check(await page.evaluate(() => document.querySelector('.board-canvas canvas').getBoundingClientRect().bottom <= document.querySelector('main').getBoundingClientRect().bottom + 1), 'Demo actions leave the focused board fully visible at 1280 × 720');
  await page.getByRole('button', { name: 'Exit focus view', exact: true }).click(); await page.setViewportSize({ width: 1500, height: 1050 });
  await page.screenshot({ path: out + '/routing.png' });
  await actions().getByRole('button', { name: 'Show voltage drop', exact: true }).click();
  await page.getByTestId('power-summary').getByText(/Largest drop seen/).waitFor({ timeout: 90000 }); await idle();
  check((await page.getByTestId('power-summary').innerText()).includes('4.74 mV'), 'Power action directly produces the configured 4.74 mV voltage-drop example');
  check(thermalWorkers === 0, 'Routing and Power actions never start Thermal');
  await actions().getByRole('button', { name: 'Show thermal map', exact: true }).click();
  await page.getByTestId('thermal-summary').getByText(/Hottest 55.2 °C/).waitFor({ timeout: 90000 }); await idle();
  check(thermalWorkers === 1, 'Thermal action runs exactly one solve without another button press');
  await page.screenshot({ path: out + '/thermal.png' });
  await view('Overview'); await view('Thermal'); await idle();
  check(thermalWorkers === 1 && (await page.getByTestId('thermal-summary').innerText()).includes('55.2'), 'View round trips retain the result without rerunning the demonstration');
  const thermalUrl = page.url(); await page.reload(); await nav().waitFor(); await idle();
  check(thermalWorkers === 1 && !(await page.getByTestId('thermal-summary').innerText()).includes('Hottest'), 'Reloading a shared Thermal view does not repeat the one-shot action');
  check(!/auto|demoRun/.test(new URL(thermalUrl).search), 'Automatic run requests are not persisted in shared URLs');
  const publicBoard = await page.request.get(base + '/examples/linkbench-4/LinkBench-4.kicad_pcb'); assert(publicBoard.ok());
  page.once('dialog', dialog => dialog.accept());
  await page.locator('input[type=file][accept*=".kicad_pcb"]').setInputFiles({ name: 'visitor-board.kicad_pcb', mimeType: 'text/plain', buffer: await publicBoard.body() });
  await page.waitForFunction(() => document.body.textContent.includes('visitor-board.kicad_pcb') && !document.body.textContent.includes('Reading visitor-board')); await idle();
  check(thermalWorkers === 1, 'A normal file import never starts Thermal automatically');
  await view('Overview');
  await page.waitForFunction(() => !new URLSearchParams(location.search).has('view'));
  await page.getByText('Try LinkBench-4 demonstrations', { exact: true }).click();
  const beforeDecline = page.url(); let asked = false;
  page.once('dialog', async dialog => { asked = /Replace the loaded KiCad project visitor-board/.test(dialog.message()); await dialog.dismiss(); });
  await actions().getByRole('button', { name: 'Show thermal map', exact: true }).click();
  await actions().getByRole('button', { name: 'Show thermal map', exact: true }).waitFor({ state: 'visible' });
  await page.waitForFunction(() => ![...document.querySelectorAll('[data-demo-actions] button')].some(button => button.disabled));
  check(asked && (await page.locator('body').innerText()).includes('visitor-board.kicad_pcb') && page.url() === beforeDecline && thermalWorkers === 1, 'Declining replacement preserves the visitor board, inputs and solver state');
  await context.close();

  context = await fresh(); let releaseDrawing; const drawingGate = new Promise(resolve => { releaseDrawing = resolve; });
  let drawingRequested = false, queuedWorkers = 0;
  page.on('request', request => { if (/kicadThermal\.worker/.test(request.url())) queuedWorkers++; });
  await context.route(/kicadDrawing\.worker/, async route => { drawingRequested = true; await drawingGate; try { await route.continue(); } catch {} });
  await page.goto(base + '/kicad-project'); await actions().getByRole('button', { name: 'Show thermal map', exact: true }).click();
  await page.getByRole('heading', { name: 'Thermal', exact: true }).waitFor();
  await view('Overview'); releaseDrawing(); await context.unroute(/kicadDrawing\.worker/);
  await view('Thermal'); await idle();
  check(drawingRequested && queuedWorkers === 0 && !(await page.getByTestId('thermal-summary').innerText()).includes('Hottest'), 'Leaving while the drawing loads cancels the queued auto-solve permanently');
  await context.close();

  context = await fresh(); let releaseDownload; const downloadGate = new Promise(resolve => { releaseDownload = resolve; });
  await context.route('**/examples/linkbench-4/LinkBench-4.kicad_pcb', async route => { await downloadGate; try { await route.continue(); } catch {} });
  await page.goto(base + '/kicad-project'); await actions().getByRole('button', { name: 'Show thermal map', exact: true }).click();
  await page.getByRole('button', { name: 'Impedance', exact: true }).click();
  await page.getByRole('heading', { name: 'Impedance Calculator', exact: true }).waitFor(); releaseDownload(); await context.unroute('**/examples/linkbench-4/LinkBench-4.kicad_pcb');
  await page.goto(base + '/kicad-project');
  await page.getByRole('button', { name: 'Try an example', exact: true }).waitFor();
  check(await page.getByRole('button', { name: 'Try an example', exact: true }).isVisible(), 'Navigating away cancels a pending sample download without later replacing the active project');
  await context.close();

  context = await fresh();
  const incoming = '?ins=functional&src=impulse&vln=480&ovc=4&kv=8&vw=400&pd=3&mg=I&pwb=0&field=B&alt=3000&rib=1&interp=0';
  for (const [label, vln, working, result] of [['120 V · basic',120,125,0.5],['120 V · reinforced',120,125,1.5],['230 V · basic',230,250,1.5],['230 V · reinforced',230,250,3]]) {
    await page.goto(base + '/creepage-clearance' + incoming); await examples().getByRole('button', { name: label, exact: true }).click();
    await page.waitForFunction(() => !new URLSearchParams(location.search).has('alt') && !new URLSearchParams(location.search).has('src'));
    assert.deepEqual(await values(), [result, result]);
    check(await page.getByRole('textbox', { name: 'Line-to-neutral voltage', exact: true }).inputValue() === String(vln) && await page.getByRole('textbox', { name: 'Working voltage', exact: true }).inputValue() === String(working), label + ' reproduces the guide result with its correct mains and working voltage');
    const summary = await page.getByTestId('clearance-assumptions').innerText();
    check(['OVC II','PD2','IIIa','Printed wiring','Case A','2000 m','interpolation on'].every(text => summary.replaceAll(',', '').includes(text)), label + ' explicitly replaces stale field, altitude, material and interpolation assumptions');
    const shared = page.url(); await page.reload(); await examples().waitFor();
    check(await examples().getByRole('button', { name: label, exact: true }).getAttribute('aria-pressed') === 'true' && (await values()).every(value => value === result), label + ' survives URL reload');
    assert(shared.includes('/creepage-clearance'));
  }
  await examples().getByRole('button', { name: '120 V · basic', exact: true }).click();
  await page.getByRole('button', { name: /^Undo/ }).click();
  check(await examples().getByRole('button', { name: '230 V · reinforced', exact: true }).getAttribute('aria-pressed') === 'true', 'Undo restores the full prior example');
  await page.getByRole('button', { name: /^Redo/ }).click();
  check(await examples().getByRole('button', { name: '120 V · basic', exact: true }).getAttribute('aria-pressed') === 'true', 'Redo reapplies the complete example');
  const altitude = page.getByRole('textbox', { name: 'Altitude', exact: true }); await altitude.fill('3000'); await altitude.press('Tab');
  check((await page.getByTestId('clearance-assumptions').innerText()).includes('Custom inputs') && await examples().locator('[aria-pressed=true]').count() === 0, 'Editing an assumption removes the preset selection and identifies custom inputs');
  await examples().getByRole('button', { name: '120 V · basic', exact: true }).click();
  const working = page.getByRole('textbox', { name: 'Working voltage', exact: true }); await working.fill('abc'); await working.press('Tab');
  await examples().getByRole('button', { name: '120 V · basic', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('[data-inputs-invalid="true"]'));
  check(await working.inputValue() === '125' && await working.getAttribute('aria-invalid') === 'false' && (await values()).every(value => value === 0.5), 'Reselecting the same preset clears invalid numeric drafts and resumes results');
  await working.evaluate(async element => { await Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => {}))); });
  await page.screenshot({ path: out + '/clearance-desktop.png' });
  await page.getByRole('button', { name: 'Create calculation report' }).click();
  const preview = page.frameLocator('iframe[title="Calculation report preview"]'); await preview.getByRole('heading', { name: 'Current assumptions', exact: true }).waitFor();
  check((await preview.locator('body').innerText()).includes('125 V rms working'), 'Report export retains the actual example assumptions');
  await page.getByRole('button', { name: 'Close report', exact: true }).click();
  for (const theme of ['light','dark']) {
    const toggle = page.getByRole('button', { name: 'Switch to ' + theme + ' theme', exact: true }); if (await toggle.count()) await toggle.click();
    for (const width of [390,320]) {
      await page.setViewportSize({ width, height: 900 }); await examples().getByRole('button', { name: '230 V · reinforced', exact: true }).click();
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1) && (await values()).every(value => value === 3), theme + ' ' + width + ' px: preset controls and assumptions fit and remain functional');
      await page.screenshot({ path: out + '/clearance-' + theme + '-' + width + '.png', fullPage: true });
    }
  }
  check(errors.length === 0, 'No browser runtime errors: ' + errors.join('; '));
  writeFileSync(out + '/report.json', JSON.stringify({ base, checks, errors, passed: true }, null, 2)); console.log(checks.length + ' demo/preset checks passed');
  await context.close();
} catch (error) {
  await page?.screenshot({ path: out + '/failure.png', fullPage: true }).catch(() => {});
  writeFileSync(out + '/report.json', JSON.stringify({ base, checks, errors, passed: false, error: String(error.stack ?? error) }, null, 2));
  console.error('::error title=Demo and preset regression::' + String(error.stack ?? error).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')); process.exitCode = 1;
} finally { await browser.close(); }
