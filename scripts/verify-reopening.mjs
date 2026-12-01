import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import gone from '../api/gone.js';

const retiredSources = [
  'src/lib/componentCodes.ts', 'src/lib/inductor.ts', 'src/tools/PlanarInductor.tsx',
  'src/data/fabStackups.ts', 'src/data/iec60664.ts', 'src/data/ipc2221Spacing.ts', 'src/data/bgaLand.ts',
  'src/data/threads.ts', 'src/data/flexStackups.ts', 'src/tools/StackupAdvisor.tsx',
  'src/tools/CreepageClearance.tsx', 'src/tools/ConductorSpacing.tsx',
  'src/tools/BgaLand.tsx', 'src/tools/Padstack.tsx', 'src/lib/advisor.ts', 'src/tools/KicadProject.tsx',
];
for (const file of retiredSources) assert(!existsSync(file), 'Retired source remains: ' + file);

const appConfig = JSON.parse(readFileSync('maintenance/vercel.app.json', 'utf8'));
assert.equal(appConfig.buildCommand, 'npm run build', 'The saved app configuration must build the calculators');
const deployedConfig = JSON.parse(readFileSync('vercel.json', 'utf8'));
if (deployedConfig.buildCommand === appConfig.buildCommand) assert.deepEqual(deployedConfig.rewrites, appConfig.rewrites);
const gonePaths = appConfig.rewrites.filter(rule => rule.destination === '/api/gone').map(rule => rule.source);
const directories = ['/guides', '/interface-rules', '/pcb-materials'];
for (const path of gonePaths) {
  if (path.includes(':') || path.includes('*')) assert(directories.some(dir => path === dir + '/:path*'), 'Unexpected wildcard: ' + path);
}
const isGone = path => gonePaths.includes(path) || directories.some(dir => gonePaths.includes(dir + '/:path*') && path.startsWith(dir + '/'));
for (const method of ['GET', 'HEAD']) {
  const headers = new Map();
  const response = { setHeader: (name, value) => headers.set(name, value), end(body) { this.body = body; } };
  gone({ method }, response);
  assert.equal(response.statusCode, 410);
  assert.equal(headers.get('X-Robots-Tag'), 'noindex');
  assert.equal(response.body, method === 'HEAD' ? undefined : readFileSync('dist/410.html', 'utf8'));
}
const retiredPages = ['/about', '/projects', '/kicad-project', '/kicad-impedance', '/stackup-advisor',
  '/conductor-spacing', '/creepage-clearance', '/bga-land', '/padstack', '/interface-rules',
  '/pcb-materials', '/planar-inductor', '/resistor-color-code', '/smd-resistor-code', '/capacitor-code', '/guides'];
for (const path of [...retiredPages, '/guides/feed.xml', '/guides/kicad-voltage-drop-thermal',
  '/interface-rules/ddr4', '/pcb-materials/370hr', '/examples/linkbench-4/rev-b/LinkBench-4.kicad_pcb',
  '/examples/linkbench-4/LinkBench-4.kicad_pro', '/examples/pcbplanner-training-6layer.kicad_pcb',
  '/examples/pcbplanner-example-6layer.kicad_pcb']) assert(isGone(path), 'Missing 410 route: ' + path);
const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
for (const [, url] of sitemap.matchAll(/<loc>(.*?)<\/loc>/g)) assert(!isGone(new URL(url).pathname), 'Active page marked gone: ' + url);
assert(!isGone('/examples/linkbench-4/LinkBench-4-example.zip'), 'Gerber example marked gone');
assert(!existsSync('dist/guides') && !sitemap.includes('https://www.pcbplanner.com/guides'), 'A retired guide or feed was published');
for (const route of retiredPages) {
  assert(!existsSync('dist' + route + '.html'), 'Retired page emitted: ' + route);
  assert(!sitemap.includes('https://www.pcbplanner.com' + route + '<'), 'Retired sitemap entry: ' + route);
}
for (const route of ['requirements', 'gerber-viewer', 'privacy', 'terms']) {
  assert(existsSync('dist/' + route + '.html'), 'Required page missing: ' + route);
}

const walk = dir => readdirSync(dir, { withFileTypes: true })
  .flatMap(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
const files = walk('dist');
assert(!files.some(path => /[\\/]og[\\/]guides(?:-|\.png)/i.test(path)), 'Retired guide artwork was published');
assert(!files.some(path => /\.kicad_(pcb|pro|sch)$/i.test(path)), 'A KiCad project example was published');
assert(!files.some(path => /kicad(?:ProjectStore|Tracks\.worker|Drawing\.worker|Thermal\.worker|Power\.worker)/i.test(path)), 'A KiCad project bundle was published');
const gerberArchive = Object.keys(unzipSync(readFileSync('dist/examples/linkbench-4/LinkBench-4-example.zip')));
assert(gerberArchive.length === 13 && gerberArchive.includes('README.md') &&
  gerberArchive.every(path => path === 'README.md' || /^gerbers\/rev-[ab]\/LinkBench-4-[\w_]+\.g(?:tl|bl|[12]|to|m1)$/.test(path)),
  'The Gerber example must contain its readme and twelve artwork files');

const retiredMarkers = [
  'std-6l-16-1080', 'std-4l-8-1080', 'VISHAY_10K', 'TDK_8016_RATIO', 'MURATA_XH103_K',
  's1141-2116', 'psr4000bn', 'googletagmanager.com', 'G-YJ44N72Z8H',
  'Wenzel Sprinter', 'DIAMETER_MILS', 'vac-0.5-500', 'RoughnessFactorSR', 'Table A.4 (air)', 'Class 2 dielectric codes', 'EIA-96 multiplier', 'commercial 2D field solver on solder-mask',
  'USB full-speed-only device', 'Drill Size Conversion Chart', 'From KiCad Project', '/guides/feed.xml', 'Recent guides',
];
for (const file of files.filter(path => /\.(js|html|json|txt)$/i.test(path))) {
  const contents = readFileSync(file, 'utf8');
  for (const marker of retiredMarkers) assert(!contents.includes(marker), `Retired marker "${marker}" in ${file}`);
}

const notices = readFileSync('dist/third-party-notices.txt', 'utf8');
for (const marker of ['Tailwind Labs', 'vite ', 'David Jerleke', '2022 WorkOS', 'Anton Korzunov', 'shadcn', 'gerber-to-svg browser bundle']) {
  assert(notices.includes(marker), 'Third-party notice missing: ' + marker);
}
assert(!/^-{72}\r?\nLicense: MIT\s*(?:\n-{72}|$)/m.test(notices), 'Unresolved generic MIT placeholder');

assert(readFileSync('dist/sw.js', 'utf8').includes('"/third-party-notices.txt"'), 'Offline notices missing');
for (const route of retiredPages) assert(!existsSync('dist/og' + route + '.png'), 'Retired social image: ' + route);

const pages = files.filter(path => path.endsWith('.html'));
const broken = new Set();
for (const file of pages) {
  for (const match of readFileSync(file, 'utf8').matchAll(/href="(\/[^"<>]*)"/g)) {
    const url = new URL(match[1].replaceAll('&amp;', '&'), 'https://www.pcbplanner.com');
    const path = decodeURIComponent(url.pathname);
    if (path === '/' || path.startsWith('/_vercel/')) continue;
    if (!existsSync('dist' + path) && !existsSync('dist' + path + '.html')) broken.add(path);
  }
}
assert(!broken.size, 'Broken emitted links: ' + [...broken].join(', '));
console.log(`Verified ${pages.length} pages, retired routes and datasets, Gerber download, third-party notices and local links.`);
