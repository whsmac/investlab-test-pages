import {fundFlowFacts,retailClientFacts} from './fund-flow-reference.mjs';
import {ndxAnnualReport,spAnnualReport,sterlingFacts} from './annual-reports.mjs';
import {pensionEditions} from './flow-editions.mjs';
import {verifiedEtfTotals,verifiedEtfWindow} from './etf-reconciliation.mjs';
// Display-only observations from existing 1.5 reports. Never infer a close
// or a release time from an observation date.
import {adjacentPeriods} from './observation-status.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {FINRA_REFERENCE} from '../market/phase15-finra-reference.mjs';
import {MEMORY_SPOT} from '../market/phase15-memory-spot-reference.mjs';
import {spreadPair,scalarSources} from './scalar-reference.mjs';
import {ICI_DOMESTIC} from '../market/phase15-public-gap-followup.mjs';
import {annual} from './earnings.mjs';
import {BTC_ETF_HISTORY_RECEIPT,BTC_ETF_HISTORY_DOC,BTC_ETF_HISTORY_SAMPLE} from '../market/phase15-btc-etf-local-history.mjs';
import {FARSIDE_B174,FARSIDE_B174_BLANK_DATES} from '../market/phase15-btc-farside-audit.mjs';
import {GPU_EXECUTED_ROLLING,RETAIL_REPORT,ctaComparablePoints} from '../market/phase15-use-followup.mjs';
import {dashboardEditions,dashboardNote} from './dashboard-valuation.mjs';
import {gpuOfferPair,spotSamples,stackHistory,DRAM_PREVIOUS_PUBLIC,DRAM_LATEST_PUBLIC} from './chip-references.mjs';
import {yahooBase,yahooHistory} from '../market/phase15-yahoo-vix.mjs';
import {PUBLIC_HOSTED_RISK} from '../market/phase15-public-scalar-history.mjs';
import {trackerReference,hyPrior,hyPriorPct,publicSnapshot,fsrPrior} from './tracker-references.mjs';

// These are differences between published estimates, never daily returns.
// The chart may contain more history than the pair used by the summary.
export const estimateSeries={
 retail_buying:{basis:'Vanda 1~11월 누적 · 원차트 미대조',unit:'십억 USD',source:RETAIL_REPORT.source},
 hbm_price:{basis:'HBM3E 36GB 12-Hi 장기 계약가 · 보도일 기준',unit:'USD/스택',source:'VLSI Korea Market'}
};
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
   return series(RETAIL_REPORT.points,estimateSeries[id].basis,estimateSeries[id].unit,'보도 추정',RETAIL_REPORT);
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
   const points=editions.map(p=>{
    const quote=p[key],{repeated}=quote;
    const benchmark={average:quote.average,gap:quote.gap,repeated,
     detail:dashboardNote(quote,key.toUpperCase())+(repeated?' · 직전 표시판과 동일 · 일별 변동 미확인':'')};
    return {...p,value:quote.value,benchmark,source:'Nasdaq Global Markets Dashboard'};
   });
   return series(points,'Nasdaq 12개월 선행 P/E · 발표판별 표본','배','추정');
  }
  case 'hbm_price':
   return series(stackHistory(asOf).map(p=>({...p,published:p.date})),
    estimateSeries[id].basis,estimateSeries[id].unit,'보도 추정',estimateSeries[id]);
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

// These are overlapping transaction samples, not consecutive quotes.
function executionFacts(asOf){
 const g=GPU_EXECUTED_ROLLING;
 const pair=g.points.filter(p=>validDay(p.published)&&p.published<asOf).slice(-2);
 if(pair.length!==2||pair[0].source!==pair[1].source||pair[0].url===pair[1].url||
    pair[0].date>=pair[1].date||pair[0].published>=pair[1].published||
    !pair.every(p=>validDay(p.date)&&p.date<=p.published&&p.source&&p.url?.startsWith('https://')&&
     Number.isFinite(p.value)&&p.value>0&&Number.isInteger(p.sample)&&p.sample>0))return null;
 const facts=pair.map(p=>[p.date+' 기준 · '+p.sample+'건',p.value.toLocaleString('en-US')+' '+g.unit]);
 return {basis:g.sku+' · CCIR',kind:g.kind+' · 호가와 별도',facts,perSource:true,
  timing:pair.map(p=>p.date+' 기준 → '+p.published+' 보도').join(' · ')+' · '+g.method,
  links:pair.map(p=>p.url),citations:pair.map((p,i)=>({url:p.url,
   label:[p.source,p.published+' 보도',facts[i].join(' · '),p.basis,g.method].filter(Boolean).join(' · ')}))};
}

// Supplement an external graph with dated saved observations only. The
// undated prior value in the hosted snapshot is never a comparison input.
export function hostedCloseFacts(id,asOf,ref,hosted){
 const last=scalarSources.get(id);
 if(!validDay(asOf)||!ref||ref.conflict||!hosted||hosted.date!==asOf||
    last?.date!==asOf||last.url!==hosted.url||last.kind!=='보고/종가')return null;
 const timing=hosted.timing+' · 모델 제외';
 const close={url:last.url,label:last.source+' · '+last.date+' '+last.value+' '+last.unit+' · '+timing};
 if(id==='vix'){
  const p=ref.cutoff,a=p?.prior;
  const saved=yahooBase.findLast(([day])=>day<asOf);
  if(!a||!saved||a.date!==saved[0]||a.value!==saved[1]||a.url!==yahooHistory||
     p.date!==asOf||p.value!==last.value||p.url!==yahooHistory+'?frequency=1d'||
     p.url!==ref.url||!Number.isFinite(p.delta)||Math.round(p.value*100)-Math.round(a.value*100)!==Math.round(p.delta*100))return null;
  return {basis:'VIX 종가 · 후속 자료 대조',kind:'보고 · 모델 제외',timing,
   facts:[[a.date,a.value.toFixed(2)+'점'],[p.date,p.value.toFixed(2)+'점'],
    ['두 종가 차이 (계산)',(p.delta>0?'+':'')+p.delta.toFixed(2)+'점']],
   citations:[{url:a.url,label:p.source+' · '+a.date+' '+a.value.toFixed(2)+'점 · 1.5 보관 종가'},
    {url:p.url,label:p.source+' · '+p.detail},close]};
 }
 if(id==='hy_spread'){
  const pair=spreadPair();
  if(!pair)return null;
  const {base,bp,detail}=pair;
  if(ref.date!==base.asOf||ref.url!==base.url||ref.display!==base.value.toFixed(2)+' %')return null;
  return {basis:'ICE BofA US HY OAS · 두 종가',kind:'보고 · 모델 제외',timing,
   facts:[[base.asOf,ref.display],[last.date,last.value.toFixed(2)+' %'],
    ['두 종가 차이 (계산)',(bp>0?'+':'')+bp+' bp']],
   citations:[{url:base.url,label:ref.source+' · '+detail+' · '+timing}]};
 }
 return null;
}

// The hosted charts include a later close. Use only the dated pair
// already checked for this observation, never an undated graph endpoint.
function riskFacts(id,asOf){
 if(asOf>=PUBLIC_HOSTED_RISK[id].date)return null;
 const ref=trackerReference(id,null,{},asOf);
 if(!ref||ref.conflict)return null;
 if(id==='vix'){
  const p=ref.cutoff,a=p?.prior;
  if(!a||p.date!==asOf||p.url!==a.url||!Number.isFinite(p.delta))return null;
  const timing='1.5 보관 종가 · 최초 공개 시각 미확인 · 모델 제외';
  return {basis:p.source,kind:'보고 · 두 거래일',timing,links:[p.url],
   citations:[{url:p.url,label:p.source+' · '+p.detail}],
   facts:[a,p].map(q=>[q.date,q.value.toFixed(2)+'점'])};
 }
 const edge=ref.priorEvidence;
 if(!edge||edge.end!==asOf||edge.date!==hyPrior?.asOf||edge.url!==hyPrior.url)return null;
 const timing=hyPrior.publicationDate+' ALFRED 발표판 · '+edge.end+' 종가 최초 공개 시각 미확인 · 모델 제외';
 const facts=[[edge.date,hyPriorPct+' %'],[edge.end,ref.display]];
 return {basis:'ICE BofA US HY OAS · BAMLH0A0HYM2',kind:'보고 · 두 거래일',timing,
  links:[edge.url,ref.url],facts,perSource:true,citations:[
   {url:edge.url,label:facts[0].join(' · ')+' · '+hyPrior.source+' · '+hyPrior.publicationDate+' 발표판'},
   {url:ref.url,label:facts[1].join(' · ')+' · '+ref.source+' · 최초 공개 시각 미확인'}]};
}

// B147 records a sample check, not a verified daily flow or the later
// full-table reconciliation. No private API rows enter the display.
function etfSampleFacts(asOf){
 const s=BTC_ETF_HISTORY_SAMPLE,r=BTC_ETF_HISTORY_RECEIPT;
 if(asOf!==s.checkedOn||r.retrievedAt.slice(0,10)!==asOf||r.first!==s.first||r.last!==s.last||
    s.last>asOf||s.fullSeriesEqual!==false||s.aggregateMismatch!==true||
    !Number.isInteger(s.matched)||s.matched<=0||s.different!==0||s.matched>r.count)return null;
 const timing=asOf+' 표본 대조 · 종가 전 대조 여부 미확인 · 누계 불일치 · 일별 순유입 미확정';
 return {basis:'Farside / CoinBoss · '+s.first+'~'+s.last,kind:'표본 대조 · 누계 불일치',
  timing,links:[FARSIDE_B174.sourceUrl,BTC_ETF_HISTORY_DOC],
  citations:[{url:FARSIDE_B174.sourceUrl,label:'Farside · '+timing},
   {url:BTC_ETF_HISTORY_DOC,label:'CoinBoss · '+r.retrievedAt+' 보관 · API 설명 · 원자료 제외'}],
  facts:[['표본 일치',s.matched+'건'],['누계','불일치'],['일별 순유입','미확정']]};
}

// Different metrics, providers and coverage counts are not time series.
export function reportFacts(id,asOf){
 if(!validDay(asOf))return null;
 if(id==='hy_spread'||id==='vix')return riskFacts(id,asOf);
 if(id==='gpu_price'&&asOf<gpuOfferPair.published)return executionFacts(asOf);
 if(id==='retail_buying'&&asOf<RETAIL_REPORT.published)return retailClientFacts(asOf);
 // Never use the later ICI edition to fill an earlier weekly chart.
 if(id==='institutional_buying'&&asOf<ICI_DOMESTIC.published)return fundFlowFacts(asOf);
 if(id==='btc_etf'){
  const a=FARSIDE_B174,receipt=BTC_ETF_HISTORY_RECEIPT;
  if(a.checkedOn>asOf)return etfSampleFacts(asOf);
  if(!verifiedEtfTotals)return null;
  const blanks=FARSIDE_B174_BLANK_DATES;
  const years=[...new Set(blanks.map(day=>day.slice(0,4)))];
  return {basis:'Farside / CoinBoss · '+a.first+'~'+a.last+' · '+a.checkedOn+' 대조 · 공통 '+a.commonDateRows+'일',kind:'대조 기록 · 순유입액 제외',
   timing:'공통 관측 종료 '+a.last+' · Farside 자료일 '+a.pageDate+' · '+a.checkedOn+' 대조 · '+a.latestAllBlankNotInCoinBoss+' 공란은 공통 기간 밖 · CoinBoss 미수록 · 순유입 0이 아님',
   comparisonNote:verifiedEtfWindow.note,
   exclusions:years.map(year=>{
    const days=blanks.filter(day=>day.startsWith(year+'-'));
    return year+'년 ('+days.length+'일) · '+days.map(day=>day.slice(5)).join(', ');
   }),
   citations:[{label:'Farside · '+a.pageDate+' 자료 · '+a.checkedOn+' 대조',url:a.sourceUrl},
    {label:'CoinBoss · '+receipt.retrievedAt.slice(0,10)+' UTC 보관본 · 소수 첫째 자리 반올림 후에도 '+a.differentAfterRounding+
     '일 불일치 · 공란은 0으로 처리하지 않음 · API 설명',url:BTC_ETF_HISTORY_DOC}],
   links:[a.sourceUrl,BTC_ETF_HISTORY_DOC],facts:[['표시 합계 일치',a.matchedNonblank+'일'],['합계 불일치',a.differentDisplayedTotals+'일'],['공통 기간 공란',a.allBlankCommonRows+'일']]};
 }
 if(id==='pension_buying'){
  const pair=pensionEditions(asOf);
  if(!pair)return null;
  const {a,b,proof}=pair;
  const facts=[['Goldman · '+a.date,a.value+' 십억 USD'],['BofA · '+b.date,b.value+' 십억 USD']];
  return {basis:a.target+'까지 매수 전망 · 기관별 기준일 다름',kind:'보도 추정 · 합산 제외',links:[a.url,b.url],
   timing:[a,b].map((p,i)=>facts[i][0]+' 기준 → '+p.published+' 보도').join(' · ')+(proof?' · Goldman 기준일 확인 '+proof.published:'')+' · 동일 기관의 전망 수정 아님',
   citations:[a,b,...(proof?[proof]:[])].map((p,i)=>({
    label:[facts[i]?.join(' '),p.source,p.published+' 보도'].filter(Boolean).join(' · '),url:p.url})),
   facts,perSource:true};
 }
 const sp=id==='sp500_growth_margin'&&spAnnualReport(asOf);
 if(sp)return {comparisonNote:sp.comparisonNote,basis:annual.source+' · '+annual.target+' · '+annual.published+' 발표',kind:'추정',links:[annual.url],citations:[{label:annual.source+' · '+annual.published+' 발표',url:annual.url}],
   timing:annual.published+' 발표 · '+annual.target+' 연간 전망 · 이익 성장률과 순이익률은 별도 지표',
   facts:[['이익 성장률',annual.earnings+'%'],['매출 성장률',annual.revenue+'%'],['순이익률',annual.margin+'%']]};
 if(id==='nasdaq100_growth_margin'){
  const report=ndxAnnualReport(asOf);
  if(!report)return sterlingFacts(asOf);
  const {date:day,url,eps,sales,source}=report;
  return {comparisonNote:report.comparisonNote,basis:'Chart in Motion · CY2027 · '+day+' 자료 기준',kind:'자체 추정 · 컨센서스 별도',links:[url],citations:[{label:source+' · '+day+' 자료 기준 · 성장률 산정일 미확인 · CY2027 순이익률 미확보 · EPS·매출 성장률만으로 같은 기준의 순이익률 산출 불가',url}],
   timing:day+' 자료 기준 · 성장률 산정일 미확인 · 컨센서스와 자체 추정 간 증감 비교 제외',
   facts:[['EPS 성장률',eps+'%'],['매출 성장률',sales+'%'],['순이익률','미확보']]};
 }
 return null;
}
