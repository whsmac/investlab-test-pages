// Conventional impulse hypotheses only; not a full Elliott theory classifier.
import {analyzeWaves,WAVE_POLICY} from './wave-research.mjs';
import {buildCompletedWaveBars} from './wave-timeframes.mjs';
function candidate(pivots,rows,frame,thresholdPct){
 const out=[];
 for(const count of [3,4,5]){
  const p=pivots.slice(-(count+1));if(p.length!==count+1)continue;
  const direction=p[0].kind==='LOW'?'UP':'DOWN',sign=direction==='UP'?1:-1;
  if(!p.every((x,i)=>x.kind===((i%2===0)===(sign===1)?'LOW':'HIGH')))continue;
  const v=p.map(x=>sign*x.close);
  const l1=v[1]-v[0],l3=v[3]-v[2];
  // Wave 2 cannot exceed origin; wave 3 must exceed wave 1 end.
  if(!(l1>0&&v[2]>v[0]&&v[2]<v[1]&&l3>0&&v[3]>v[1]))continue;
  if(count>=4&&!(v[4]>v[1]&&v[4]<v[3]))continue; // no overlap in ordinary impulse
  if(count===5){
   const l5=v[5]-v[4];
   if(!(l5>0)||l3<Math.min(l1,l5))continue; // wave 3 not strictly shortest
  }
  // For incomplete structures, track breaches since the last pivot occurred, not just current price.
  const last=p.at(-1),boundary=count===3?p[1]:count===4?p[4]:null;
  const post=rows.filter(r=>r.date>last.date&&r.close!==null);
  const breach=boundary?post.find(r=>sign*r.close<=sign*boundary.close):null;
  out.push({frame,thresholdPct,direction,completedLegs:count,kind:'CONVENTIONAL_IMPULSE_CANDIDATE',pivots:p.map(x=>({date:x.date,confirmedDate:x.confirmedDate,close:x.close})),availableDate:last.confirmedDate,
    status:breach?'INVALIDATED':count===5?'COMPLETED_STRUCTURE':'CONDITIONAL',
    invalidationBoundary:boundary?{close:boundary.close,comparison:sign===1?'AT_OR_BELOW':'AT_OR_ABOVE',basis:count===3?'WAVE_4_NON_OVERLAP':'WAVE_5_CONTINUATION_ORIGIN'}:null,
    breachedDate:breach?.date??null,breachKnownDate:breach?(breach.date<last.confirmedDate?last.confirmedDate:breach.date):null,
    truncatedFifth:count===5?v[5]<=v[3]:null,probability:null});
 }
 return out;
}
export function researchImpulseCandidates(input){
 // Recompute from supplied exact cutoff rather than accept arbitrary externally labeled pivots.
 const result=[];
 for(const frame of ['DAY','WEEK','MONTH']){
  const bars=frame==='DAY'?input:buildCompletedWaveBars(input,frame);
  if(!bars.rows.length)continue;
  const asOf=bars.rows.at(-1).date;
  for(const thresholdPct of WAVE_POLICY.thresholdsPct){
   const r=analyzeWaves({ticker:input.ticker,calendarSessions:bars.calendarSessions,rows:bars.rows,asOf,thresholdPct});
   if(r.active)result.push(...candidate(r.active.pivots,bars.rows,frame,thresholdPct));
  }
 }
 return {format:'INVESTLAB_IMPULSE_HYPOTHESES_V1',ticker:input.ticker,asOf:input.asOf,candidates:result,interpretation:'UNVALIDATED_CONVENTIONAL_IMPULSE_ONLY',calendarVerified:false,firstAvailableVerified:false,modelEligible:false,alertsEnabled:false};
}
