import {factors} from '../analysis/forecast-periods.mjs';
import {trackerDefinitions} from './tracker-model.mjs';

export const gaps={
 vix:'Cboe·FRED 과거 대조 건수만 보존 · 일별 원값 필요',
 hy_spread:'ICE BofA OAS · 같은 시계열의 연속 일별 원값 필요',
 btc_etf:'Farside · 미국 현물 ETF 전체의 일별 순유입과 집계 완료일 필요',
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
   reason:!ready?result?.coverage?.hold??'비교구간 또는 입력 이력 부족':
    key===index?'기준 종가 및 과거 지수 경로':id==='consensus'?'유사사례 방향 가중':'구간 양 끝 이전 보고값의 변화 비교'};
  if(key==='sp500_growth_margin')return {id:key,label,role:'참고',reason:'FactSet 2026-12-18 · CY2027 매출 성장률 9.9%, 순이익률 16.4% 추정 · 과거 동일 기준 발표판 부족'};
  const reason=gaps[key]||excluded.get(key);
  return {id:key,label,role:reason?'보류':'참고',reason:reason||'시장 여건 대조용 · 이 모델의 비교 산식에서 제외'};
 });
}
