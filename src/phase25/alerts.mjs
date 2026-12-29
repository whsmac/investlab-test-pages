import {creditSignals} from './credit.mjs';
export const creditKinds={cdx_ig:'CDX IG 거래 중앙값',cdx_hy:'CDX HY 환산 추정'};
export const alertKey='investlab.25.marketConditions';
export function decide(condition,market,items,now=new Date()){
 if(condition.paused)return {hit:false,reason:'조건 확인을 일시정지했습니다.'};
 const {symbol,kind,threshold,word}=condition;
 if(Object.hasOwn(creditKinds,kind)){
  const day=market?.indices.get('NDX')?.at(-1)?.date;
  const row=day&&day===market.indices.get('SPX')?.at(-1)?.date&&
   creditSignals(day,now.toISOString().slice(0,10),now)?.find(r=>r.id===kind);
  if(!row)return {hit:false,reason:'두 지수와 같은 기준일의 당일 검토 표본 대기'};
  const value=row.fields.at(-1);
  return {hit:Number.isFinite(threshold)&&threshold>0&&value>=threshold,
   reason:day+' · '+row.source+' · '+creditKinds[kind]+' '+value+'bp · '+(row.estimated?'추정':'보고')};
 }
 if(kind==='event'){
  const matches=items.filter(r=>r.kind==='news'&&r.date===condition.date&&(r.title+' '+r.body).includes(word));
  return {hit:matches.length>0,reason:condition.date+' · '+word+' · '+matches.length+'건'};
 }
 const rows=market?.indices.get(symbol);
 if(!rows||rows.length<3)return {hit:false,reason:'지수 확인 대기'};
 const latest=rows.at(-1),prev=rows.at(-2);
 const change=100*(latest.close/prev.close-1);
 const reversal=(latest.close-prev.close)*(prev.close-rows.at(-3).close)<0;
 const hit=kind==='drop'?change<=-threshold:reversal&&Math.abs(change)>=threshold;
 return {hit,reason:latest.date+' · Yahoo Finance 보고 · '+symbol+' '+change.toFixed(2)+'% · '+(reversal?'방향 전환':'방향 전환 없음')};
}
