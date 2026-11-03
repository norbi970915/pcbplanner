import {parseStackupFile} from './stackupFile';
import {readKicadFile} from './kicadImportClient';
import {kicadStackup} from './kicadImport';
import {newId, type Stackup, type Layer} from './stackups';
import {stackupIssues} from './stackupRegions';
const lengthMm=(v:string)=>{const m=/^([+\d.eE-]+)\s*(mm|mil|um|µm|in|m)$/i.exec(v.trim());if(!m)throw new Error('Unrecognised length: '+v);const f:Record<string,number>={mm:1,mil:0.0254,um:0.001,'µm':0.001,in:25.4,m:1000};const n=Number(m[1])*f[m[2].toLowerCase()];if(!Number.isFinite(n)||n<=0)throw new Error('Invalid layer thickness.');return n;};
export function parseDru(text:string,name:string):Stackup {
 const get=(key:string)=>text.split(/\r?\n/).map(l=>l.trim()).find(l=>l.startsWith(key+' ')||l.startsWith(key+'='))?.split('=').slice(1).join('=').trim();
 const setup=get('layerSetup'),copper=get('mtCopper')?.split(/\s+/),isolate=get('mtIsolate')?.split(/\s+/);
 if(!setup||!copper||!isolate)throw new Error('The DRU file needs layerSetup, mtCopper and mtIsolate.');
 if(!/^[()\d+*\s]+$/.test(setup))throw new Error('Unsupported DRU layer expression.');
 const nums=setup.match(/\d+/g)?.map(Number)??[];
 if(nums.length<2||nums.length>16||nums[0]!==1||nums.at(-1)!==16||new Set(nums).size!==nums.length||nums.some((n,i)=>n<1||n>16||(i>0&&n<=nums[i-1])))throw new Error('Unsupported DRU copper layer order.');
 const id='custom-'+newId(),layers:Layer[]=[];
 nums.forEach((n,i)=>{if(!copper[n-1])throw new Error('Missing copper thickness.');layers.push({id:id+'-c'+i,kind:'copper',name:'Layer '+n,t:lengthMm(copper[n-1]),role:'signal'});if(i<nums.length-1){if(!isolate[n-1])throw new Error('Missing dielectric thickness.');layers.push({id:id+'-d'+i,kind:'dielectric',name:'Dielectric '+(i+1),t:lengthMm(isolate[n-1])});}});
 return {id,name,layers,builtin:false,note:'Imported DRU geometry only. Dk, Df and reference-plane roles are absent: enter them before calculating impedance.'};
}
export function parseAltiumStackup(text:string,name:string):Stackup {
 if(/<!DOCTYPE|<!ENTITY/i.test(text))throw new Error('XML document type declarations are not supported.');
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.querySelector('parsererror'))throw new Error('Invalid stackup XML.');
 const stacks=doc.getElementsByTagName('Stack');if(stacks.length!==1)throw new Error('Import one physical layer stack at a time.');
 const nodes=Array.from(stacks[0].getElementsByTagName('Layer'));const id='custom-'+newId();const layers:Layer[]=[];
 for(const node of nodes){const props=Object.fromEntries(Array.from(node.getElementsByTagName('Property')).map(p=>[p.getAttribute('Name')??'',p.textContent??'']));const type=node.getAttribute('TypeId')?.toLowerCase();const name=node.getAttribute('Name')||'Layer';let kind:Layer['kind'];
  if(type==='c7ef040e-8d00-490b-b00c-a7e7823ff174')continue;
  if(type==='f4eccd87-2cfb-4f37-be50-4f3a272b4d01'||/signal|plane|copper/i.test(node.getAttribute('Type')??''))kind='copper';
  else if(type==='7b384237-13d8-4318-8bcb-accd8d9a51e7')kind='mask';
  else if(type==='1a79611a-039d-4d40-a204-53c26c50f8b5'||type==='136c62ef-1fa6-4897-ae71-7e797b632b92')kind='dielectric';
  else throw new Error('Unsupported Altium layer type: '+name+'. Export a standard single stack or enter it manually.');
  const t=lengthMm(props.Thickness??'');const er=props.DielectricConstant?Number(props.DielectricConstant):undefined;const df=props.LossTangent?Number(props.LossTangent):undefined;
  if(kind!=='copper'&&(!(er!>=1)||!Number.isFinite(er)))throw new Error('Missing Dk for '+name+'. Enter the construction manually.');
  if(df!==undefined&&(!Number.isFinite(df)||df<0||df>=1))throw new Error('Invalid loss tangent for '+name);
  layers.push({id:id+'-'+layers.length,kind,name,t,...(kind==='copper'?{role:'signal' as const}:{er,df,material:props.Material||undefined})});
 }
 const result:Stackup={id,name,layers,builtin:false,note:'Imported physical stack. Check copper roles and material properties; no reference planes were inferred.'};const issues=stackupIssues(result);if(issues.length)throw new Error(issues.join(' '));return result;
}
export async function importStackupFile(file:File):Promise<Stackup>{
 if(file.size>40e6)throw new Error('Stackup files must be under 40 MB.');
 if(/\.kicad_pcb$/i.test(file.name)){const result=kicadStackup(await readKicadFile(file),{name:file.name.replace(/\.kicad_pcb$/i,'')});if(!result)throw new Error('No physical stackup in this board. Save its physical stackup in KiCad or enter the construction manually.');return {...result.stackup,builtin:false};}
 const text=await file.text();if(/\.json$/i.test(file.name))return {...parseStackupFile(text),id:'custom-'+newId(),builtin:false};
 if(/\.dru$/i.test(file.name))return parseDru(text,file.name.replace(/\.dru$/i,''));if(/\.stackupx$/i.test(file.name))return parseAltiumStackup(text,file.name.replace(/\.stackupx$/i,''));throw new Error('Use .kicad_pcb, .stackupx, .dru or PCBPlanner .json.');
}
