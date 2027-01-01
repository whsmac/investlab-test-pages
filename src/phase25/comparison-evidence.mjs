import {estimateSeries} from './report-samples.mjs';
import {PUBLIC_GAP_REFS} from '../market/phase15-public-gap-followup.mjs';
import {priceEdition,priorYear} from './inflation-editions.mjs';
import {reportingCalendar} from './receipt-calendar.mjs';
import {dashboardReports} from './dashboard-valuation.mjs';
import {ndxAnnualReport,spAnnualReport,citesAnnualReport} from './annual-reports.mjs';
import {pensionEditions} from './flow-editions.mjs';
import {btcDaily} from './btc-daily.mjs';
// Side-by-side observations are not time series. Never turn disagreements,
// repeated editions or two different metrics into a price change.
import {CNN_BENZINGA_HISTORY,CNN_CLOSE_CORROBORATION,
 RETAIL_REPORT} from '../market/phase15-use-followup.mjs';
import {NQ_RTH_REFERENCE,publicIndexReference} from '../market/phase15-index-public-history.mjs';
import {verifiedEtfTotals} from './etf-reconciliation.mjs';
export {etfTotals} from './etf-reconciliation.mjs';
import {FARSIDE_B174} from '../market/phase15-btc-farside-audit.mjs';
import {stackReports} from './chip-references.mjs';
import {annual} from './earnings.mjs';
import {validDay} from '../market/phase15-model.mjs';

import {pensionCitations,soxCitations} from './tracker-references.mjs';
import {priorCnnReport} from './cnn-tracker.mjs';

// A URL alone cannot identify the observation or the edition it cites.
function citesOnce(ref,expected){
 return expected.every(({url,source,detail})=>{
  const rows=ref.comparisons?.filter(c=>c.url===url);
  return rows?.length===1&&rows[0].source===source&&rows[0].detail===detail;
 });
}

export function sides(id,ref,asOf){
 if(id==='nasdaq100_futures'){
  const primary=publicIndexReference(id,'3y');
  const onDate=series=>series.points.filter(p=>p.date===ref.date);
  const left=onDate(primary),right=onDate(NQ_RTH_REFERENCE);
  if(left.length!==1||right.length!==1||ref.date>asOf||!ref.conflict)return;
  const a=left[0],p=right[0];
  if(primary.unit!=='pt'||NQ_RTH_REFERENCE.unit!=='pt'||ref.kind!=='보고/참고'||
     ref.display!==a.value+' pt'||ref.url!==a.sourceUrl||a.sourceUrl===p.sourceUrl||
     p.sourceUrl!==NQ_RTH_REFERENCE.url)return;
  return ['정규장 마감 보고 · 월물·정산가 미확인','pt',
   {label:'Profitabul',date:ref.date,value:a.value,url:a.sourceUrl},
   {label:'Little Bird Trading',date:p.date,value:p.value,url:p.sourceUrl}];
 }
 if(id==='cnn_fear_greed'){
  const c=CNN_CLOSE_CORROBORATION;
  const p=priorCnnReport(CNN_BENZINGA_HISTORY.points,c);
  if(!p||!ref.conflict||c.asOf>asOf||p.value===c.prior||
     !ref.note?.includes(p.date+' 마감 2차 보고 '+p.value+'점 / '+c.published+' 후속 보도 전일값 '+c.prior+'점'))return;
  return ['Benzinga 마감 2차 보고 불일치 · 공식 종가 미확정','점',
   {...p,label:'최초 기사 마감값'},
   {label:'후속 기사 전일값',date:p.date,published:c.published,value:c.prior,url:c.url}];
 }
 if(id==='pension_buying'){
  const pair=pensionEditions(asOf);
  // The later Goldman revision has its own same-provider comparison.
  if(!pair?.proof)return;
  const {a,b,proof}=pair;
  const citations=pensionCitations(asOf).filter(c=>[a.url,b.url,proof.url].includes(c.url));
  if(ref.date!==a.date||ref.modelDateProof?.url!==proof.url||ref.modelDateProof.published!==proof.published||
     ref.display!==a.value+' 십억 USD'||ref.kind!=='추정'||
     citations.length!==3||!citesOnce(ref,citations))return;
  return [a.target+' 매수 전망 · 2차 인용 추정 · 합산 제외','십억 USD',
   {...a,label:'Goldman 모델'},{...b,label:'BofA 모델'}];
 }
 if(id==='sox_forward_pe'){
  const reports=dashboardReports('SOX',asOf);
  const [a,b]=reports.slice(-2);
  if(!b||a.date>=b.date||a.published>=b.published||a.url===b.url)return;
  const start=reports.findLastIndex(p=>p.value!==b.value||p.average!==b.average)+1;
  const run=reports.slice(start);
  const cited=run.length>1?run:[a,b];
  if(!citesOnce(ref,soxCitations(cited,asOf)))return;
  const repeat=run.length>1?' · '+run[0].date+' 기준부터 확인된 '+run.length+'개 발표판에서 선행 P/E와 5년 평균 동일':'';
  return ['Nasdaq 선행 P/E 추정 · 일별 증감 및 WTS 상한과 별도'+repeat,'배',
   {...a,label:'직전 발표판'},{...b,label:'이후 발표판'}];
 }
 if(id==='btc_etf'){
  const f=FARSIDE_B174;
  const totals=verifiedEtfTotals;
  if(f.checkedOn>asOf||!totals||!ref.conflict||ref.date!==f.checkedOn||ref.url!==f.sourceUrl)return;
  const base={date:f.last,url:f.sourceUrl};
  return ['Farside / CoinBoss 대조 기록 · '+f.first+'부터 공란 제외 '+f.nonblankRows+'일 중 합계 일치 · '+f.checkedOn+' 점검 · 일치 건수는 일 단위 · '+totals,'일',
   {...base,label:'표시값 일치',value:f.matchedNonblank},
   {...base,label:'소수 첫째 자리 일치',value:f.matchedNonblankAtOneDecimal}];
 }
 if(id==='sp500_growth_margin'){
  if(!citesAnnualReport(ref,spAnnualReport(asOf))||ref.published!==annual.published||
     ref.display!=='순이익률 '+annual.margin+'%')return;
  const base={date:annual.published,published:annual.published,url:annual.url};
  return ['FactSet '+annual.target+' 추정 · 발표일 기준 · 서로 다른 항목','%',
   {...base,label:'이익 성장률',value:annual.earnings},{...base,label:'순이익률',value:annual.margin}];
 }
 if(id==='nasdaq100_growth_margin'){
  const n=ndxAnnualReport(asOf);
  if(!citesAnnualReport(ref,n))return;
  const base={date:n.date,url:n.url};
  return ['Chart in Motion CY2027 자체 추정 · 성장률 산정일 미확인 · 순이익률 대체 제외','%',
   {...base,label:'EPS 성장률',value:n.eps},
   {...base,label:'매출 성장률',value:n.sales}];
 }
}

// Only compare a separate series within its own definition. These values
// never replace the primary card, fill its history or enter a forecast.
function alternate(id,chart,asOf,ref){
 if(id==='btc'){
  const r=btcDaily(asOf);
  if(!r||!r.points.every(p=>ref.comparisons?.some(c=>c.url===p.sourceUrl&&c.source===r.source&&
    c.detail.startsWith(p.date+' 일말 종가 '+p.value.toFixed(2)+' '+r.unit+' 보고'))))return;
  return ['StatMuse 일말 보고 · 장중가 및 UTC 기준가격과 별도',r.unit,
   ...r.points.map(p=>({...p,url:p.sourceUrl})),r.change.toFixed(2)+'%'];
 }
 if(!chart?.samples?.length)return;
 const b=chart.samples.at(-1);
 if(id==='cpi_core'||id==='cpi_headline'){
  if(!validDay(b?.date))return;
  const prior=priorYear(b.date),saved=PUBLIC_GAP_REFS[id];
  // A missing month permits only a separate comparison of two reported
  // year-over-year rates. Never substitute another CPI series or vintage.
  const priorIndex=chart.samples.findIndex(p=>p?.date===prior);
  const a=chart.samples[priorIndex];
  if(!a||!b.monthly?.gap||ref.conflict||ref.date!==b.date.slice(0,7)||ref.url!==b.url||
     !Number.isFinite(b.value)||ref.display!==b.value.toFixed(1)+' %'||chart.basis!=='전년 동월 대비'||
     ![priorIndex,chart.samples.length-1].every(i=>{
      const p=chart.samples[i],month=p.date.slice(0,7);
      const matches=row=>row?.date?.slice(0,7)===month;
      const rows=saved.points.filter(matches);
      if(chart.samples.filter(matches).length!==1||rows.length!==1||rows[0].date!==p.date||
         rows[0].value!==p.value||p.url!==(rows[0].sourceUrl??saved.url)||p.source!==saved.source)return false;
      // A later table can reproduce a rate without dating its first release.
      const edition=priceEdition(id,p.url,asOf,p.date);
      const events=reportingCalendar.filter(([ids,key])=>ids.includes(id)&&key===month);
      if(events.length>1||p.release?.day!==events[0]?.[2]||p.release?.link!==events[0]?.[4]||
         p.editionDate!==edition?.editionDate||p.edition!==edition?.edition)return false;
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
 const {unit,basis,source}=estimateSeries[id];
 if(chart.basis!==basis||chart.samples.some((p,i)=>!validDay(p?.date)||i>0&&p.date<=chart.samples[i-1].date))return;
 const a=chart.samples.at(-2),move=b.estimateChange;
 if(reports.length!==2||(retail&&chart.samples.length!==2)||!a||!move||
    move.unit!==unit||move.prior!==a.date||
    move.url!==a.url||move.value!==a.value||move.delta!==b.value-a.value||
    chart.kind!=='보도 추정'||a.source!==source||b.source!==source)return;
 if(!reports.every((report,i)=>{
  const p=i===0?a:b;
  return !p.excludeChange&&!p.comparisonHold&&p.date===report.date&&p.value===report.value&&
   chart.labels?.at(i-2)===p.date&&chart.lines?.[unit]?.at(i-2)===p.value&&
   (retail?p.url===RETAIL_REPORT.url&&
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
 const proof=id==='pension_buying'&&pensionEditions(asOf)?.proof;
 const timing=points.some(p=>p.published>asOf)?'기준일 이후 보도 포함 · 사후 참고':
  proof?.published===asOf?'모델 기준일 확인 보도 당일 · 공개 시각 미확인 · 참고 전용':
  points.some(p=>p.published===asOf)?'당일 발표·보도 · 종가 전 공개 미확인 · 참고 전용':
  id==='btc'&&points.some(p=>p.date===asOf)?'당일 일말 · 미국 증시 종가 전 공개 미확인 · 참고 전용':
  id==='btc_etf'?'대조일 '+FARSIDE_B174.checkedOn+' · 순유입 산출 제외':
  points.every(p=>!p.published)?'발표일 미확인 · 참고 전용':
  id.startsWith('cpi_')&&points.some(p=>!p.published)?points.find(p=>!p.published).date+' 최초 발표일 미확인 · 참고 전용':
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
   text='공란 제외 '+FARSIDE_B174.nonblankRows+'일 중 반올림 후 '+right+'일 일치 · 순유입 미확정'+
    ' · '+FARSIDE_B174.latestAllBlankNotInCoinBoss+' 공란 별도';break;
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
