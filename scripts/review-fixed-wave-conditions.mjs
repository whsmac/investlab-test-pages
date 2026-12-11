// Fixed-calendar local retrospective condition study; not a forecasting model.
import {isDeepStrictEqual} from 'node:util';
import {planAnchors} from './plan-short-profile-anchors.mjs';
import {auditIndexHistory,parseIndexCsv} from './audit-index-history.mjs';
import {researchWaveFeatures} from '../src/analysis/wave-features.mjs';
import {researchWaveStructure} from '../src/analysis/wave-structure.mjs';
export const WAVE_CONDITIONS=Object.freeze(['upAmplitudeWeakens','upSpeedSlows','downAmplitudeExpands','downSpeedAccelerates','bearishRsiDivergence','bearishMacdDivergence','risingConvergence','belowRisingSupport']);
const unknown=()=>Object.fromEntries(WAVE_CONDITIONS.map(k=>[k,null]));
const ratio=(n,d)=>d?n/d:null;
function conditions(prefix){
 const f=researchWaveFeatures(prefix).frames[0].scales.find(s=>s.thresholdPct===5).features;
 const s=researchWaveStructure({...prefix,thresholdPct:5}).active?.support;
 if(!f)return unknown();
 return {upAmplitudeWeakens:f.upComparison?f.upComparison.amplitudeRatio<1:null,upSpeedSlows:f.upComparison?f.upComparison.speedRatio<1:null,downAmplitudeExpands:f.downComparison?f.downComparison.amplitudeRatio>1:null,downSpeedAccelerates:f.downComparison?f.downComparison.speedRatio>1:null,bearishRsiDivergence:f.highDivergence?.rsi?.divergence??null,bearishMacdDivergence:f.highDivergence?.macd?.divergence??null,risingConvergence:f.risingWedgeCandidate?.risingConvergence??null,belowRisingSupport:s?.evaluated?s.below:null};
}
function summarize(windows,key){
 const valid=windows.filter(w=>w.outcome!==null),count=(outcome,value)=>valid.filter(w=>w.outcome===outcome&&w.conditions[key]===value).length;
 const tp=count(true,true),fp=count(false,true),fn=count(true,false),tn=count(false,false),unknownEvent=count(true,null),unknownNonEvent=count(false,null),event=tp+fn+unknownEvent,nonEvent=fp+tn+unknownNonEvent,known=tp+fp+fn+tn;
 return {key,known,coverage:ratio(known,valid.length),tp,fp,fn,tn,unknownEvent,unknownNonEvent,event,nonEvent,knownRecall:ratio(tp,tp+fn),knownFalsePositiveRate:ratio(fp,fp+tn),knownPrecision:ratio(tp,tp+fp),recallBounds:event?[tp/event,(tp+unknownEvent)/event]:null,falsePositiveBounds:nonEvent?[fp/nonEvent,(fp+unknownNonEvent)/nonEvent]:null,knownBaseline:ratio(tp+fn,known),sampleGate:known>=50&&tp+fn>=10&&fp+tn>=10&&tp+fp>=10&&fn+tn>=10&&known===valid.length};
}
export function reviewFixedWaveConditions(calendar,inputs,envelope,{localResearchConfirmed=false}={}){
 if(!envelope?.plan)throw Error('wave plan required');
 const {ticker,window,horizon,thresholdPct,alertThresholdPct}=envelope.plan;
 const expected=planAnchors(calendar,{ticker,window,horizon,thresholdPct,alertThresholdPct,startDate:envelope.startDate,endDate:envelope.endDate});
 if(!isDeepStrictEqual(envelope,expected))throw Error('wave plan mismatch');
 const audit=auditIndexHistory(calendar,inputs,{localResearchConfirmed});
 if(audit.series.NDX.extra.length||audit.series.SPX.extra.length)throw Error('price dates outside calendar');
 const map=parseIndexCsv(inputs[ticker].csv),sessions=calendar.sessions,rows=sessions.map(date=>({date,close:map.get(date)??null})),ix=new Map(sessions.map((d,i)=>[d,i]));
 const windows=envelope.slots.map(slot=>{
  const i=ix.get(slot.anchor),anchor=rows[i],query=rows.slice(Math.max(0,i-window+1),i+1);
  const missingQuery=query.length<window||query.some(r=>r.close===null);
  const vals=anchor.close===null||missingQuery?unknown():conditions({ticker,calendarSessions:sessions,asOf:slot.anchor,rows:rows.slice(0,i+1)});
  const future=slot.expectedOutcomeSessions.map(d=>map.get(d)??null);
  const status=anchor.close===null?'MISSING_ANCHOR':missingQuery?'MISSING_QUERY_SESSIONS':slot.pendingCalendarTail?'PENDING_CALENDAR_TAIL':future.some(v=>v===null)?'MISSING_OUTCOME_SESSIONS':'OUTCOME_OBSERVED';
  const outcome=status==='OUTCOME_OBSERVED'?future.some(v=>v/anchor.close-1<=-thresholdPct/100+1e-12):null;
  return {anchor:slot.anchor,outcomeEnd:slot.expectedOutcomeSessions.at(-1)??null,status,outcome,conditions:vals};
 });
 return {format:'INVESTLAB_FIXED_WAVE_CONDITIONS_V1',ticker,window,horizon,thresholdPct,calendarHash:envelope.calendarHash,planHash:envelope.planHash,sourceHashes:audit.sourceHashes,policy:'DAILY_FIXED_5_PERCENT_CLOSE_ONLY',eventDefinition:'ANY_FUTURE_SESSION_CLOSE_AT_OR_BELOW_FIXED_ANCHOR_DECLINE',planned:windows.length,outcomesObserved:windows.filter(w=>w.outcome!==null).length,windows,metrics:WAVE_CONDITIONS.map(k=>summarize(windows,k)),calendarVerified:false,rightsVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,preregistrationVerified:false,backtestEligible:false,modelPromotionAllowed:false,publicReleaseAllowed:false,actualAlertsEnabled:false,requests:0,databaseWrites:0};
}
