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
  const relatedCases=cases.filter(x=>x.packet.case.ticker===e.ticker&&near(x.packet.case.targetDate)).map(x=>({...x,confirmationAfterTarget:e.confirmationDate>x.packet.case.targetDate}));
  const relatedPatterns=patterns.filter(x=>x.packet.case.ticker===e.ticker&&near(x.packet.case.queryEnd)).map(x=>({...x,timing:x.packet.case.queryEnd<e.observationDate?'before-observation':x.packet.case.queryEnd>e.confirmationDate?'after-confirmation':'same-or-between-dates',availableAtEvent:null,independentSourceVerified:false}));
  const relatedLongScenarios=longScenarios.filter(x=>x.context.ticker===e.ticker&&near(x.context.baseDate)).map(x=>({...x,timing:x.context.baseDate<e.observationDate?'before-observation':x.context.baseDate>e.confirmationDate?'after-confirmation':'same-or-between-dates',availableAtEvent:null,independentSourceVerified:false}));
  return {event:e,relatedRefs,relatedCases,relatedPatterns,relatedLongScenarios,actualRegime:null,trendReversalVerified:false,causalityVerified:false,actualProbability:null};
 });
 return {rows,asOf,coverage:review.coverage,windowCalendarDays:7,actualAlertsEnabled:false,modelEligible:false,popupEligible:false,notices:[]};
}
