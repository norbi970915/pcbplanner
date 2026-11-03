import {describe,it,expect} from 'vitest';
import {checkClearance,decodeVolts,encodeVolts,segSeg,type ClearanceRequest} from './kicadClearance';
const d:ClearanceRequest['d']={copper:['F.Cu','B.Cu'],tracks:[{net:'A',layer:'F.Cu',x1:0,y1:0,x2:10,y2:0,w:0.5},{net:'B',layer:'F.Cu',x1:0,y1:1.5,x2:10,y2:1.5,w:0.5}],vias:[],pads:[],fills:[]};
describe('user-defined same-layer spacing',()=>{
 it('measures copper edges and applies only the entered target',()=>{for(const requiredMm of [0.4,0.9,1.3,2.1]){const r=checkClearance({d,volts:[{net:'A',v:100}],requiredMm});expect(r.closest[0].gap).toBeCloseTo(1,9);expect(r.closest[0].required).toBe(requiredMm);expect(r.violations.length).toBe(requiredMm>1?1:0);}});
 it('does not derive a standard requirement from voltage',()=>{for(const v of [0,12,120,800])expect(checkClearance({d,volts:[{net:'A',v}],requiredMm:0.9}).violations).toHaveLength(0);});
 it('rejects missing, zero, negative and non-finite requirements',()=>{for(const requiredMm of [0,-1,NaN,Infinity,101])expect(()=>checkClearance({d,volts:[{net:'A',v:5}],requiredMm})).toThrow(/spacing target/);});
 it('ignores same-net copper',()=>expect(checkClearance({d:{...d,tracks:d.tracks.map(t=>({...t,net:'A'}))},volts:[{net:'A',v:12}],requiredMm:2}).pairs).toHaveLength(0));
 it('preserves net identities and voltage annotations',()=>{const v=[{net:'A:X',v:20},{net:'B',v:-15}];expect(decodeVolts(encodeVolts(v))).toEqual(v);});
 it('handles crossing and degenerate segments',()=>{expect(segSeg(0,0,10,0,5,-1,5,1).d).toBe(0);expect(segSeg(0,0,0,0,3,4,3,4).d).toBe(5);});
});
