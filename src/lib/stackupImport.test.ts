import {describe,it,expect} from 'vitest';
import {parseDru} from './stackupImport';
import {createStackup,geometryForLayer} from './stackups';
import {toEagleDru} from './stackupExport';
describe('user-entered and imported layer stacks',()=>{
 it('creates geometry only from the chosen layer count, thickness and Dk',()=>{const s=createStackup(4,1.2,3.6);expect(s.builtin).toBe(false);expect(s.layers.filter(l=>l.kind==='copper')).toHaveLength(4);expect(s.layers.reduce((a,l)=>a+l.t,0)).toBeCloseTo(1.2,9);expect(s.layers.filter(l=>l.kind==='dielectric').every(l=>l.er===3.6)).toBe(true);});
 it('rejects impossible layer counts and thicknesses',()=>{for(const n of [0,1,3,33,NaN])expect(()=>createStackup(n,1.6,4)).toThrow();expect(()=>createStackup(4,0.05,4)).toThrow();expect(()=>createStackup(4,1.6,0)).toThrow();});
 it('imports DRU geometry without inventing missing material properties or planes',()=>{const original=createStackup(4,1.2,3.6);const imported=parseDru(toEagleDru(original).content,'My board');expect(imported.layers.map(l=>l.t)).toEqual(original.layers.map(l=>Number(l.t.toFixed(6))));expect(imported.layers.filter(l=>l.kind!=='copper').every(l=>l.er===undefined&&l.df===undefined)).toBe(true);expect(geometryForLayer(imported,imported.layers[0].id)).toBeNull();});
 it('rejects incomplete or invalid DRU input',()=>{expect(()=>parseDru('layerSetup = (1*16)','Bad')).toThrow(/mtCopper/);expect(()=>parseDru('layerSetup = (16*1)\nmtCopper = 0.035mm\nmtIsolate = 1mm','Bad')).toThrow(/order/);});
 it('does not calculate with an unknown Dk even when a plane is assigned',()=>{const s=createStackup(2,1.6,4);s.layers.find(l=>l.kind==='dielectric')!.er=undefined;expect(geometryForLayer(s,s.layers[0].id)).toBeNull();});
});
