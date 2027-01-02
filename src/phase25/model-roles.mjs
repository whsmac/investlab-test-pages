import {annual} from './earnings.mjs';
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
// Explain an empty issue-time series without suggesting that research
// archives were available to the forecast when it was issued.
const requirements=[
 ['on_rrp','일별 ON RRP 잔액 필요 · 국채 담보 낙찰액과 주간 기타 역레포 구분'],
 ['srf','시험 거래를 제외한 정규 SRF 회차별 사용액과 비교 이력 필요'],
 ['sofr','뉴욕 연준 기준일과 익영업일 발표 시점이 확인된 금리 필요'],
 ['fed_assets fed_treasuries bank_reserves tga','연준 H.4.1 주간 관측 기준과 발행 전 공개된 판본 필요'],
 ['fed_target_range','FOMC 목표 범위의 상·하단과 효력일 필요'],
 ['m2','연준 H.6 월별 최초 발표판과 공개일 필요'],
 ['us2y','미국 2년물 금리의 같은 기준 일별 보고값과 발표 시점 필요'],
 ['btc','동일 UTC 마감 기준 비트코인 가격 이력 필요'],
 ['nasdaq100_futures','동일 선물 계약·거래시간 기준 연속 종가 필요'],
 ['dow nasdaq sox','지수 종가의 발행 전 게시 이력과 정정 여부 확인 필요'],
 ['cdx_ig cdx_hy','동일 5년물 계약의 연속 호가 필요 · 거래 집계와 계약 교체 구간 구분'],
 ['cnn_fear_greed fear_greed','같은 제공처·산식의 관측값과 당시 공개 시각 필요'],
 ['margin_debt','FINRA 월별 신용잔고의 당시 발표일 필요'],
 ['retail_buying','개인 현물 순매수 연속 자료 필요 · 가계·비영리 합계 제외'],
 ['algo_buying','알고리즘 실제 순매수 이력 필요 · 시나리오 추정 제외'],
 ['pension_buying','연기금 동일 기간 순매수 이력 필요 · 리밸런싱 전망 제외'],
 ['institutional_buying','CFTC ES·NQ 포지션과 발표일이 확인된 비교 이력 필요'],
 ['sp500_forward_pe nasdaq100_forward_pe','동일 전망 기준의 선행 배수와 발표 당시 판본 필요'],
 ['cpi_headline cpi_core ppi_headline ppi_core pce_headline pce_core','같은 기준의 물가 상승률과 발표일 필요 · 지수 수준 제외'],
 ['dram_price nand_price hbm_price gpu_price','동일 규격·가격 기준의 연속 관측 필요 · 호가와 거래가 구분']
];
const needed=new Map(requirements.flatMap(([keys,reason])=>keys.split(' ').map(key=>[key,reason])));
export function archiveRequirement(id){
 if(id==='sp500_growth_margin')return '매출 성장률·순이익률의 동일 전망연도 발표판 이력 필요';
 return gaps[id]??needed.get(id)??'시점이 확인된 비교 관측 쌍 필요';
}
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
    key===index?'기준 종가 및 과거 지수 경로'+(result.coverage?.used?.some(v=>v.id===index)?' · 유사사례 방향 가중':''):id==='consensus'?'유사사례 방향 가중':'구간 양 끝 이전 보고값의 변화 비교'};
  const replay=riskCases[key];
  if(replay&&id==='risk'&&result?.actual?.at(-1)?.date===replay.asOf){
   const sample=replay.results[symbol]?.periods[result.estimates.length];
   if(sample&&sample.cases===result.matches)return {id:key,label,role:'참고',
    reason:replay.asOf+' · '+(key==='btc_etf'?'미국 현물 ETF 일별 순유입 보고값(Farside·Bitbo 재게시)':key==='vix'?'Cboe 보고 종가(datasets/finance-vix)':'ICE BofA OAS 보고값(FRED 재게시)')+' · 과거 '+sample.cases+'건 중 '+sample.linked+'건 연결 · 구간 양 끝 직전 거래일 기준 해당 지표 방향 일치 '+sample.matched+'건 · 전망 가중 제외'};
  }
  if(key==='gpu_price'&&id==='consensus'&&result?.actual?.at(-1)?.date>='2026-12-05')
   return {id:key,label,role:'보류',reason:'CCIR 재인용 · 중고 H100 SXM 2026-11-23 기준 180일 중앙값 17,025달러 보고 · 10월 90일 집계와 기간 불일치'};
  if(key==='gpu_price'&&id==='consensus'&&result?.actual?.at(-1)?.date>'2026-07-22')
   return {id:key,label,role:'보류',reason:'2026-07-22 CCIR 재인용 · H100 중고 판매 중앙값 11,500달러 보고 · 세부 규격과 집계 기간이 같은 연속 관측 부족'};
  if(key==='sox_forward_pe'&&result?.actual?.at(-1)?.date>'2026-11-03')
   return {id:key,label,role:'보류',reason:'SOX 선행 배수 · 2026-11-03 The Market Ear 재인용 16배는 추정 · 산출일과 반올림 전 수치 미확인'};
  if(key==='sp500_growth_margin'){
   // Release time is unknown. Do not show the edition at an earlier origin.
   const asOf=result?.actual?.at(-1)?.date;
   if(!asOf||asOf<=annual.published)return {id:key,label,role:'보류',reason:archiveRequirement(key)};
   return {id:key,label,role:'참고',reason:annual.source+' '+annual.published+' · '+annual.target+
    ' 매출 성장률 '+annual.revenue+'%, 순이익률 '+annual.margin+'% 추정 · 과거 동일 기준 발표판 부족'};
  }
  const exclusion=excluded.get(key);
  const reason=gaps[key]||(exclusion==='이력 없음'?'발행용 이력 없음 · '+(needed.get(key)??'시점이 확인된 비교 관측 쌍 필요'):exclusion);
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
  const path=evidence.get(v.id);
  cite(v.id,v.previousDate,v.date,v.source,kind);
  if(path)evidence.set(v.id,path+' / 방향 가중 '+evidence.get(v.id));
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
 if(!Array.isArray(snapshot?.groups)||!Array.isArray(issue.directIds)||!issue.directIds.length||
    new Set(issue.directIds).size!==issue.directIds.length||
    issue.directIds.some(id=>!trackerDefinitions.some(d=>d.id===id)))return null;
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
  for(const r of roles){
   const row=counts.get(r.id);
   row[r.role==='직접 입력'?'direct':r.role==='참고'?'reference':'held']++;
   if(!row.latest||row.latest.created<issue.created)row.latest={...r,date:issue.date,created:issue.created,model:issue.model};
   if(r.role==='직접 입력'&&(!row.lastDirect||row.lastDirect<issue.date))row.lastDirect=issue.date;
  }
 }
 return {n,missing:first.size-n,rows:[...counts.values()].sort((a,b)=>b.direct-a.direct||b.held-a.held)};
}
