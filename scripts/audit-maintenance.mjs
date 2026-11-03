// Verify the maintenance-only artifact and all public route contracts without browser control.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
const config=JSON.parse(readFileSync('vercel.json','utf8'));
if(config.buildCommand!=='npm run build:maintenance'){console.log('Maintenance audit skipped: app deployment enabled');process.exit(0);}
const files=['favicon.svg','index.html','maintenance.js','robots.txt','sw.js'];
assert.deepEqual(readdirSync('dist').sort(),files);
const normalize=text=>text.replaceAll('\r\n','\n');
const html=normalize(readFileSync('dist/index.html','utf8'));
assert.match(html,/Maintenance mode is on/);
assert.match(html,/id="maintenance"/);
assert.doesNotMatch(html,/<time\b|back online|November|2026-11-02|https?:\/\/|iframe|canvas/i);
assert.equal((html.match(/<script\b/g)||[]).length,1);
assert.match(html,/<script src="\/maintenance.js" defer><\/script>/);
assert.equal(config.framework,null);
assert.equal(config.outputDirectory,'dist');
assert.equal(config.routes.length,2);
const sitemap=[...readFileSync('public/sitemap.xml','utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
const paths=[...new Set(['/',...sitemap,'/index.html','/assets/old.js','/examples/private-board.zip','/sitemap.xml','/guides/feed.xml','/anything/nested','/api/test'])];
for(const path of paths){
 const route=config.routes.find(r=>new RegExp(r.src).test(path));
 assert.equal(route.status,503,path);
 assert.equal(route.dest,'/index.html',path);
 assert.equal(route.headers['Cache-Control'],'no-store');
 assert.equal(route.headers['Retry-After'],undefined);
}
for(const path of files.filter(f=>f!=='index.html').map(f=>'/'+f)){
 const route=config.routes.find(r=>new RegExp(r.src).test(path));
 assert.equal(route.status,undefined,path);
 assert.equal(path.replace(new RegExp(route.src),route.dest),path);
 assert.equal(route.headers['Cache-Control'],'no-store');
}
for(const file of ['maintenance.js','sw.js']){
 const js=readFileSync('dist/'+file,'utf8');
 assert.match(js,/startsWith\('pcbplanner-'\)/);
 assert.doesNotMatch(js,/localStorage|indexedDB|fetch\(/);
}
const live=process.argv[2];
if(live){
 for(let i=0;i<paths.length;i+=8) await Promise.all(paths.slice(i,i+8).map(async path=>{
  const response=await fetch(new URL(path,live),{signal:AbortSignal.timeout(20000)});
  assert.equal(response.status,503,path);
  assert.match(response.headers.get('cache-control')||'',/no-store/,path);
  assert.equal(response.headers.get('retry-after'),null,path);
  assert.equal(normalize(await response.text()),html,path);
 }));
 for(const file of files.filter(f=>f!=='index.html')){
  const response=await fetch(new URL('/'+file,live),{signal:AbortSignal.timeout(20000)});
  assert.equal(response.status,200,file);
  assert.equal(normalize(await response.text()),normalize(readFileSync('dist/'+file,'utf8')),file);
 }
}
mkdirSync('dist-check/maintenance',{recursive:true});
writeFileSync('dist-check/maintenance/report.json',JSON.stringify({checkedAt:new Date().toISOString(),live:live??null,files,paths,passed:true},null,2));
console.log('PASS maintenance-only artifact, no return date, saved-data-safe scripts, '+paths.length+' routes'+(live?' and live deployment':' (configuration)'));
