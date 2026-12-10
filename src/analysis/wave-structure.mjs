// Close-only causal structure conditions, research candidates, not alerts.
import {analyzeWaves,WAVE_POLICY} from './wave-research.mjs';
export const STRUCTURE_POLICY=Object.freeze({version:'structure-v1',nearPct:1,rejectPct:3,attemptBars:10,supportBreakPct:1});
function segmentConditions(segment,rows){
 const events=[],attempts=[],pivots=segment.pivots;let next=0,high=null,lows=[],attempt=null,armed=true,line=null,priorBelow=null,belowRun=0,belowSince=null;
 const closeAttempt=(status,r)=>{if(!attempt)return;const e={...attempt,status,endDate:r.date,endIndex:r.index};attempts.push(e);if(['REJECTED_BELOW_RESISTANCE','FAILED_BREAKOUT'].includes(status))events.push({kind:status,date:r.date,index:r.index,referenceDate:attempt.referenceDate,referenceConfirmedDate:attempt.referenceConfirmedDate,attemptDate:attempt.startDate,breakoutDate:attempt.breakoutDate,referenceClose:attempt.referenceClose,close:r.close});attempt=null;armed=false;};
 const activate=(p,r)=>{
  if(p.kind==='HIGH'){
   if(attempt)closeAttempt('REFERENCE_REPLACED',r);
   high=p;armed=true;
  }else{
   lows=[...lows,p].slice(-2);
   const [a,b]=lows;line=null;priorBelow=null;belowRun=0;belowSince=null;
   if(a&&b&&b.close>a.close)line={a,b,slope:Math.log(b.close/a.close)/(b.sessionIndex-a.sessionIndex)};
  }
 };
 for(const r of rows){
  // Evaluate pre-existing reference first; newly confirmed pivots cannot retroactively signal.
  if(high&&r.index>high.confirmedIndex){
   const near=high.close*(1-STRUCTURE_POLICY.nearPct/100),floor=high.close*(1-STRUCTURE_POLICY.rejectPct/100);
   if(attempt){
    if(r.close>high.close&&!attempt.breakoutDate)attempt.breakoutDate=r.date;
    if(r.close<=floor)closeAttempt(attempt.breakoutDate?'FAILED_BREAKOUT':'REJECTED_BELOW_RESISTANCE',r);
    else if(r.index-attempt.startIndex>=STRUCTURE_POLICY.attemptBars)closeAttempt('EXPIRED',r);
   }else if(!armed&&r.close<=floor)armed=true;
   else if(armed&&r.close>=near)attempt={referenceDate:high.date,referenceConfirmedDate:high.confirmedDate,referenceClose:high.close,startDate:r.date,startIndex:r.index,breakoutDate:r.close>high.close?r.date:null};
  }
  if(line&&r.index>line.b.confirmedIndex){
   const level=line.b.close*Math.exp(line.slope*(r.index-line.b.sessionIndex));
   const below=Math.log(r.close)-Math.log(line.b.close)-line.slope*(r.index-line.b.sessionIndex)<=Math.log(1-STRUCTURE_POLICY.supportBreakPct/100);
   if(below){belowRun++;belowSince??=r.date;if(priorBelow!==true)events.push({kind:priorBelow===false?'RISING_SUPPORT_BREAK':'BELOW_SUPPORT_AT_FIRST_OBSERVATION',date:r.date,index:r.index,referenceDates:[line.a.date,line.b.date],referenceConfirmedDate:line.b.confirmedDate,close:r.close,level:Number.isFinite(level)?level:null});}
   else{belowRun=0;belowSince=null;}
   priorBelow=below;
  }
  while(next<pivots.length&&pivots[next].confirmedIndex===r.index)activate(pivots[next++],r);
 }
 const last=rows.at(-1);
 const support=line?{referenceDates:[line.a.date,line.b.date],referenceConfirmedDate:line.b.confirmedDate,evaluated:priorBelow!==null,below:priorBelow,belowRunBars:belowRun,belowSince,asOf:last.date}:null;
 return {startDate:segment.startDate,endDate:segment.endDate,events,attempts,active:{referenceHigh:high?{date:high.date,confirmedDate:high.confirmedDate,close:high.close}:null,openAttempt:attempt,support,asOf:last.date}};
}
export function researchWaveStructure(input){
 const wave=analyzeWaves(input);
 const ix=new Map(input.rows.map((r,index)=>[r.date,index]));
 const segments=wave.segments.map(s=>segmentConditions(s,input.rows.slice(ix.get(s.startDate),ix.get(s.endDate)+1).map((r,i)=>({...r,index:ix.get(s.startDate)+i}))));
 return {format:'INVESTLAB_WAVE_STRUCTURE_V1',ticker:wave.ticker,asOf:wave.asOf,thresholdPct:wave.thresholdPct,policy:STRUCTURE_POLICY,segments,active:wave.active?segments.at(-1).active:null,calendarVerified:false,firstAvailableVerified:false,modelEligible:false,alertsEnabled:false};
}
