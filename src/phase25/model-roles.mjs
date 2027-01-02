import {riskCases} from './risk-cases.mjs';
import {factors,factorVector} from '../analysis/forecast-periods.mjs';
import {trackerDefinitions} from './tracker-model.mjs';

export const gaps={
 vix:'Cboe 일별 종가 개인 보관 · 최초 게시 시각과 정정 전 판본 미확인 · 전망 가중 제외',
 hy_spread:'ICE BofA OAS · 일별 보고값 개인 보관 · 최초 발표 시각과 정정 전 판본 미확인',
 btc_etf:'Farside·Bitbo 재게시 743일 일치 · 12월 29일 집계 차이 및 최초 게시 시각 미확인',
 nasdaq100_growth_margin:'나스닥100 동일 전망연도·동일 구성의 성장률과 순이익률 필요',
 sox_forward_pe:'SOX 선행 배수 원문과 산출 기준 필요 · 대략값 제외'
};
export function modelRoles(symbol,id,result){
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const direct=new Set([index,...(factors[id]??[]),...(result?.coverage?.used??[]).map(v=>v.id)]);
 const ready=!!result?.estimates.length;
 const excluded=new Map(result?.coverage?.excluded?.map(v=>[v.id,v.reason]));
 return trackerDefinitions.map(({id:key,label})=>{
  if(id==='institution')return {id:key,label,role:'참고',reason:'기관별 고정 만기 목표치 평가용 · 지표 가중 없음'};
  if(direct.has(key))return {id:key,label,role:ready?'직접 입력':'보류',
   reason:!ready?result?.coverage?.hold??('비교 가능한 사례 '+result.matches+'건 · 사례 수 또는 입력 이력 부족'):
    ['brother','combined'].includes(id)&&['nasdaq100','sp500'].includes(key)?
      (key===index?'기준 종가와 ':'')+'두 지수 상대 수익률'+(id==='brother'?' 방향':''):
    key===index?'기준 종가 및 과거 지수 경로':id==='consensus'?'유사사례 방향 가중':'구간 양 끝 이전 보고값의 변화 비교'};
  const replay=riskCases[key];
  if(replay&&id==='risk'&&result?.actual?.at(-1)?.date===replay.asOf){
   const sample=replay.results[symbol]?.periods[result.estimates.length];
   if(sample&&sample.cases===result.matches)return {id:key,label,role:'참고',
    reason:replay.asOf+' · '+(key==='btc_etf'?'미국 현물 ETF 일별 순유입 보고값(Farside·Bitbo 재게시)':key==='vix'?'Cboe 보고 종가(datasets/finance-vix)':'ICE BofA OAS 보고값(FRED 재게시)')+' · 과거 '+sample.cases+'건 중 '+sample.linked+'건 연결 · 구간 양 끝 직전 거래일 기준 해당 지표 방향 일치 '+sample.matched+'건 · 전망 가중 제외'};
  }
  if(key==='sp500_growth_margin')return {id:key,label,role:'참고',reason:'FactSet 2026-12-18 · CY2027 매출 성장률 9.9%, 순이익률 16.4% 추정 · 과거 동일 기준 발표판 부족'};
  const reason=gaps[key]||excluded.get(key);
  return {id:key,label,role:reason?'보류':'참고',reason:reason||'시장 여건 대조용 · 이 모델의 비교 산식에서 제외'};
 });
}

// Trace the query window with the same selector as the historical matcher.
export function inputEvidence(symbol,result,items){
 const evidence=new Map();
 if(!result?.estimates.length)return evidence;
 const start=result.actual[0].date,end=result.actual.at(-1).date;
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const cite=(key,from,to,source,kind='보고')=>evidence.set(key,from+' → '+to+' · '+source+' · '+kind);
 cite(index,start,end,'Yahoo Finance '+symbol);
 for(const v of result.coverage?.used??[]){
  const kind=v.scenario?'시나리오':v.estimated||v.reportEstimate?'추정':'보고';
  cite(v.id,v.previousDate,v.date,v.source,kind);
 }
 factorVector(items,result.model)?.(start,end,0,(key,a,b)=>{
  const path=evidence.get(key);
  cite(key,a.date,b.date,b.source||items.get(key).binding.source);
  if(path)evidence.set(key,path+' / 상대 수익률 '+evidence.get(key));
 });
 return evidence;
}

// Keep repeated explanations once per issue. Do not save private price arrays.
export function freezeRoles(roles,evidence){
 const groups=new Map();
 for(const {id,role,reason} of roles){
  const key=JSON.stringify([role,reason]);
  if(!groups.has(key))groups.set(key,{role,reason,ids:[]});
  groups.get(key).ids.push(id);
 }
 return {groups:[...groups.values()],sources:Object.fromEntries(evidence)};
}

export function issuedRoles(issue){
 const snapshot=issue.roleSnapshot;
 if(!Array.isArray(snapshot?.groups)||!Array.isArray(issue.directIds))return null;
 const entries=new Map();
 for(const group of snapshot.groups){
  if(!Array.isArray(group?.ids)||!['직접 입력','참고','보류'].includes(group.role)||
     typeof group.reason!=='string'||!group.reason.trim())return null;
  for(const id of group.ids){
   if(entries.has(id)||issue.directIds.includes(id)!==(group.role==='직접 입력'))return null;
   const source=snapshot.sources?.[id];
   if(group.role==='직접 입력'&&(typeof source!=='string'||!source.trim()))return null;
   entries.set(id,{role:group.role,reason:group.reason,source});
  }
 }
 if(entries.size!==trackerDefinitions.length||trackerDefinitions.some(d=>!entries.has(d.id)))return null;
 return trackerDefinitions.map(({id,label})=>({id,label,...entries.get(id)}));
}

// Descriptive usage, one original snapshot per forecast day within a model,
// symbol and horizon. Never infer a missing historical role from today's data.
export function roleHistory(records){
 const first=new Map();
 for(const r of records){
  const key=JSON.stringify([r.symbol,r.model,r.horizon,r.date]);
  if(!first.has(key)||first.get(key).created>r.created)first.set(key,r);
 }
 const counts=new Map(trackerDefinitions.map(d=>[d.id,{label:d.label,direct:0,reference:0,held:0}]));
 let n=0;
 for(const issue of first.values()){
  const roles=issuedRoles(issue);
  if(!roles)continue;
  n++;
  for(const r of roles)counts.get(r.id)[r.role==='직접 입력'?'direct':r.role==='참고'?'reference':'held']++;
 }
 return {n,missing:first.size-n,rows:[...counts.values()].sort((a,b)=>b.direct-a.direct||b.held-a.held)};
}
