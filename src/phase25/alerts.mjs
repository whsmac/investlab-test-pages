import {creditConditionSample} from './credit.mjs';
export const creditKinds={cdx_ig:'CDX IG 거래 중앙값',cdx_hy:'CDX HY 환산 추정'};
export const alertKey='investlab.25.marketConditions';
export function decide(condition,market,items,now=new Date()){
 if(condition.paused)return {hit:false,reason:'조건 확인을 일시정지했습니다.'};
 const {symbol,kind,threshold,word}=condition;
 if(Object.hasOwn(creditKinds,kind)){
  const day=market?.indices.get('NDX')?.at(-1)?.date;
  const row=day&&day===market.indices.get('SPX')?.at(-1)?.date&&
   creditConditionSample(kind,day,now);
  if(!row)return {hit:false,reason:'두 지수와 같은 기준일의 당일 검토 표본 대기'};
  const {value,source}=row;
  const reason=day+' · '+source+' · '+creditKinds[kind]+' '+value+'bp · '+row.kind+
   (row.checked?' · '+row.checked+' KST 확인':'');
  // A rounded 347 bp estimate could represent a value below 347.
  if(row.rounded&&Math.abs(threshold-value)<0.5)return {hit:false,reason:reason+' · 반올림 전 값 미확인으로 판정 보류'};
  return {hit:Number.isFinite(threshold)&&threshold>0&&value>=threshold,reason};
 }
 if(kind==='event'){
  const matches=items.filter(r=>r.kind==='news'&&r.date===condition.date&&(r.title+' '+r.body).includes(word));
  return {hit:matches.length>0,reason:condition.date+' · '+word+' · '+matches.length+'건'};
 }
 const rows=market?.indices.get(symbol);
 if(!['drop','turn'].includes(kind)||!Number.isFinite(threshold)||threshold<=0)
  return {hit:false,reason:'지수 조건 확인 필요'};
 if(!rows||rows.length<(kind==='turn'?3:2))return {hit:false,reason:'지수 확인 대기'};
 const latest=rows.at(-1),prev=rows.at(-2);
 const continuous=(a,b)=>a&&[a.close,b.close].every(v=>Number.isFinite(v)&&v>0)&&!b.breakBefore&&
  ((!a.date&&!b.date)||(a.date<b.date&&Date.parse(b.date)-Date.parse(a.date)<=7*86400000));
 const prior=rows.at(-3),canCompare=continuous(prior,prev);
 if(!continuous(prev,latest)||(kind==='turn'&&!canCompare))return {hit:false,reason:'연속된 지수 종가 확인 대기'};
 const change=100*(latest.close-prev.close)/prev.close;
 // Compare unrounded prices, allowing only floating-point error at equality.
 const tolerance=4*Number.EPSILON*Math.max(100,Math.abs(change));
 const reached=Math.abs(change)+tolerance>=threshold;
 const display=change.toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:6});
 const reversal=canCompare&&(latest.close-prev.close)*(prev.close-prior.close)<0;
 const hit=reached&&(kind==='drop'?change<0:reversal);
 return {hit,reason:latest.date+' · Yahoo Finance 보고 · '+symbol+' '+display+'% · '+(!canCompare?'방향 전환 확인 대기':reversal?'방향 전환':'방향 전환 없음')};
}
