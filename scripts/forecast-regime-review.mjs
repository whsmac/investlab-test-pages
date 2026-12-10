// Fixture-only regime evidence and stratification. No live risk score or model promotion.
import {hash} from './forecast-record-prototype.mjs';
import {reviewCohort,forecastMetrics} from './forecast-cohort-review.mjs';
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.slice().sort().join('|');
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const utc=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const key=i=>hash([i.modelVersion,i.modelCommit,i.parametersHash]);
export const REGIME_POLICY=Object.freeze({version:'fixture-regime-v1',trendLookback:60,trendBoundaryPct:5,volLookback:20,volBoundaryPct:25,annualization:252});
const fields=['ticker','anchor','calendarHash','capturedAt','rows','mode'];
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function require(ok,msg){if(!ok)throw Error(msg);}
export function classifyRegime(e,issues){
 require(Array.isArray(issues)&&issues.length>=2,'paired issues required');
 if(!e)return {status:'MISSING_EVIDENCE',trend:'UNKNOWN',volatility:'UNKNOWN'};
 require(exact(e,fields)&&e.mode==='SYNTHETIC_PROTOCOL_ONLY'&&['NDX','SPX'].includes(e.ticker)&&day(e.anchor)&&hex(e.calendarHash)&&utc(e.capturedAt),'evidence shape');
 require(Array.isArray(e.rows)&&e.rows.length<=61,'evidence row count');
 let prior='';
 for(const r of e.rows){
  require(exact(r,['date','close','closeAt'])&&day(r.date)&&utc(r.closeAt)&&r.closeAt.slice(0,10)===r.date&&r.date>prior&&r.date<=e.anchor&&Number.isFinite(r.close)&&r.close>0&&r.closeAt<=e.capturedAt,'evidence observation chronology');
  prior=r.date;
 }
 const unknown=status=>({status,trend:'UNKNOWN',volatility:'UNKNOWN'});
 if(!issues.every(i=>i.ticker===e.ticker&&i.observedThrough===e.anchor&&i.calendarHash===e.calendarHash))return unknown('SOURCE_OR_CALENDAR_MISMATCH');
 const last=e.rows.at(-1);
 if(!last||last.date!==e.anchor||!issues.every(i=>i.referenceClose===last.close&&i.observationCloseAt===last.closeAt))return unknown('REFERENCE_MISMATCH');
 if(!issues.every(i=>e.capturedAt<i.issuedAt))return unknown('AFTER_ISSUANCE');
 if(e.rows.length<61)return unknown('INSUFFICIENT_HISTORY');
 // A fixture calendar hash is not proof of uninterrupted exchange sessions.
 const trendReturnPct=100*(last.close/e.rows[0].close-1);
 const tail=e.rows.slice(-21),returns=tail.slice(1).map((r,i)=>Math.log(r.close/tail[i].close));
 const avg=mean(returns),volPct=100*Math.sqrt(returns.reduce((s,x)=>s+(x-avg)**2,0)/(returns.length-1)*REGIME_POLICY.annualization);
 if(!Number.isFinite(trendReturnPct)||!Number.isFinite(volPct))return unknown('NONFINITE_FEATURE');
 const trend=trendReturnPct+1e-9>=5?'UP':trendReturnPct-1e-9<=-5?'DOWN':'SIDEWAYS',volatility=volPct>=25?'HIGH':'LOWER';
 return {status:'FIXTURE_CLASSIFIED',trend,volatility,trendReturnPct,volPct,evidenceHash:hash(e),calendarCompletenessVerified:false,firstAvailableVerified:false};
}
export function reviewRegimes(records,expectedHead,plan,evidence,expectedEvidenceHash){
 require(Array.isArray(evidence)&&evidence.length<=plan.anchors.length&&hex(expectedEvidenceHash)&&hash(evidence)===expectedEvidenceHash,'explicit evidence checkpoint mismatch');
 const base=reviewCohort(records,expectedHead,plan),byDate=new Map(),anchors=new Set(plan.anchors);
 for(const e of evidence){require(e&&anchors.has(e.anchor)&&!byDate.has(e.anchor),'evidence scope/duplicate');byDate.set(e.anchor,e);}
 const models=plan.models.map(key),issueMap=new Map(),outcomes=new Map();
 for(const r of records){if(r.kind==='ISSUE'){const i=r.payload;if(i.ticker===plan.ticker&&i.horizon===plan.horizon&&i.prediction.thresholdPct===plan.eventThresholdPct&&models.includes(key(i)))issueMap.set(i.observedThrough+'|'+key(i),r);}else outcomes.set(r.payload.issueHash,r.payload.result);}
 const groups=new Map(),assignments=[];
 const buckets=['UP','DOWN','SIDEWAYS'].flatMap(t=>['HIGH','LOWER'].map(v=>t+'_'+v)).concat('UNKNOWN');
 for(const b of buckets)groups.set(b,models.map(()=>[]));
 for(const a of base.audit.filter(a=>a.status==='PAIRED')){
  const rows=models.map(m=>issueMap.get(a.date+'|'+m));
  const r=classifyRegime(byDate.get(a.date),rows.map(x=>x.payload));
  const bucket=r.status==='FIXTURE_CLASSIFIED'?r.trend+'_'+r.volatility:'UNKNOWN';
  assignments.push({date:a.date,bucket,...r});
  rows.forEach((x,j)=>groups.get(bucket)[j].push({issue:x.payload,outcome:outcomes.get(x.hash)}));
 }
 const segments=buckets.map(bucket=>{const rows=groups.get(bucket),n=rows[0].length,events=rows[0].filter(r=>r.outcome.actual===1).length;return {bucket,n,eventCount:events,minimumSampleMet:bucket!=='UNKNOWN'&&n>=50&&events>=10,models:plan.models.map((m,j)=>({...m,metrics:forecastMetrics(rows[j],plan.decisionThreshold)}))};});
 return {format:'INVESTLAB_FORECAST_REGIME_FIXTURE_V1',mode:'SYNTHETIC_PROTOCOL_ONLY',policy:REGIME_POLICY,policyHash:hash(REGIME_POLICY),evidenceCheckpoint:expectedEvidenceHash,cohort:base,assignments,segments,classifiedCount:assignments.filter(x=>x.bucket!=='UNKNOWN').length,unknownCount:assignments.filter(x=>x.bucket==='UNKNOWN').length,calendarCompletenessVerified:false,firstAvailableVerified:false,planPreregistrationVerified:false,actualEvaluatedWindows:0,backtestEligible:false,actualAlertsEnabled:false,modelPromotionAllowed:false};
}
