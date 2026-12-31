// Display-only observations from existing 1.5 reports. Never infer a close
// or a release time from an observation date.
import {adjacentPeriods} from './observation-status.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {FINRA_REFERENCE} from '../market/phase15-finra-reference.mjs';
import {MEMORY_SPOT} from '../market/phase15-memory-spot-reference.mjs';
import {ICI_DOMESTIC} from '../market/phase15-public-gap-followup.mjs';
import {annual} from './earnings.mjs';
import {BTC_ETF_HISTORY_RECEIPT,BTC_ETF_HISTORY_DOC} from '../market/phase15-btc-etf-local-history.mjs';
import {FARSIDE_B174} from '../market/phase15-btc-farside-audit.mjs';
import {RETAIL_REPORT,ctaComparablePoints,PENSION_MID_REVISION,PENSION_REVISION_REFERENCE,NDX_CY_ESTIMATE} from '../market/phase15-use-followup.mjs';
import {dashboardEditions,dashboardNote} from './dashboard-valuation.mjs';
import {spotSamples,stackHistory,DRAM_PREVIOUS_PUBLIC,DRAM_LATEST_PUBLIC} from './chip-references.mjs';
import {publicSnapshot,fsrPrior} from './tracker-references.mjs';

// These are differences between published estimates, never daily returns.
// The chart may contain more history than the pair used by the summary.
const estimateBasis=new Map([
 ['nasdaq100_forward_pe','Nasdaq 발표판 간 차이'],
 ['sox_forward_pe','Nasdaq 발표판 간 차이'],
 ['sp500_forward_pe','연준 동일 보고서 내 관측값 차이'],
 ['algo_buying','미국 주식 횡보 가정 · 1주 전망 보도값 차이 · 실제 매매 제외'],
 ['retail_buying','1~11월 누적 전년 동기 차이 · 원차트 미대조'],
 ['hbm_price','보도일 기준 · 실제 계약가 증감 아님'],
 ['gpu_price','매물 평균 호가 차이 · 체결가 제외']
]);

function compareEstimates(id,samples,unit){
 const basis=estimateBasis.get(id);
 if(!basis)return;
 for(let i=1;i<samples.length;i++){
  const p=samples[i],a=samples[i-1];
  const hold=p.excludeChange||a.excludeChange||
   (p.benchmark?.repeated&&'동일 추정치 재수록')||
   (!a.published||!p.published||a.published>p.published?'발표 순서 미확인':'')||
   (id==='retail_buying'&&(!a.date.endsWith('-11-30')||!p.date.endsWith('-11-30')||
    Number(p.date.slice(0,4))-Number(a.date.slice(0,4))!==1)&&'전년 동기 미확인');
  if(hold){
   p.comparisonHold=hold+' · 증감 비교 보류';
   continue;
  }
  const delta=Number((p.value-a.value).toFixed(2));
  const detail=a.date+' 추정값 '+a.value.toLocaleString('ko-KR')+' '+unit+' 대비 '+
   (delta>0?'+':'')+delta.toLocaleString('ko-KR')+' '+unit+' (계산) · '+basis;
  p.estimateChange={prior:a.date,url:a.url,value:a.value,delta,unit,detail};
 }
}

export function reportSamples(id,asOf){
 if(!validDay(asOf))return null;
 function series(rows,basis,unit,kind,origin={},interval=0){
  const samples=rows.map(p=>({date:p.date,value:p.value,session:p.session,excludeChange:p.excludeChange,source:p.source??origin.source,
   url:p.url??origin.url,published:p.published??origin.published,publicationKind:p.publicationKind,...(p.benchmark&&{benchmark:p.benchmark})}))
   .filter(p=>p.date<=asOf&&(!p.published||p.published<=asOf))
   .sort((a,b)=>a.date.localeCompare(b.date));
  if(samples.length<2||samples.some((p,i)=>!validDay(p.date)||!Number.isFinite(p.value)||
   !p.source||!p.url?.startsWith('https://')||p.published&&(!validDay(p.published)||p.published<p.date)||
   i&&samples[i-1].date===p.date))return null;
  // One cited edition can report several observation dates.
  if(origin.published&&samples.every(p=>p.published===origin.published&&p.url===origin.url))
   for(const p of samples)p.publicationKind='공통 인용판';
  compareEstimates(id,samples,unit);
  const sources=samples.map(p=>p.excludeChange?unit+' · '+p.excludeChange:
   p.benchmark?.repeated?unit+' · 직전판과 동일':undefined);
  return {basis,kind,sources,samples,labels:samples.map(p=>interval===31?p.date.slice(0,7):p.date),
   lines:{[unit]:samples.map(p=>p.value)},breaks:samples.map((p,i)=>i>0&&
    (interval===7?!adjacentPeriods('주간',samples[i-1],p):Date.parse(p.date)-Date.parse(samples[i-1].date)>interval*86400000))};
 }
 switch(id){
  case 'margin_debt':
   return series(FINRA_REFERENCE.rows.map(([month,value])=>{
    // Month-only observations cannot be available at the start of that month.
    const end=new Date(month+'-01');
    end.setUTCMonth(end.getUTCMonth()+1,0);
    return {date:end.toISOString().slice(0,10),value};
   }),
    'FINRA 월말 잔고 · 게시일 미확인',FINRA_REFERENCE.unit,'보고',FINRA_REFERENCE,31);
  case 'retail_buying':
   return series(RETAIL_REPORT.points,'Vanda 1~11월 누적 · 원차트 미대조','십억 USD','보도 추정',RETAIL_REPORT);
  case 'institutional_buying':
   return series(ICI_DOMESTIC.points,'ICI 미국 주식 ETF 주간 순발행 · 기관 순매수와 별도','십억 USD','추정',ICI_DOMESTIC,7);
  case 'algo_buying':
   return series(ctaComparablePoints().map(p=>{
    const excludeChange=p.approximate?'전체 시나리오 근삿값':
     p.basis?.includes('불일치')?'보도 날짜 불일치':'';
    return {...p,published:p.date,value:p.weekly,excludeChange};
   }),
    'CTA 1주 매수 전망 · 보도일 기준','십억 USD','추정');
  case 'nasdaq100_forward_pe':
  case 'sox_forward_pe':{
   const key=id==='sox_forward_pe'?'sox':'ndx';
   const editions=dashboardEditions(asOf).filter(p=>p.known);
   const points=editions.map((p,i)=>{
    const quote=p[key],prior=editions[i-1]?.[key];
    // Compare only visible editions. A repeated quote is not a daily observation.
    const repeated=quote.value===prior?.value&&quote.average===prior.average;
    const benchmark={average:quote.average,gap:quote.gap,repeated,
     detail:dashboardNote(quote,key.toUpperCase())+(repeated?' · 직전 표시판과 동일 · 일별 변동 미확인':'')};
    return {...p,value:quote.value,benchmark,source:'Nasdaq Global Markets Dashboard'};
   });
   return series(points,'Nasdaq 12개월 선행 P/E · 발표판별 표본','배','추정');
  }
  case 'hbm_price':
   return series(stackHistory(asOf).map(p=>({...p,published:p.date})),
    'HBM3E 36GB 12-Hi 장기 계약가 · 보도일 기준','USD/스택','보도 추정',{source:'VLSI Korea Market'});
  case 'dram_price':{
   const points=spotSamples(id);
   // One dated snapshot per day. Label the session, never imply execution.
   for(const r of [publicSnapshot(id,MEMORY_SPOT.checkedOn),DRAM_PREVIOUS_PUBLIC,DRAM_LATEST_PUBLIC]){
    points.push({date:r.asOf.slice(0,10),session:r.asOf.slice(11,16)+' GMT+8',value:r.value,
     url:r.url,source:r.source});
   }
   return series(points,'DDR5 16Gb 4800/5600 현물 평균 호가','USD/칩','보고 · 2차 인용 포함',{},1);
  }
  case 'nand_price':{
   const points=spotSamples(id),r=publicSnapshot(id,asOf);
   if(r?.wafer&&r.report)points.push({date:r.asOf.slice(0,10),value:r.value,
    session:r.asOf.slice(11,16)+' GMT+8',source:r.source,url:r.report.url,published:r.report.published,publicationKind:'재확인 보도 · 최초 게시일 미확인'});
   return series(points,'512Gb TLC 주간 현물 평균 호가','USD/wafer','보고',{},7);
  }
 }
 if(!['cdx_ig','cdx_hy','gpu_price','sp500_forward_pe'].includes(id))return null;
 const r=publicSnapshot(id,asOf);
 if(!r)return null;
 const last={date:r.asOf,value:r.value};
 switch(id){
  case 'cdx_ig':
  case 'cdx_hy':
   return series(r.points,'5년물 공개 거래 '+(id==='cdx_ig'?'스프레드':'가격')+' 중앙값',r.unit,'보고',r,1);
  case 'gpu_price':
   return series([{date:r.priorDate,value:r.prior},last],'H100 PCIe 80GB 호가 · 체결가 제외','USD','추정',r);
  case 'sp500_forward_pe':
   return series([fsrPrior,last],'연준 금융안정보고서 · 선행 P/E','배','선행 추정',r);
 }
}

// Different metrics, providers and coverage counts are not time series.
export function reportFacts(id,asOf){
 if(!validDay(asOf))return null;
 if(id==='btc_etf'){
  const a=FARSIDE_B174,receipt=BTC_ETF_HISTORY_RECEIPT;
  if(receipt.sha!==a.coinBossSha||receipt.first!==a.first||receipt.last!==a.last||
     receipt.count!==a.commonDateRows||a.matchedNonblankAtOneDecimal+a.differentAfterRounding!==a.nonblankRows)return null;
  if(a.checkedOn>asOf||a.matchedNonblank+a.differentDisplayedTotals!==a.nonblankRows||
     a.nonblankRows+a.allBlankCommonRows!==a.commonDateRows)return null;
  return {basis:'Farside / CoinBoss · '+a.first+'~'+a.last+' · '+a.checkedOn+' 대조 · 공통 '+a.commonDateRows+'일',kind:'대조 기록 · 순유입액 제외',
   timing:'공통 관측 종료 '+a.last+' · Farside 자료일 '+a.pageDate+' · '+a.checkedOn+' 대조 · 공란은 순유입 0이 아님',
   citations:[{label:'Farside · '+a.pageDate+' 자료 · '+a.checkedOn+' 대조',url:a.sourceUrl},
    {label:'CoinBoss · '+receipt.retrievedAt.slice(0,10)+' UTC 보관본 · 소수 첫째 자리 반올림 후에도 '+a.differentAfterRounding+
     '일 불일치 · 공란은 0으로 처리하지 않음 · API 설명',url:BTC_ETF_HISTORY_DOC}],
   links:[a.sourceUrl,BTC_ETF_HISTORY_DOC],facts:[['표시 합계 일치',a.matchedNonblank+'일'],['합계 불일치',a.differentDisplayedTotals+'일'],['공란',a.allBlankCommonRows+'일']]};
 }
 if(id==='pension_buying'){
  const mid=PENSION_MID_REVISION,b=mid.alternate;
  const revised=PENSION_REVISION_REFERENCE.published<=asOf;
  const a=revised?PENSION_REVISION_REFERENCE:mid;
  if(a.target!==b.target||![a.published,b.published,mid.modelDateSource.published].every(d=>validDay(d)&&d<=asOf))return null;
  const facts=[['Goldman · '+a.date,a.value+' 십억 USD'],['BofA · '+b.date,b.value+' 십억 USD']];
  return {basis:a.target+'까지 매수 전망 · 기관별 기준일 다름',kind:'보도 추정 · 합산 제외',links:[a.url,b.url],
   timing:[a,b].map((p,i)=>facts[i][0]+' 기준 → '+p.published+' 보도').join(' · ')+' · 동일 기관의 전망 수정 아님',
   citations:[a,b,...(revised?[]:[mid.modelDateSource])].map((p,i)=>({
    label:[facts[i]?.join(' '),p.source,p.published+' 보도'].filter(Boolean).join(' · '),url:p.url})),
   facts,perSource:true};
 }
 if(id==='sp500_growth_margin'&&annual.published<=asOf)
  return {basis:annual.source+' · '+annual.target+' · '+annual.published+' 발표',kind:'추정',links:[annual.url],citations:[{label:annual.source+' · '+annual.published+' 발표',url:annual.url}],
   timing:annual.published+' 발표 · '+annual.target+' 연간 전망 · 이익 성장률과 순이익률은 별도 지표',
   facts:[['이익 성장률',annual.earnings+'%'],['매출 성장률',annual.revenue+'%'],['순이익률',annual.margin+'%']]};
 if(id==='nasdaq100_growth_margin'&&NDX_CY_ESTIMATE.asOf<=asOf){
  const {asOf:day,url,earnings,revenue}=NDX_CY_ESTIMATE;
  const eps=earnings.find(([y])=>y===2027)?.[1],sales=revenue.find(([y])=>y===2027)?.[1];
  if(!Number.isFinite(eps)||!Number.isFinite(sales))return null;
  return {basis:'Chart in Motion · CY2027 · '+day+' 자료 기준',kind:'자체 추정 · 컨센서스 별도',links:[url],citations:[{label:NDX_CY_ESTIMATE.source+' · '+day+' 자료 기준 · 성장률 산정일 미확인 · CY2027 순이익률 미확보 · EPS·매출 성장률만으로 같은 기준의 순이익률 산출 불가',url}],
   timing:day+' 자료 기준 · 성장률 산정일 미확인 · 컨센서스와 자체 추정 간 증감 비교 제외',
   facts:[['EPS 성장률',eps+'%'],['매출 성장률',sales+'%'],['순이익률','미확보']]};
 }
 return null;
}
