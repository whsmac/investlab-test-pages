// Local regime review: reuse 11 event anchors, historical scenario references and 12 case validation.
import {recentMarketEventReview} from './shared-market-event-review.mjs';
import {validateResearchReference} from './research-scenario-reference.mjs';
import {readPatternCase} from './pattern-knowledge-case.mjs';
import {reviewForecastReferences} from './phase2-forecast-references.mjs';
import {readForecastCase} from './forecast-knowledge-case.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const required=['format','events','references','cases'],optional=['patternCases','longScenarios'];
const envelope=o=>o&&typeof o==='object'&&!Array.isArray(o)&&required.every(k=>Object.hasOwn(o,k))&&Object.keys(o).every(k=>required.includes(k)||optional.includes(k));
const req=(v,m)=>{if(!v)throw Error(m);},exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
export const REGIME_REVIEW_FORMAT='INVESTLAB_REGIME_CONTEXT_LOCAL_V1';
// Individual producer files are combined only inside the review tab. The user's synthetic-data
// declaration is not evidence of source authenticity. Legacy composite packets remain supported.
export function combineRegimeProducerPackets(packets,{consent=false}={}){
 req(consent===true&&Array.isArray(packets)&&packets.length>=1&&packets.length<=118&&new TextEncoder().encode(JSON.stringify(packets)).length<=2000000,'개별 파일 수·크기 및 합성 이용조건 확인');
 if(packets.length===1&&packets[0]?.format===REGIME_REVIEW_FORMAT)return packets[0];
 const out={format:REGIME_REVIEW_FORMAT,events:[],references:[],cases:[],patternCases:[],longScenarios:[]};
 for(const p of packets){
  switch(p?.format){
   case 'INVESTLAB_EVENT_ANCHORS_V1':out.events.push(p);break;
   case 'INVESTLAB_PATTERN_CASE_LOCAL_V1':out.patternCases.push({sample:true,packet:p});break;
   case 'INVESTLAB_FORECAST_REFERENCES_LOCAL_V1':out.longScenarios.push({sample:true,packet:p});break;
   case 'INVESTLAB_FORECAST_CASE_LOCAL_V1':out.cases.push(p);break;
   default:throw Error('09·10·11·12번 개별 내보내기 파일만 함께 선택하세요. 기존 묶음 파일은 단독으로 선택하세요.');
  }
 }
 req(out.events.length>=1&&out.events.length<=6&&out.patternCases.length<=50&&out.longScenarios.length<=12&&out.cases.length<=50,'11번 이벤트 파일 필요 · 모듈별 파일 한도 확인');
 return out;
}
// A shared index, date, model and horizon define one comparable condition.
// Matching summaries do not establish independent samples or publication timing.
function referencePairs(refs){
 const groups=new Map();
 for(const {module,reference:r} of refs){
  const key=JSON.stringify([r.ticker,r.asOf,r.model,r.horizon]);
  if(!groups.has(key))groups.set(key,{});
  groups.get(key)[module]=r;
 }
 const pairs=[];
 for(const group of groups.values()){
  const a=group['09'],b=group['10'];
  if(!a||!b)continue;
  const countDiffers=a.matchCount!==b.matchCount,medianDiffers=a.historicalMedianPct!==b.historicalMedianPct;
  pairs.push({pattern:a,longTerm:b,countDiffers,medianDiffers,
   status:countDiffers||medianDiffers?'conflict':'same-summary',independenceVerified:false});
 }
 return pairs.sort((a,b)=>a.pattern.asOf.localeCompare(b.pattern.asOf)||a.pattern.horizon-b.pattern.horizon||a.pattern.model.localeCompare(b.pattern.model));
}
export function reviewRegimeContext(p,{asOf,consent=false,days=30}={}){
 req(consent===true&&instant(asOf)!==null&&envelope(p)&&p.format===REGIME_REVIEW_FORMAT&&Array.isArray(p.references)&&p.references.length<=24&&Array.isArray(p.cases)&&p.cases.length<=50&&new TextEncoder().encode(JSON.stringify(p)).length<=2000000,'국면 검토 파일 조건 오류');
 const review=recentMarketEventReview(p.events,{asOf,consent:true,days,limit:100}),refKeys=new Set(),caseKeys=new Set();
 const refs=p.references.map(x=>{
  req(exact(x,['module','reference'])&&['09','10'].includes(x.module),'참고 모듈 선언 오류');
  const r=validateResearchReference(x.reference),key=JSON.stringify([x.module,r.ticker,r.asOf,r.horizon,r.model]);
  req(r.sample===true&&r.asOf<=new Date(instant(asOf)).toISOString().slice(0,10)&&!refKeys.has(key),'합성 참고자료 및 중복/기준일 오류');refKeys.add(key);return {...x,reference:r};
 });
 const cases=p.cases.map(x=>{const r=readForecastCase(x,{asOf}),c=r.packet.case,key=JSON.stringify([c.ticker,c.mode,c.seriesId,c.version]);req(!caseKeys.has(key),'예측성과 사례 중복');caseKeys.add(key);return {key,...r};});
 // Optional explicitly declared synthetic 09 case summaries. No producer authenticity is claimed.
 const rawPatterns=Object.hasOwn(p,'patternCases')?p.patternCases:[];
 req(Array.isArray(rawPatterns)&&rawPatterns.length<=50,'개별 유사사례 범위 오류');
 const patternKeys=new Set();
 const patterns=rawPatterns.map(x=>{
  req(exact(x,['sample','packet'])&&x.sample===true,'합성 개별 사례 선언 필요');
  const r=readPatternCase(x.packet,{asOf,consent:true}),c=r.packet.case,s=c.selected;
  req(c.searchFrom>='2000-01-01','2000년 이후 연구 범위 필요');
  const key=JSON.stringify([c.ticker,c.queryStart,c.queryEnd,c.searchFrom,c.horizon,s.start,s.end,s.outcomeEnd]);
  req(!patternKeys.has(key),'같은 개별 유사사례 중복 또는 충돌');patternKeys.add(key);
  return {key,...r};
 });
 // 10's existing scenario-reference archive is separate from the earlier generic historical summary.
 const rawLong=Object.hasOwn(p,'longScenarios')?p.longScenarios:[],longKeys=new Set();
 req(Array.isArray(rawLong)&&rawLong.length<=12,'중장기 가상 전망 자료 범위 오류');
 const longScenarios=rawLong.map(x=>{
  req(exact(x,['sample','packet'])&&x.sample===true,'합성 중장기 가상 전망 선언 필요');
  const r=reviewForecastReferences(x.packet,null,{asOf,consent:true}),c=r.context,key=JSON.stringify([c.ticker,c.id]);
  req(c.baseDate>='2000-01-01'&&!longKeys.has(key),'2000년 이후 전망 ID 중복 또는 충돌');longKeys.add(key);
  return {key,packet:structuredClone(x.packet),...r};
 });
 const rows=review.rows.map(e=>{
  const near=(d)=>Math.abs(Date.parse(d)-Date.parse(e.observationDate))<=7*86400000;
  const relatedRefs=refs.filter(x=>x.reference.ticker===e.ticker&&near(x.reference.asOf)).map(x=>({...x,timing:x.reference.asOf<e.observationDate?'before-observation':x.reference.asOf>e.confirmationDate?'after-confirmation':'same-or-between-dates',availableAtEvent:null,independentSourceVerified:false}));
  const phase=d=>d<e.observationDate?'before':d>e.confirmationDate?'after':'during';
  const utc=t=>new Date(instant(t)).toISOString().slice(0,10);
  const relatedCases=cases.filter(x=>x.packet.case.ticker===e.ticker&&near(x.packet.case.targetDate)).map(x=>({...x,confirmationAfterTarget:e.confirmationDate>x.packet.case.targetDate,
   recordPhase:x.packet.case.mode==='declared-issued'?phase(utc(x.packet.case.recordedAt)):'simulation',
   outcomePhase:phase(utc(x.packet.case.targetAvailableAt)),availableAtEvent:null}));
  const relatedPatterns=patterns.filter(x=>x.packet.case.ticker===e.ticker&&near(x.packet.case.queryEnd)).map(x=>({...x,timing:x.packet.case.queryEnd<e.observationDate?'before-observation':x.packet.case.queryEnd>e.confirmationDate?'after-confirmation':'same-or-between-dates',availableAtEvent:null,independentSourceVerified:false}));
  const relatedLongScenarios=longScenarios.filter(x=>x.context.ticker===e.ticker&&near(x.context.baseDate)).map(x=>({...x,timing:x.context.baseDate<e.observationDate?'before-observation':x.context.baseDate>e.confirmationDate?'after-confirmation':'same-or-between-dates',availableAtEvent:null,independentSourceVerified:false}));
  // Dates refer to the linked research, not to independently verified publication.
  const contextDates=[...relatedRefs.map(x=>x.reference.asOf),...relatedPatterns.map(x=>x.packet.case.queryEnd),...relatedLongScenarios.map(x=>x.context.baseDate)];
  const contextTiming={before:0,during:0,after:0};
  for(const d of contextDates)contextTiming[phase(d)]++;
  return {event:e,referencePairs:referencePairs(relatedRefs),forecastResults:commonForecastResults(relatedCases),contextTiming,relatedRefs,relatedCases,relatedPatterns,relatedLongScenarios,actualRegime:null,trendReversalVerified:false,causalityVerified:false,actualProbability:null};
 });
 return {rows,asOf,coverage:review.coverage,windowCalendarDays:7,actualAlertsEnabled:false,modelEligible:false,popupEligible:false,notices:[]};
}

// Compare only the same forecast opportunity and observed vintage. Keep all
// original files available even when a model has multiple candidate versions.
function commonForecastResults(cases){
 const groups=new Map();
 for(const item of cases){
  const c=item.packet.case;
  const key=JSON.stringify([c.ticker,c.mode,c.baseDate,c.targetDate,instant(c.issuedAt),instant(c.inputAvailableThrough)]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(item);
 }
 const results=[];
 for(const items of groups.values()){
  if(items.length<2)continue;
  const first=items[0].packet.case;
  const same=items.every(({packet:{case:c}})=>c.baseClose===first.baseClose&&c.observedClose===first.observedClose&&
   c.baseSourceRef===first.baseSourceRef&&c.targetSourceRef===first.targetSourceRef&&
   instant(c.baseAvailableAt)===instant(first.baseAvailableAt)&&instant(c.targetAvailableAt)===instant(first.targetAvailableAt));
  const unique=new Set(items.map(x=>x.packet.case.modelId)).size===items.length;
  const finite=items.every(x=>[x.actualReturnPct,x.predictedReturnPct,x.errorPctPoints].every(Number.isFinite));
  const status=!finite?'nonfinite':!same?'observation-conflict':!unique?'multiple-versions':'comparable';
  const models=status==='comparable'?items.map(x=>{
   const c=x.packet.case;
   const recorded=instant(c.recordedAt),issued=instant(c.issuedAt);
   return {modelId:c.modelId,modelVersion:c.modelVersion,seriesId:c.seriesId,version:c.version,
    recordedAt:new Date(recorded).toISOString(),recordPhase:x.recordPhase,
    atIssue:c.mode==='declared-issued'&&recorded===issued,
    delaySeconds:c.mode==='declared-issued'?(recorded-issued)/1000:null,
    predictedReturnPct:x.predictedReturnPct,errorPctPoints:x.errorPctPoints,directionMatch:x.directionMatch};
  }).sort((a,b)=>a.modelId.localeCompare(b.modelId)):[];
  results.push({baseDate:first.baseDate,targetDate:first.targetDate,mode:first.mode,issuedAt:new Date(instant(first.issuedAt)).toISOString(),
   inputThrough:new Date(instant(first.inputAvailableThrough)).toISOString(),outcomePhase:items[0].outcomePhase,
   preEventAtIssueCount:status==='comparable'&&first.mode==='declared-issued'?models.filter(m=>m.recordPhase==='before'&&m.atIssue).length:null,
   status,models,actualReturnPct:models.length?items[0].actualReturnPct:null,rankingAllowed:false});
 }
 return results.sort((a,b)=>b.targetDate.localeCompare(a.targetDate)||b.issuedAt.localeCompare(a.issuedAt)||b.inputThrough.localeCompare(a.inputThrough)||a.mode.localeCompare(b.mode));
}
