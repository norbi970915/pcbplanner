import {existsSync,readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
const assert=(ok,message)=>{if(!ok)throw new Error(message);};
const deleted=['src/data/fabStackups.ts','src/data/iec60664.ts','src/data/ipc2221Spacing.ts','src/data/bgaLand.ts','src/data/threads.ts','src/data/flexStackups.ts','src/tools/StackupAdvisor.tsx','src/tools/CreepageClearance.tsx','src/tools/ConductorSpacing.tsx','src/tools/BgaLand.tsx','src/tools/Padstack.tsx','src/lib/advisor.ts','maintenance/index.html'];
for(const file of deleted)assert(!existsSync(file),'Retired source remains: '+file);
const retired=['stackup-advisor','creepage-clearance','conductor-spacing','bga-land','padstack','pcb-materials','interface-rules'];
for(const route of retired)assert(!existsSync('dist/'+route+'.html'),'Retired page emitted: '+route);
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(d,e.name)):[join(d,e.name)]);
const forbidden=['std-6l-16-1080','std-4l-8-1080','VISHAY_10K','TDK_8016_RATIO','MURATA_XH103_K','s1141-2116','psr4000bn','googletagmanager.com','G-YJ44N72Z8H'];
for(const file of walk('dist').filter(p=>/\.(js|html|json|txt)$/i.test(p))){const text=readFileSync(file,'utf8');for(const marker of forbidden)assert(!text.includes(marker),'Retired data/tracker marker '+marker+' in '+file);}
const sitemap=readFileSync('dist/sitemap.xml','utf8');for(const route of retired)assert(!sitemap.includes('/'+route),'Retired sitemap entry: '+route);
const notices=readFileSync('dist/third-party-notices.txt','utf8');assert(notices.includes('Copyright (c) David Jerleke'),'Embla notice missing');assert(notices.includes('Copyright (c) 2022 WorkOS'),'Radix notice missing');assert(notices.includes('Anton Korzunov'),'scroll-bar notice missing');assert(!/^License: MIT\s*$/m.test(notices),'Unresolved generic MIT placeholder');
const config=JSON.parse(readFileSync('vercel.json','utf8'));assert(config.buildCommand==='npm run build','Maintenance still configured');assert(existsSync('dist/privacy.html')&&existsSync('dist/terms.html'),'Legal pages missing');
const pages=walk('dist').filter(p=>p.endsWith('.html'));const broken=new Set();for(const file of pages){const html=readFileSync(file,'utf8');for(const m of html.matchAll(/href="(\/[^"<>]*)"/g)){const url=new URL(m[1].replaceAll('&amp;','&'),'https://www.pcbplanner.com');let p=decodeURIComponent(url.pathname);if(p==='/'||p.startsWith('/_vercel/'))continue;if(!existsSync('dist'+p)&&!existsSync('dist'+p+'.html'))broken.add(p);}}assert(!broken.size,'Broken emitted links: '+[...broken].join(', '));
console.log('PASS: removed sources and datasets absent, no Google tracker, complete notices, clean sitemap, '+pages.length+' HTML pages with valid local links.');
