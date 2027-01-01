// Side-by-side observations are not time series. Never turn disagreements,
// repeated editions or two different metrics into a price change.
import {CNN_BENZINGA_HISTORY,CNN_CLOSE_CORROBORATION,NDX_CY_ESTIMATE,
 PENSION_MID_REVISION,SOX_NTM,RETAIL_REPORT} from '../market/phase15-use-followup.mjs';
import {NQ_RTH_REFERENCE,publicIndexReference} from '../market/phase15-index-public-history.mjs';
import {BTC_ETF_HISTORY_RECEIPT as receipt} from '../market/phase15-btc-etf-local-history.mjs';
import {FARSIDE_B174} from '../market/phase15-btc-farside-audit.mjs';
import {stackReports} from './chip-references.mjs';
import {annual} from './earnings.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Compare the archived provider totals only. A rounded footer has a
// different precision from the sum of the displayed daily amounts.
export function etfTotals(f){
 const {sumCoinBoss:coin,sumFarsideDisplayedDaily:daily,footerRounded:footer}=f;
 if(receipt.sha!==f.coinBossSha||receipt.count!==f.commonDateRows||receipt.first!==f.first||receipt.last!==f.last||
    f.unit!=='million_usd'||![coin,daily,footer].every(Number.isFinite)||
    Math.round(daily)!==footer||f.fullSeriesEqual!==false)return;
 const {nonblankRows:n,allBlankCommonRows:blank,matchedNonblank:exact,matchedNonblankAtOneDecimal:rounded}=f;
 if(!validDay(f.checkedOn)||f.checkedOn<f.last||
    ![n,blank,exact,rounded].every(v=>Number.isInteger(v)&&v>=0)||
    n+blank!==f.commonDateRows||blank!==receipt.zeroRows||exact>rounded||rounded>n||
    exact+blank!==f.matchedDisplayedTotals||rounded+blank!==f.matchedAtOneDecimal||
    n-exact!==f.differentDisplayedTotals||n-rounded!==f.differentAfterRounding)return;
 const gap=Number((coin-daily).toFixed(3));
 if(gap!==f.coinBossMinusFarsideDaily||Number((coin-footer).toFixed(3))!==f.coinBossMinusFarsideFooter)return;
 const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:3});
 return '공란 '+blank+'일 제외 · 표시값 일치 '+exact+'일 · 반올림 후 추가 일치 '+(rounded-exact)+
  '일 · 반올림 후 불일치 '+(n-rounded)+'일 · 보관 집계 대조 (백만 USD) · CoinBoss '+fmt(coin)+' − Farside 일별 표시 합계 '+fmt(daily)+
  ' = '+fmt(gap)+' · 표 하단 반올림 합계 '+fmt(footer)+' 제외 · 출처 간 차이로 일별 순유입 증감 아님';
}

export function sides(id,ref,asOf){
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
  if(!p||c.asOf>asOf||p.value===c.prior||!ref.note?.includes(p.date+' 마감 2차 보고'))return;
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
  const totals=etfTotals(f);
  if(f.checkedOn>asOf||!totals)return;
  const base={date:f.last,url:f.sourceUrl};
  return ['Farside / CoinBoss 대조 기록 · '+f.first+'부터 공란 제외 '+f.nonblankRows+'일 중 합계 일치 · '+f.checkedOn+' 점검 · 일치 건수는 일 단위 · '+totals,'일',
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
  return ['Chart in Motion CY2027 자체 추정 · 성장률 산정일 미확인 · 순이익률 대체 제외','%',
   {...base,label:'EPS 성장률',value:n.earnings.find(([year])=>year===2027)?.[1]},
   {...base,label:'매출 성장률',value:n.revenue.find(([year])=>year===2027)?.[1]}];
 }
}

// Only compare a separate series within its own definition. These values
// never replace the primary card, fill its history or enter a forecast.
function alternate(id,chart,asOf,ref){
 if(id==='btc'){
  const r=publicIndexReference(id,'1d');
  if(r.asOf!==asOf||r.points.length!==2||!Number.isFinite(r.change))return;
  return ['StatMuse 일말 보고 · 장중가 및 UTC 기준가격과 별도',r.unit,
   ...r.points.map(p=>({...p,url:p.sourceUrl})),r.change.toFixed(2)+'%'];
 }
 if(!chart?.samples?.length)return;
 const b=chart.samples.at(-1);
 if(id==='cpi_core'||id==='cpi_headline'){
  if(!validDay(b?.date))return;
  const prior=(Number(b.date.slice(0,4))-1)+b.date.slice(4);
  // A missing month permits only a separate comparison of two reported
  // year-over-year rates. Never substitute another CPI series or vintage.
  const priorIndex=chart.samples.findIndex(p=>p.date===prior);
  const a=chart.samples[priorIndex];
  if(!a||!b.monthly?.gap||ref.conflict||ref.date!==b.date.slice(0,7)||ref.url!==b.url||
     !Number.isFinite(b.value)||ref.display!==b.value.toFixed(1)+' %'||chart.basis!=='전년 동월 대비'||
     ![priorIndex,chart.samples.length-1].every(i=>{
      const p=chart.samples[i];
      return !p.estimated&&p.source&&p.source===ref.source&&p.date.endsWith('-01')&&
       Number.isInteger(p.value*10)&&
       chart.labels?.[i]===p.date.slice(0,7)&&chart.lines?.['%']?.[i]===p.value&&
       (!p.editionDate||validDay(p.editionDate)&&p.editionDate<=asOf);
     }))return;
  return ['BLS 전년 동월비 보고 · 1년 전 같은 달과 비교','%',
   ...[a,b].map(p=>({...p,date:p.date.slice(0,7),published:p.release?.day})),
   (b.value-a.value).toFixed(1)+'%p'];
 }
 // A shared URL is not enough to identify a contract or reporting period.
 // Reconcile both endpoints with the stored reports and the plotted change.
 const retail=id==='retail_buying';
 if(!retail&&id!=='hbm_price')return;
 const reports=retail?RETAIL_REPORT.points:stackReports(asOf);
 const unit=retail?'십억 USD':'USD/스택';
 const a=chart.samples.at(-2),move=b.estimateChange;
 if(reports.length!==2||(retail&&chart.samples.length!==2)||!a||!move||
    move.unit!==unit||move.prior!==a.date||
    move.url!==a.url||move.value!==a.value||move.delta!==b.value-a.value||
    chart.kind!=='보도 추정'||!a.source||a.source!==b.source)return;
 if(!reports.every((report,i)=>{
  const p=i===0?a:b;
  return !p.excludeChange&&!p.comparisonHold&&p.date===report.date&&p.value===report.value&&
   chart.labels?.at(i-2)===p.date&&chart.lines?.[unit]?.at(i-2)===p.value&&
   (retail?p.source===RETAIL_REPORT.source&&p.url===RETAIL_REPORT.url&&
    p.publicationKind==='공통 인용판'&&p.published===RETAIL_REPORT.published:
    p.url===report.url&&p.published===report.date);
 }))return;
 if(retail){
  if(a.value<=0||!a.date.endsWith('-11-30')||!b.date.endsWith('-11-30')||
     Number(b.date.slice(0,4))-Number(a.date.slice(0,4))!==1)return;
  return ['Vanda 1~11월 누적 추정 · 원차트 미대조',unit,a,b,'약 '+Math.round(move.delta/a.value*100)+'%'];
 }
 return [chart.basis+' · 보도 추정',unit,a,b,move.delta+' '+unit];
}

// Classification applies to the separate evidence, never the primary series.
const kinds={
 btc:'보고',nasdaq100_futures:'보고',cnn_fear_greed:'2차 보고',btc_etf:'대조 기록',
 cpi_headline:'보고',cpi_core:'보고',retail_buying:'추정',pension_buying:'2차 인용 추정',
 sox_forward_pe:'추정',sp500_growth_margin:'추정',nasdaq100_growth_margin:'자체 추정',hbm_price:'보도 추정'
};
export function comparisonStatus(id,points,asOf){
 const kind=kinds[id];
 const timing=points.some(p=>p.published>asOf)?'기준일 이후 보도 포함 · 사후 참고':
  points.some(p=>p.published===asOf)?'당일 발표·보도 · 종가 전 공개 미확인 · 참고 전용':
  id==='btc'&&points.some(p=>p.date===asOf)?'당일 일말 · 미국 증시 종가 전 공개 미확인 · 참고 전용':
  id==='btc_etf'?'대조일 '+FARSIDE_B174.checkedOn+' · 순유입 산출 제외':
  points.every(p=>!p.published)?'발표일 미확인 · 참고 전용':
  points.some(p=>!p.published)?'일부 발표일 미확인 · 참고 전용':'참고 전용';
 return {kind,timing};
}

export function comparisonEvidence(id,ref,asOf,chart){
 if(!ref?.comparisonHold||!validDay(asOf))return;
 const pair=sides(id,ref,asOf)??alternate(id,chart,asOf,ref);
 if(!pair)return;
 const [basis,unit,a,b,change]=pair;
 const links=new Set([ref.url,...(ref.comparisons??[]).map(c=>c.url)]);
 const points=[a,b];
 if(points.some(p=>!p||!Number.isFinite(p.value)||!validDay(p.date?.length===7?p.date+'-01':p.date)||
    p.date>asOf||!p.url?.startsWith('https://')||!links.has(p.url)||
    p.published&&(!validDay(p.published)||p.published<p.date)))return;
 if(change&&(a.date>=b.date||points.some(p=>p.published>asOf)))return;
 const sameClose=id==='nasdaq100_futures'||id==='cnn_fear_greed';
 if(sameClose&&(a.date!==b.date||a.value===b.value))return;
 const detail=sameClose?basis+' · 같은 관측일 보도값 차이 '+Math.abs(b.value-a.value).toLocaleString('ko-KR')+
  ' '+unit+' · 등락폭 아님':basis;
 const type=change?'별도 자료 변화량':'출처·항목별 대조';
 const {kind,timing}=comparisonStatus(id,points,asOf);
 const describe=p=>[p.label,(id==='retail_buying'||id==='hbm_price')&&p.source,p.date,kind,p.value.toLocaleString('ko-KR')+' '+unit,
  p.edition,p.publicationKind==='공통 인용판'?p.published+' 공통 인용판 · 최초 공개일 미확인':
   p.published?p.published+' 발표·보도':id==='btc_etf'?'':p.edition?'최초 발표일 미확인':'발표일 미확인'].filter(Boolean).join(' · ');
 return {type,kind,basis:detail,timing,unit,change:change&&parseFloat(change)>0?'+'+change:change,points:points.map(p=>({text:describe(p),url:p.url,date:p.date,value:p.value,published:p.published}))};
}

// Summarize only validated pairs. Never treat a source difference, a
// different metric or a count of matching days as a move in the headline.
export function separateReference(id,evidence,asOf){
 if(!evidence||!validDay(asOf))return;
 const {points,kind,change,unit}=evidence;
 if(points.some(p=>p.date>asOf||p.published>asOf))return;
 const [a,b]=points;
 const period=a.date===b.date?a.date:a.date+' ~ '+b.date;
 const left=a.value.toLocaleString('ko-KR'),right=b.value.toLocaleString('ko-KR');
 let text;
 switch(id){
  case 'cpi_headline':
  case 'cpi_core':
   return '별도 참고 · BLS 전년 동월비 보고 · '+a.date+' '+left+'% → '+b.date+' '+right+'% ('+change+')';
  case 'btc':text='StatMuse 일말 '+kind+' '+change;break;
  case 'hbm_price':text='HBM3E 36GB 장기 계약가 '+kind+' '+change+' ('+left+' → '+right+' '+unit+')';break;
  case 'retail_buying':
   return '별도 참고 · Vanda 1~11월 누적 '+kind+' · '+a.date.slice(0,4)+'년 약 '+left+
    ' → '+b.date.slice(0,4)+'년 약 '+right+' '+unit+' ('+change+') · 원차트 미대조';
  case 'nasdaq100_futures':
   text='정규장 마감 '+kind+' '+left+' / '+right+' '+unit+' · 정산가 미확인';break;
  case 'pension_buying':
   return '별도 참고 · 연말 매수 '+kind+' · Goldman '+a.date+' '+left+' '+unit+
    ' / BofA '+b.date+' '+right+' '+unit+' · 합산 제외';
  case 'btc_etf':
   text='공란 제외 '+FARSIDE_B174.nonblankRows+'일 중 반올림 후 '+right+'일 일치 · 순유입 미확정';break;
  case 'sox_forward_pe':
   text='Nasdaq 선행 P/E '+kind+' · 두 발표판 '+left+' / '+right+'배';break;
  case 'sp500_growth_margin':
   text='FactSet '+annual.target+' '+kind+' · 이익 성장률 '+left+'% / 순이익률 '+right+'%';break;
  case 'nasdaq100_growth_margin':
   text='Chart in Motion CY2027 '+kind+' · EPS 성장률 '+left+'% / 매출 성장률 '+right+'%';break;
  default:return;
 }
 return '별도 참고 · '+(id==='btc_etf'?period+'까지':period)+' · '+text;
}
