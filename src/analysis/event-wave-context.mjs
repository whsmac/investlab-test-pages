// Local event context only: separate strictly prior evidence from event confirmation context.
import {validateAnchors} from './event-claim-context.mjs';
import {validateWaveInput,WAVE_POLICY} from './wave-research.mjs';
import {researchWaveStructure} from './wave-structure.mjs';
import {researchWaveFeatures} from './wave-features.mjs';
import {researchImpulseCandidates} from './wave-impulse.mjs';
const req=(ok,msg)=>{if(!ok)throw Error(msg)};
export const EVENT_WAVE_WINDOWS=Object.freeze([20,60,120]);
function snapshot(input,end){
 if(end<0)return {status:'NO_PRIOR_EXPECTED_SESSION',asOf:null,features:null,impulses:null,structure:null,windows:[]};
 const asOf=input.calendarSessions[end],prefix={...input,asOf,rows:input.rows.slice(0,end+1)};
 const structures=WAVE_POLICY.thresholdsPct.map(thresholdPct=>researchWaveStructure({...prefix,thresholdPct}));
 const windows=EVENT_WAVE_WINDOWS.map(length=>{
  const from=Math.max(0,end-length+1),rows=prefix.rows.slice(from),missing=rows.filter(r=>r.close===null).length;
  return {length,start:rows[0].date,end:asOf,expectedCount:rows.length,observedCount:rows.length-missing,missingCount:missing,complete:rows.length===length&&missing===0,scales:structures.map(s=>{
   const events=s.segments.flatMap(x=>x.events).filter(e=>e.index>=from&&e.index<=end);
   return {thresholdPct:s.thresholdPct,observedEvents:events,absenceEstablished:false};
  })};
 });
 return {status:prefix.rows.at(-1).close===null?'MISSING_CUTOFF_PRICE':'DESCRIPTIVE_CONTEXT',asOf,features:researchWaveFeatures(prefix),impulses:researchImpulseCandidates(prefix),structure:structures.map(s=>({thresholdPct:s.thresholdPct,active:s.active})),windows};
}
export function reviewEventWaveContext(packet,eventId,input){
 const p=validateAnchors(packet);
 req(input?.ticker===p.ticker&&input.asOf===p.last_observation,'event and price scope mismatch');
 validateWaveInput({...input,thresholdPct:5});
 const observed=input.rows.filter(r=>r.close!==null);
 req(observed.length===p.observation_count&&observed[0]?.date===p.first_observation&&observed.at(-1)?.date===p.last_observation,'event and price observation scope mismatch');
 const event=p.events.find(e=>e.id===eventId);
 req(event&&event.observation_date>='2000-01-01','unknown event or outside research period');
 const oi=input.calendarSessions.indexOf(event.observation_date),ci=input.calendarSessions.indexOf(event.context_cutoff_date);
 req(oi>=0&&ci>=oi&&input.rows[oi]?.close>0&&input.rows[ci]?.close>0,'event session missing');
 const floor=input.calendarSessions.findIndex(d=>d>='2000-01-01');
 const scoped={...input,calendarSessions:input.calendarSessions.slice(floor),rows:input.rows.slice(floor)};
 return {format:'INVESTLAB_EVENT_WAVE_CONTEXT_V1',ticker:p.ticker,event:{...event},prior:snapshot(scoped,oi-floor-1),confirmationContext:snapshot(scoped,ci-floor),confirmationLagSessions:ci-oi,priorBasis:'STRICTLY_BEFORE_EVENT_OBSERVATION_DATE',confirmationBasis:'RETROSPECTIVE_THROUGH_EVENT_CONTEXT_CUTOFF',sourceScopeMatched:true,sourceIdentityVerified:false,calendarVerified:false,rightsVerified:false,firstAvailableVerified:false,backtestEligible:false,modelEligible:false,actualAlertsEnabled:false,riskScore:null,probability:null,requests:0,databaseWrites:0};
}
