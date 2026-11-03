import { describe, expect, it } from 'vitest';
import {createStackup} from './stackups';
import type {Stackup} from './stackups';
const source:Stackup=(()=>{const s=createStackup(4,1.6,4);const cs=s.layers.filter(l=>l.kind==='copper');const mids=s.layers.filter(l=>l.kind==='dielectric');s.layers.push({id:'adh',kind:'adhesive',name:'Adhesive',t:0.02,er:3,df:0.01},{id:'cover',kind:'coverlay',name:'Coverlay',t:0.02,er:3.5,df:0.01});s.regions=[{id:'rigid',name:'Rigid',kind:'rigid',layerIds:s.layers.filter(l=>!(['adh','cover'].includes(l.id))).map(l=>l.id)},{id:'flex',name:'Flex',kind:'flex',layerIds:['cover','adh',cs[0].id,mids[0].id,cs[1].id]}];s.layers=[s.layers.at(-1)!,s.layers.at(-2)!,...s.layers.slice(0,-2)];return s})();
import { formatPlies, parsePlies } from './plies';
import { serialiseStackup, parseStackupFile, isStackup } from './stackupFile';
import { normalise, toKicad } from './stackupExport';
import { boardThickness, geometryForLayer, } from './stackups';
import {TEST_STACKUPS as PRESETS} from './stackupTestFixtures';
import { addRegion, impedanceQuery, insertRegionLayer, regionStackup, removeRegionLayer, setRegionLayer, stackupIssues, updateStackupLayer } from './stackupRegions';

const flex = regionStackup(source,'flex');
const rigid = regionStackup(source,'rigid');
const signal = flex.layers.find(l=>l.kind==='copper' && l.role==='signal')!;

describe('rigid-flex linked regions',()=> {


  it('shared copper edits propagate while regional insert/remove and membership stay independent',()=> {
    const edited=updateStackupLayer(source,signal.id,{t:0.025});
    expect(regionStackup(edited,'rigid').layers.find(l=>l.id===signal.id)!.t).toBe(0.025);
    expect(regionStackup(edited,'flex').layers.find(l=>l.id===signal.id)!.t).toBe(0.025);
    const added=insertRegionLayer(edited,'flex',signal.id,{id:'local',kind:'adhesive',name:'Local adhesive',t:0.01,er:2.8,df:0.0035});
    expect(regionStackup(added,'flex').layers.some(l=>l.id==='local')).toBe(true);
    expect(regionStackup(added,'rigid').layers.some(l=>l.id==='local')).toBe(false);
    const removed=removeRegionLayer(added,'flex',signal.id);
    expect(regionStackup(removed,'rigid').layers.some(l=>l.id===signal.id)).toBe(true);
    expect(regionStackup(removed,'flex').layers.some(l=>l.id===signal.id)).toBe(false);
    expect(setRegionLayer(removed,'flex',signal.id,true).regions![1].layerIds).toContain(signal.id);
    const linked=addRegion(PRESETS[0],{id:'tail',name:'Tail',kind:'flex'});
    expect(linked.regions![0].layerIds).toEqual(linked.regions![1].layerIds);
  });
  it('recomputes edited nominal thickness and guards persisted regional records',()=> {
    const linked=addRegion(PRESETS[0],{id:'tail',name:'Tail',kind:'flex'});
    const id=linked.layers.find(l=>l.kind==='copper')!.id;
    const changed=updateStackupLayer(linked,id,{t:0.025});
    expect(changed.regions!.every(r=>r.nominal===undefined)).toBe(true);
    expect(changed.nominal).toBeUndefined(); expect(boardThickness(changed)).toBeGreaterThan(0);
    expect(isStackup(source)).toBe(true);
    expect(isStackup({...source,regions:[null]})).toBe(false);
    expect(isStackup({...source,layers:[{id:'a',name:'Cu',kind:'copper',t:0.018,fGHz:0}]})).toBe(false);
    expect(isStackup({id:'old',name:'Old',layers:[{id:'a',name:'Cu',kind:'copper',t:0.035}]})).toBe(true);
  });
  it('JSON preserves every layer, region and material and rejects malformed links or impossible stacks',()=> {
    const imported=parseStackupFile(serialiseStackup(source));
    expect(imported.regions).toEqual(source.regions);expect(imported.layers).toEqual(JSON.parse(JSON.stringify(source.layers)));
    expect(imported.builtin).toBe(false);
    expect(()=>parseStackupFile('{}')).toThrow(/supported/);
    expect(()=>serialiseStackup({...source,regions:[{id:'bad',name:'Bad',kind:'flex',layerIds:['missing']}]})).toThrow(/membership/);
    expect(stackupIssues({...flex,layers:[signal,signal]})).toEqual(expect.arrayContaining(['Layer IDs must be unique within the construction.']));
    expect(()=>normalise(source)).toThrow(/region/);
    expect(()=>normalise(flex)).toThrow(/coverlay/);
    expect(toKicad(rigid)).toHaveLength(2);
  });
  it('handoff preserves the exact cover plies and resets stale broadside, material and coplanar state',()=> {
    const g=geometryForLayer(flex,signal.id)!;
    const query=impedanceQuery(g);
    expect(parsePlies(query.get('dl2')!)!.map(p=>p.dk)).toEqual([3,3.5]);
    expect(query.get('type')).toBe('embedded');expect(query.get('coupling')).toBe('edge');expect(query.get('cpw')).toBe('0');
    expect(query.get('mat2')).toBe('custom');expect(query.get('mask')).toBe('0');
  });
});



describe('flex material and loss references',()=> {
  it('roundtrips per-ply frequencies including 1 kHz and retains old URL formats',()=> {
    const plies=[{t:0.025,dk:3.4,df:0.0018,fGHz:0.000001},{t:0.025,dk:2.8,df:0.0035,fGHz:10}];
    expect(parsePlies(formatPlies(plies))).toEqual(plies);
    expect(parsePlies('0.1:4:0.02')).toEqual([{t:0.1,dk:4,df:0.02}]);
    expect(parsePlies('0.1:4:0.02::0')).toBeNull();
  });

});
