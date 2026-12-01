import { useMemo } from 'react';
import { ToolPage } from '../components/ToolPage';
import { Big, Notes, NumField, Panel, Result, Section } from '../components/ui';
import { CommunicationLinks } from '../components/CommunicationLinks';
import { Sources } from '../components/Sources';
import { CAN_SOURCES } from '../data/communicationSources';
import { busTermination, canTiming, findCanTimings, validCanSearchLimits } from '../lib/communication';
import { fmt, si } from '../lib/units';
import { useUrlState } from '../state/useUrlState';
const DEFAULTS={brpMin:1,brpMax:0,tseg1Min:1,tseg1Max:0,tseg2Min:1,tseg2Max:0,clock:80,rate:500,sample:87.5,brp:10,tseg1:13,tseg2:2,sjw:1,rt:120,vdiff:2,cap:4.7};
export default function CanBitTiming(){
  const [p,set,reset]=useUrlState(DEFAULTS);
  const validTarget=Number.isFinite(p.sample)&&p.sample>0&&p.sample<100;
  const result=validTarget?canTiming(p.clock*1e6,p.rate*1000,p.brp,p.tseg1,p.tseg2,p.sjw):null;
  const limits = useMemo(() => ({
    brpMin:p.brpMin, brpMax:p.brpMax, tseg1Min:p.tseg1Min, tseg1Max:p.tseg1Max,
    tseg2Min:p.tseg2Min, tseg2Max:p.tseg2Max,
  }), [p.brpMin,p.brpMax,p.tseg1Min,p.tseg1Max,p.tseg2Min,p.tseg2Max]);
  const candidates = useMemo(() => findCanTimings(p.clock*1e6,p.rate*1000,p.sample,p.sjw,limits), [p.clock,p.rate,p.sample,p.sjw,limits]);
  const termination=busTermination(p.rt,p.vdiff,p.cap);
  const errors=[...(!result?['Check the positive clock and target rate, sample point, and integer timing counts. SJW must not exceed either timing segment.']:[]),...(!termination?['Termination resistance and split capacitance must be positive; differential voltage must be non-negative.']:[])];
  const notes:string[]=[];
  if(result&&Math.abs(result.errorPercent)>0.000001)notes.push('The selected counts do not produce the exact target bit rate. The error shown is arithmetic error only; oscillator tolerance is a separate budget.');
  if (result && validCanSearchLimits(limits) && (
    p.brp < limits.brpMin || p.brp > limits.brpMax ||
    p.tseg1 < limits.tseg1Min || p.tseg1 > limits.tseg1Max ||
    p.tseg2 < limits.tseg2Min || p.tseg2 > limits.tseg2Max
  )) notes.push('The selected counts fall outside your entered controller ranges.');
  const apply=(candidate:{brp:number;tseg1:number;tseg2:number})=>set({brp:candidate.brp,tseg1:candidate.tseg1,tseg2:candidate.tseg2});
  return <ToolPage title="CAN / CAN FD Bit Timing Calculator" description="Calculate CAN bit rate, sample point and time quanta, or find timing counts for a target. Enter the allowed functional counts for your controller to search. Includes standard and split termination calculations." onReset={reset}
    status={result?fmt(result.rate/1000,5)+' kbit/s · sample '+fmt(result.samplePercent,4)+'%':'Check the inputs'} method={<Method/>} properties={<>
      <Section title="Controller timing"><NumField label="CAN kernel clock" value={p.clock} onChange={clock=>set({clock})} unit="MHz" hint="Actual clock feeding the CAN timing engine, after all upstream dividers; this may differ from the CPU clock."/>
      </Section>
      <Section title="Target"><NumField label="Target bit rate" value={p.rate} onChange={rate=>set({rate})} unit="kbit/s"/><NumField label="Target sample point" value={p.sample} onChange={sample=>set({sample})} unit="%" max={99.999}/></Section>
      <Section title="Selected functional counts"><NumField label="Prescaler" symbol="BRP" value={p.brp} onChange={brp=>set({brp})} integer allowZero min={1}/><NumField label="Before sample" symbol="TSEG1" value={p.tseg1} onChange={tseg1=>set({tseg1})} unit="TQ" integer allowZero min={1}/><NumField label="After sample" symbol="TSEG2" value={p.tseg2} onChange={tseg2=>set({tseg2})} unit="TQ" integer allowZero min={1}/><NumField label="Resynchronisation jump" symbol="SJW" value={p.sjw} onChange={sjw=>set({sjw})} unit="TQ" integer allowZero min={1}/><p className="text-faint">Enter actual counts for the phase you are configuring. Check your controller’s register encoding separately.</p></Section>
      <Section title="Controller ranges for timing search">
        <p className="text-faint">Enter the supported consecutive counts for this phase, including any restrictions from delay compensation. The search supports prescalers up to 4096 and segments up to 65536.</p>
        {([['brpMin','Minimum prescaler'],['brpMax','Maximum prescaler'],['tseg1Min','Minimum TSEG1'],['tseg1Max','Maximum TSEG1'],['tseg2Min','Minimum TSEG2'],['tseg2Max','Maximum TSEG2']] as const).map(([key,label]) =>
          <NumField key={key} label={label} value={p[key]} onChange={v=>set({[key]:v})} integer min={1} emptyAs="Enter count"/>)}
        {!validCanSearchLimits(limits) && <p className="text-faint">Enter valid minimum and maximum counts to see timing candidates. The selected bit timing uses the counts above.</p>}
      </Section>
      <Section title="Bus-end termination" defaultOpen={false}><NumField label="Termination at each end" value={p.rt} onChange={rt=>set({rt})} unit="Ω"/><NumField label="Applied differential voltage" value={p.vdiff} onChange={vdiff=>set({vdiff})} unit="V" allowZero/><NumField label="Split centre capacitor" value={p.cap} onChange={cap=>set({cap})} unit="nF"/></Section>
    </>}>
    <CommunicationLinks/><Notes kind="error" items={errors}/><Notes items={notes}/>
    {result&&<Panel title="Selected bit timing"><div className="flex flex-wrap gap-8 px-3 py-3"><Big label="Actual bit rate" value={fmt(result.rate/1000,6)} unit="kbit/s"/><Big label="Sample point" value={fmt(result.samplePercent,5)} unit="%"/><Big label="Bit-rate error" value={fmt(result.errorPercent,5)} unit="%"/></div>
      <div className="communication-bits" role="img" aria-label={'CAN bit: sync 1 TQ, TSEG1 '+p.tseg1+' TQ, TSEG2 '+p.tseg2+' TQ. Sample point '+fmt(result.samplePercent,4)+' percent.'}><span style={{flex:1,padding:'12px 0',background:'#8a8a8a'}}/><span style={{flex:p.tseg1,padding:'12px 0',background:'#3d8fe0',borderRight:'2px solid var(--ink)'}}/><span style={{flex:p.tseg2,padding:'12px 0',background:'#d08a3c'}}/></div><p className="communication-result-note">Grey: Sync 1 TQ · Blue: TSEG1 {p.tseg1} TQ · Orange: TSEG2 {p.tseg2} TQ. Sample at the blue/orange boundary.</p>
      <table className="tbl"><tbody><Result label="Time quantum" value={fmt(result.tqNs,5)+' ns'}/><Result label="Bit time" value={fmt(result.bitNs,5)+' ns'} sub={result.totalTq+' TQ per bit; sample at the boundary between TSEG1 and TSEG2'}/><Result label="Maximum resynchronisation adjustment" value={fmt(p.sjw*result.tqNs,5)+' ns'} sub={p.sjw+' TQ; no oscillator-tolerance analysis is implied'}/></tbody></table>
    </Panel>}
    {candidates.length>0&&<Panel title="Settings for your target" className="mt-3"><p className="communication-result-note">Ranked by bit-rate error, then sample-point error, then the smallest prescaler. Use a row to update the selected counts.</p><div className="communication-table-wrap" tabIndex={0} role="region" aria-label="CAN timing candidates"><table className="tbl"><thead><tr><th>BRP</th><th>TSEG1</th><th>TSEG2</th><th>Rate (kbit/s)</th><th>Error</th><th>Sample</th><th><span className="sr-only">Apply</span></th></tr></thead><tbody>{candidates.map(candidate=><tr key={candidate.brp+'-'+candidate.tseg1+'-'+candidate.tseg2}><td>{candidate.brp}</td><td>{candidate.tseg1}</td><td>{candidate.tseg2}</td><td>{fmt(candidate.rate/1000,6)}</td><td>{fmt(candidate.errorPercent,4)}%</td><td>{fmt(candidate.samplePercent,4)}%</td><td><button className="communication-use" aria-label={'Use BRP '+candidate.brp+', TSEG1 '+candidate.tseg1+', TSEG2 '+candidate.tseg2} onClick={()=>apply(candidate)}>Use</button></td></tr>)}</tbody></table></div></Panel>}
    {termination&&<Panel title="Standard and split bus-end termination" className="mt-3"><table className="tbl"><tbody><Result label="Two end terminators in parallel" value={si(termination.parallelOhms,'Ω',4)}/><Result label="Each resistor in a split end termination" value={si(termination.splitOhms,'Ω',4)} sub="Two equal resistors in series at each bus end"/><Result label="Dissipation in each complete end termination" value={si(termination.endPower,'W',4)} sub="Applied differential voltage squared / end resistance; continuous-voltage estimate"/><Result label="Dissipation in each split resistor" value={si(termination.splitPower,'W',4)}/><Result label="Ideal split common-mode RC corner" value={si(termination.commonModeCornerHz,'Hz',4)} sub="1 / [2π × (RT / 4) × C]; ideal stiff common-mode source"/></tbody></table><p className="communication-result-note">Match each end termination to the cable. Terminate the two ends of the trunk, with short node stubs. These calculations do not determine cable reach, fault power ratings or EMC performance.</p></Panel>}
  </ToolPage>;
}
export function Method(){return <>
  <h2>CAN time quanta and sample point</h2><p>With functional counts, tQ = BRP / CAN clock, bit time = (1 + TSEG1 + TSEG2) × tQ, and sample point = (1 + TSEG1) / (1 + TSEG1 + TSEG2). The synchronisation segment is one TQ.</p>
  <p>The search uses your prescaler and segment limits and a jump width no larger than either segment. Both phases must be configured for CAN FD; its data rate must be at least the nominal rate. This tool evaluates one phase at a time. Device integration, propagation budget, oscillator tolerance and TDC configuration need separate checks.</p>
  <h2>Termination circuit calculations</h2><p>Two end resistors RT present RT/2 in parallel. A split end termination uses two RT/2 resistors; the ideal common-mode capacitor sees their parallel combination RT/4. Its RC corner is 1/[2π(RT/4)C]. Differential resistor power follows V²/R. These are circuit calculations, not a maximum permitted CAN bit rate.</p><Sources items={CAN_SOURCES}/>
</>;}