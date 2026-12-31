// Side-by-side observations are not time series. Never turn disagreements,
// repeated editions or two different metrics into a price change.
import {CNN_BENZINGA_HISTORY,CNN_CLOSE_CORROBORATION,NDX_CY_ESTIMATE,
 PENSION_MID_REVISION,SOX_NTM} from '../src/market/phase15-use-followup.mjs';
import {NQ_RTH_REFERENCE} from '../src/market/phase15-index-public-history.mjs';
import {FARSIDE_B174} from '../src/market/phase15-btc-farside-audit.mjs';
import {annual} from '../src/phase25/earnings.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

function sides(id,ref,asOf){
 if(id==='nasdaq100_futures'){
  const p=NQ_RTH_REFERENCE.points.find(p=>p.date===ref.date);
  if(!p||ref.date>asOf||!ref.conflict)return;
  return ['정규장 마감 보고 · 월물·정산가 미확인','pt',
   {label:'Profitabul',date:ref.date,value:parseFloat(ref.display),url:ref.url},
   {label:'Little Bird Trading',date:p.date,value:p.value,url:p.sourceUrl}];
 }
 if(id==='cnn_fear_greed'){
  const c=CNN_CLOSE_CORROBORATION;
  const p=CNN_BENZINGA_HISTORY.points.findLast(p=>p.date<c.asOf);
  if(!p||c.asOf>asOf||p.value===c.prior||!ref.note.includes(p.date+' 마감 2차 보고'))return;
  return ['Benzinga 마감 2차 보고 불일치 · 공식 종가 미확정','점',
   {...p,label:'최초 기사 마감값'},
   {label:'후속 기사 전일값',date:p.date,published:c.published,value:c.prior,url:c.url}];
 }
 if(id==='pension_buying'){
  const a=PENSION_MID_REVISION,b=a.alternate;
  if(a.target!==b.target||[a.published,a.modelDateSource.published,b.published].some(day=>day>asOf))return;
  return [a.target+' 매수 전망 · 2차 인용 추정 · 합산 제외','십억 USD',
   {...a,label:'Goldman 모델'},{...b,label:'BofA 모델'}];
 }
 if(id==='sox_forward_pe'){
  const [a,b]=SOX_NTM.filter(p=>validDay(p.published)&&p.published<=asOf&&p.date<=asOf).slice(-2);
  if(!b||a.date>=b.date)return;
  return ['Nasdaq 선행 P/E 추정 · 일별 증감 및 WTS 상한과 별도','배',
   {...a,label:'직전 발표판'},{...b,label:'이후 발표판'}];
 }
 if(id==='btc_etf'){
  const f=FARSIDE_B174;
  if(f.checkedOn>asOf)return;
  const base={date:f.last,url:f.sourceUrl};
  return ['Farside / CoinBoss 대조 기록 · '+f.first+'부터 공란 제외 '+f.nonblankRows+'일 중 합계 일치 · '+f.checkedOn+' 점검 · 자금액 아님','일',
   {...base,label:'표시값 일치',value:f.matchedNonblank},
   {...base,label:'소수 첫째 자리 일치',value:f.matchedNonblankAtOneDecimal}];
 }
 if(id==='sp500_growth_margin'&&annual.published<=asOf){
  const base={date:annual.published,published:annual.published,url:annual.url};
  return ['FactSet '+annual.target+' 추정 · 발표일 기준 · 서로 다른 항목','%',
   {...base,label:'이익 성장률',value:annual.earnings},{...base,label:'순이익률',value:annual.margin}];
 }
 if(id==='nasdaq100_growth_margin'&&NDX_CY_ESTIMATE.asOf<=asOf){
  const n=NDX_CY_ESTIMATE,base={date:n.asOf,url:n.url};
  return ['Chart in Motion CY2027 자체 추정 · 순이익률 대체 제외','%',
   {...base,label:'EPS 성장률',value:n.earnings.find(([year])=>year===2027)?.[1]},
   {...base,label:'매출 성장률',value:n.revenue.find(([year])=>year===2027)?.[1]}];
 }
}

export function heldContext({id,reference:ref},asOf){
 if(!ref||!validDay(asOf))return;
 const pair=sides(id,ref,asOf);
 if(!pair)return;
 const [basis,unit,...points]=pair;
 const links=new Set([ref.url,...ref.comparisons.map(c=>c.url)]);
 const text=[ref.display,ref.note,...ref.comparisons.map(c=>c.detail)].join(' ').replace(/(\d),(?=\d{3}\b)/g,'$1');
 const numbers=new Set((text.match(/\d+(?:\.\d+)?/g)??[]).map(Number));
 const [a,b]=points.map(({label,date,value,url,published})=>{
  if(!numbers.has(value)||!links.has(url)||!validDay(date)||date>asOf||!Number.isFinite(value)||
     (published&&!validDay(published)))throw Error(id+' 별도 대조 출처·기준일·수치 확인 필요');
  return {label,date,value,url,published,unit};
 });
 return {basis,a,b,afterCutoff:[a,b].some(p=>p.published>asOf)};
}
