import {checkedOverviewSummary} from './overview-case-statistics.mjs';
// One snapshot, one anchor: actual observed closes and descriptive historical median paths.
import {RESEARCH_MODEL_DEFINITIONS} from './phase2-model-definitions.mjs';
import {REVIEW_PROFILES} from './local-factorial-review.mjs';
import {FACTORIAL_POLICY} from './wave-factorial.mjs';
import {parseResearchInstant as instant,researchPeriodLabel} from './phase2-common-contracts.mjs';
const finite=Number.isFinite;
const req=(ok,m)=>{if(!ok)throw Error(m);};
const day=d=>typeof d==='string'&&instant(d+'T00:00:00Z')!==null;
export const OVERVIEW_PERIODS=Object.freeze({short:'1개월',long:'3개월',half:'6개월',year:'1년'});
export const OVERVIEW_HISTORY_SESSIONS=Object.freeze([5,10,20,60,120,240]);
// Existing factorial profiles have 63/126/252 candidate observations. Never relabel them
// as the approved 60/120/240 count or alter the underlying historical model.
export function overviewPeriodDisplay(period){
 if(!Object.hasOwn(REVIEW_PROFILES,period)||!Object.hasOwn(OVERVIEW_PERIODS,period))return null;const cfg=REVIEW_PROFILES[period],label=OVERVIEW_PERIODS[period];
 const standard=Object.fromEntries([20,60,120,240].map(n=>[researchPeriodLabel(n),n]))[label];
 return {label,standard,horizon:cfg.horizon,legacy:cfg.horizon!==standard,text:label+(cfg.horizon===standard?' ('+cfg.horizon+'관측일)':' 연구 (기존 '+cfg.horizon+'관측일)')};
}
export function buildOverviewPath(snapshot,{period='short',modelIds=['A','B','C','D'],historyCount=252}={}){
 req(['NDX','SPX'].includes(snapshot?.ticker)&&day(snapshot.asOf)&&finite(snapshot.close)&&snapshot.close>0,'기준 지수 또는 종가 오류');
 req(Object.hasOwn(REVIEW_PROFILES,period)&&Array.isArray(modelIds)&&new Set(modelIds).size===modelIds.length&&modelIds.every(x=>RESEARCH_MODEL_DEFINITIONS.some(m=>m.id===x))&&[...OVERVIEW_HISTORY_SESSIONS,63,126,252].includes(historyCount),'전망 조회조건 오류');
 const history=snapshot.recent;
 req(Array.isArray(history)&&history.length>0&&history.length<=252&&history.every((r,i)=>day(r.date)&&(r.close===null||finite(r.close)&&r.close>0)&&(!i||r.date>history[i-1].date))&&history.at(-1).date===snapshot.asOf&&history.at(-1).close===snapshot.close,'관측과 전망 기준 불일치');
 const p=snapshot.periods?.find(x=>x.id===period),cfg=REVIEW_PROFILES[period];
 req(p&&p.horizon===cfg.horizon&&p.window===cfg.window&&p.thresholdPct===cfg.thresholdPct&&Array.isArray(p.models)&&new Set(p.models.map(m=>m.id)).size===p.models.length,'전망 기간 설정 오류');
 const convert=r=>snapshot.close*(1+r/100);
 const profiles=RESEARCH_MODEL_DEFINITIONS.map(d=>{
  const m=p.models.find(x=>x.id===d.id),path=m?.medianPath;
  const enough=Number.isInteger(m?.count)&&m.count>=FACTORIAL_POLICY.minMatches&&m.count<=FACTORIAL_POLICY.maxMatches;
  const valid=Object.hasOwn(FACTORIAL_POLICY.models,d.id)&&enough&&Array.isArray(path)&&path.length===p.horizon&&Array.from(path).every(x=>finite(x)&&x>-100&&finite(convert(x))&&convert(x)>0)&&finite(m.terminal)&&Math.abs(m.terminal-path.at(-1))<=1e-8&&finite(m.frequency)&&m.frequency>=0&&m.frequency<=1;
  return {id:d.id,label:d.label,count:Number.isInteger(m?.count)?m.count:null,available:valid,reason:valid?'과거 유사사례 중앙 경로':m?'표본 또는 경로 부족':'연구모델 미연결',selected:modelIds.includes(d.id),terminal:valid?m.terminal:null,endIndex:valid?convert(m.terminal):null,frequency:valid?m.frequency:null,path:valid?path:null,statistics:valid?checkedOverviewSummary(m.statistics,{count:m.count,horizon:p.horizon,thresholdPct:p.thresholdPct,terminal:m.terminal,frequency:m.frequency}):null};
 });
 const active=profiles.filter(m=>m.available&&m.selected);
 const observed=history.slice(-historyCount).map(r=>({date:r.date,observed:r.close,phase:'observed'}));
 const anchor=observed.at(-1);
 for(const m of active)anchor[m.id]=snapshot.close;
 const rows=[...observed];
 if(active.length)for(let i=0;i<p.horizon;i++)rows.push({date:'D+'+(i+1),observed:null,phase:'scenario',...Object.fromEntries(active.map(m=>[m.id,convert(m.path[i])]))});
 return {ticker:snapshot.ticker,asOf:snapshot.asOf,baseClose:snapshot.close,period,horizon:p.horizon,thresholdPct:p.thresholdPct,status:p.status,profiles,active,rows,anchorIndex:observed.length-1,historyFrom:observed[0].date,historyCount:observed.length,observedValueCount:observed.filter(r=>finite(r.observed)).length,missingObservationCount:observed.filter(r=>r.observed===null).length,scenarioAvailable:active.length>0,calendarVerified:false,modelEligible:false,actualAlertsEnabled:false};
}

// The spread across selected historical medians is not a forecast interval.
export function describeOverviewPaths(path){
 const {active,baseClose,horizon}=path;
 const models=active.map(m=>{
  let peak=0,peakStep=0,worst=0,from=null,to=null;
  for(const [i,value] of m.path.entries()){
   if(value>peak){peak=value;peakStep=i+1;}
   const drop=100*((100+value)/(100+peak)-1);
   if(drop<worst){worst=drop;from=peakStep;to=i+1;}
  }
  return {id:m.id,label:m.label,worst,from,to,terminal:m.terminal};
 });
 const steps=[];
 if(active.length>=2)for(let i=0;i<horizon;i++){
  const values=active.map(m=>m.path[i]),low=Math.min(...values),high=Math.max(...values);
  const ids=x=>active.filter(m=>m.path[i]===x).map(m=>m.id);
  steps.push({step:i+1,low,high,lowIds:ids(low),highIds:ids(high),spread:high-low,
   points:(high-low)/100*baseClose,opposing:low<0&&high>0});
 }
 const widest=steps.reduce((a,b)=>!a||b.spread>a.spread?b:a,null);
 return {models,steps,widest,firstOpposing:steps.find(x=>x.opposing)??null};
}

// Restore only an exact existing snapshot coordinate, never a nearest period,
// hidden model or sample substitution. Different source contents remain unverified.
export function resolveOverviewPublicReturn(snapshot,x){
 if(!x||snapshot?.ticker!==x.ticker||snapshot.asOf!==x.base)throw Error('기준 지수 또는 관측 종료일이 다릅니다.');
 const period=Object.keys(OVERVIEW_PERIODS).find(k=>overviewPeriodDisplay(k).horizon===x.horizon);
 if(!period)throw Error('후속 연구 기간 미지원');
 for(const historyCount of OVERVIEW_HISTORY_SESSIONS){
  const result=buildOverviewPath(snapshot,{period,historyCount,modelIds:x.models});
  if(result.historyFrom===x.from&&result.historyCount===x.observations&&result.active.map(m=>m.id).sort().join(',')===[...x.models].sort().join(','))return {period,historyCount,modelIds:[...x.models]};
 }
 throw Error('관측 시작일·관측 수 또는 선택 모델이 현재 확보자료와 다릅니다.');
}
