// Research-only declared normalized components. No calibration, automatic risk direction or live ranking.
import {CORE_INDICATORS,RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const RISK_COMPONENT_FORMAT='INVESTLAB_DECLARED_DOMAIN_COMPONENTS_V1';
export const RISK_COMPONENT_WEIGHTS=Object.freeze({level:30,speed:25,acceleration:15,duration:15,cooccurrence:15});
const keys=Object.keys(RISK_COMPONENT_WEIGHTS);
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const txt=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500;
const finite=Number.isFinite;
export function reviewRiskComponents(packet,{ticker,snapshot,now}={}){
 const base={ticker,asOf:snapshot.asOf,weights:RISK_COMPONENT_WEIGHTS,actualRiskScore:null,actualRanking:null,sourceVerified:false,calibrated:false,independentSourcesVerified:false,modelEligible:false,actualAlertsEnabled:false};
 const blank=d=>({...d,researchScore:null,reason:'not-declared',components:null});
 if(packet===undefined)return {...base,status:'not-declared',domains:RISK_DOMAINS.map(blank),topFive:[],comparableCount:0,boundaryTie:false};
 req(exact(packet,['format','ticker','asOf','recordedAt','method','domains'])&&packet.format===RISK_COMPONENT_FORMAT&&['NDX','SPX'].includes(ticker)&&packet.ticker===ticker&&packet.asOf===snapshot.asOf&&instant(packet.asOf)!==null&&instant(packet.recordedAt)!==null&&instant(now)!==null&&instant(packet.recordedAt)>=instant(packet.asOf)&&instant(packet.recordedAt)<=instant(now)&&txt(packet.method),'구성점수 기준·방법 오류');
 req(Array.isArray(packet.domains)&&packet.domains.length<=16&&new Set(packet.domains.map(d=>d?.domainId)).size===packet.domains.length,'구성점수 분야 중복/범위 오류');
 const map=new Map(),registry=new Map(CORE_INDICATORS.map(i=>[i.id,i])),available=new Map(snapshot.indicators.filter(i=>i.status==='available-for-review').map(i=>[i.id,i]));
 for(const d of packet.domains){
  req(exact(d,['domainId','components','support','counter'])&&RISK_DOMAINS.some(x=>x.id===d.domainId)&&exact(d.components,keys),'구성점수 분야/구성 오류');
  for(const k of keys)req(d.components[k]===null||(finite(d.components[k])&&d.components[k]>=0&&d.components[k]<=100),'구성점수는 0~100 또는 미확인');
  for(const list of [d.support,d.counter])req(Array.isArray(list)&&list.length<=40&&new Set(list.map(x=>x?.indicatorId)).size===list.length&&list.every(x=>exact(x,['indicatorId','note'])&&registry.get(x.indicatorId)?.domainId===d.domainId&&txt(x.note)),'분야별 근거 연결 오류');
  const all=CORE_INDICATORS.filter(i=>i.domainId===d.domainId),refs=[...d.support,...d.counter],ind=all.map(i=>available.get(i.id));
  // Complete coverage is a conservative research gate, not a calibrated scoring rule.
  const reason=keys.some(k=>d.components[k]===null)?'component-missing':ind.some(i=>!i)?'indicator-unavailable':!d.support.length||!d.counter.length?'evidence-missing':refs.some(e=>!available.has(e.indicatorId))?'evidence-unavailable':ind.some(i=>!finite(i.changePerCalendarDay)||!finite(i.accelerationPerCalendarDaySquared)||!finite(i.streakCalendarDays))?'history-incomplete':null;
  const researchScore=reason===null?keys.reduce((s,k)=>s+d.components[k]*RISK_COMPONENT_WEIGHTS[k],0)/100:null;
  map.set(d.domainId,{components:{...d.components},researchScore,reason,support:structuredClone(d.support),counter:structuredClone(d.counter)});
 }
 const domains=RISK_DOMAINS.map(d=>({...blank(d),...map.get(d.id)}));
 const comparableCount=domains.filter(d=>d.researchScore!==null).length;
 const sorted=comparableCount===16?[...domains].sort((a,b)=>b.researchScore-a.researchScore||a.id.localeCompare(b.id)):[];
 // Do not imply a unique fifth place if scores are tied across the cutoff.
 const boundaryTie=sorted.length===16&&Math.abs(sorted[4].researchScore-sorted[5].researchScore)<1e-9;
 return {...base,method:packet.method,recordedAt:packet.recordedAt,status:comparableCount!==16?'incomplete':boundaryTie?'boundary-tie':'research-ranking',domains,comparableCount,boundaryTie,topFive:boundaryTie?[]:sorted.slice(0,5).map(d=>({id:d.id,label:d.label,researchScore:d.researchScore}))};
}
