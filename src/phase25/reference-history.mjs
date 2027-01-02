import {AP_CLOSE_BASIS as ap,AP_CLOSE_SPECS} from '../market/phase15-ap-close-local-report.mjs';
import {moodEvidence} from './sentiment-evidence.mjs';
import {priceEdition} from './inflation-editions.mjs';
// One display edition per indicator. Observation coverage never grants v3 eligibility.
import {validDay} from '../market/phase15-model.mjs';
import {PUBLIC_GAP_REFS} from '../market/phase15-public-gap-followup.mjs';
import {pairedReports} from './paired-reports.mjs';
import {CNN_BENZINGA_HISTORY,CNN_CLOSE_REFERENCE} from '../market/phase15-use-followup.mjs';
import {receiptCalendar,reportingCalendar,samplePublication} from './receipt-calendar.mjs';
import {inflationComparison} from './tracker-references.mjs';
import {dailyComparisons} from './daily-comparison.mjs';
import {balanceComparisons} from './balance-comparison.mjs';
import {reportSamples} from './report-samples.mjs';
import {byId} from '../market/phase15-registry.mjs';
import {indexGap} from './index-sessions.mjs';
import {quoteBreak} from './public-breaks.mjs';
import {yahooFxEvidence,reportedChartPoint,issuedValue,publicValue,directChange,inputPairSource} from './public-inputs.mjs';
import {DGS2_ROWS,PUBLIC_BTC_NOTICE,publicIndexReference,NQ_RTH_REFERENCE} from '../market/phase15-index-public-history.mjs';
import {historySeries,policyMove,historyReviewDay} from './public-history-reference.mjs';
import {PUBLIC_HOSTED_RISK,hostedRiskChart} from '../market/phase15-public-scalar-history.mjs';
import {scalarSources,nyFedReceipt} from './scalar-reference.mjs';

export const priceIds=['cpi_headline','cpi_core','ppi_headline','ppi_core','pce_headline','pce_core'];
const editions=new Map([...historySeries,...Array.from(scalarSources,([id,s])=>[id,s.rows]),
 ['us2y',DGS2_ROWS],['cnn_fear_greed',CNN_BENZINGA_HISTORY.points],
 ...priceIds.map(id=>[id,PUBLIC_GAP_REFS[id].points])]);

// An observation, a release and a later collection are different events.
// Retain the complete archive span while separating known late observations.
function historyWindow(id,asOf,rows,period){
 const events=new Map(),excluded=new Map();
 for(const entry of receiptCalendar(asOf)){
  const event=reportingCalendar.find(r=>r[1]===entry[1]&&r[2]===entry[2]&&r[4]===entry[4])??entry;
  const [ids,key]=event;
  if(!ids.includes(id))continue;
  if(!events.has(key))events.set(key,[]);
  events.get(key).push(event);
 }
 const monthly=priceIds.includes(id)||id==='m2';
 if(!events.size&&!monthly&&id!=='sofr'&&id!=='cnn_fear_greed')return {events,excluded};
 for(const p of rows){
  if(p.date>asOf)break;
  const key=period(p);
  // A month key is not a publication timestamp for a completed monthly series.
  if(key.length===7&&asOf.startsWith(key))excluded.set(p.date,key+' 해당 월 집계 미완료');
  // Only a confirmed first publication blocks earlier display. A later
  // document quoting an old figure is not its first publication.
  if(id==='ppi_core'){
   const first=priceEdition(id,p.sourceUrl??PUBLIC_GAP_REFS[id].url,asOf,p.date)?.firstRelease;
   if(first>asOf)excluded.set(p.date,key+' 관측분 '+first+' 최초 발표');
  }
  // NY Fed announces SOFR the next business day. Do not guess the exact date.
  if(id==='sofr'&&p.date===asOf)excluded.set(p.date,key+' 다음 영업일 공표');
  if(id==='cnn_fear_greed'&&p.published>=asOf)
   excluded.set(p.date,key+(p.published===asOf?' 종가 전 보도 미확인':' 기준일 이후 보도'));
  for(const [,,day,,,afterClose] of events.get(key)??[]){
   if(day>asOf||day===asOf&&afterClose)
    excluded.set(p.date,key+' 관측분 '+day+(afterClose?' 장 마감 후':'')+' 발표');
  }
 }
 return {events,excluded};
}

export function referenceHistory(id,asOf){
 const rows=editions.get(id);
 if(!rows?.length||!validDay(asOf))return null;
 const monthly=priceIds.includes(id)||id==='m2';
 const cnn=id==='cnn_fear_greed';
 const count=rows.findLastIndex(p=>p.date<=asOf)+1;
 const period=p=>p?.date.slice(0,monthly?7:10);
 const first=count?period(rows[0]):'',last=period(rows[count-1])??'';
 const late=rows.length-count;
 const gaps=[];
 if(monthly&&count){
  const seen=new Set(rows.slice(0,count).map(period));
  const cursor=new Date(first+'-01T00:00:00Z');
  while(cursor.toISOString().slice(0,7)<last){
   const month=cursor.toISOString().slice(0,7);
   if(!seen.has(month))gaps.push(month);
   cursor.setUTCMonth(cursor.getUTCMonth()+1);
  }
 }
 const unit=monthly?'개월':'일';
 const range=count?first+'~'+last+' 중 '+count+unit:'기준일까지 관측 없음';
 // A report on the cutoff date does not prove it preceded the close.
 const reports=cnn?rows.slice(0,count):[];
 const after=cnn?reports.filter(p=>p.published>asOf).length:null;
 const sameDay=cnn?reports.filter(p=>p.published===asOf).length:null;
 const prior=reports.findLast(p=>p.published<asOf);
 const p=cnn?prior:rows[count-1]??rows[0];
 const ref=PUBLIC_GAP_REFS[id];
 const source=cnn?CNN_BENZINGA_HISTORY.source:id==='us2y'?'Federal Reserve H.15 / FRED DGS2':p.source??ref?.source;
 const url=cnn?p?.url:id==='us2y'?'https://fred.stlouisfed.org/data/DGS2':p.sourceUrl??ref?.url;
 const kind=cnn?'보고/2차':p.kind??ref?.kind??'보고';
 const timing=cnn?['기준일 전 보도 '+(count-after-sameDay)+'건',
  sameDay&&'당일 보도 '+sameDay+'건 (종가 전 공개 미확인)',after&&'기준일 후 보도 '+after+'건 포함',
  prior&&'직전 보도 '+prior.published+' ('+prior.date+' 마감 '+prior.value+'점 · 2차 보고)'].filter(Boolean).join(' · '):'관측일과 당시 공개 시점은 별도';
 const {events,excluded}=historyWindow(id,asOf,rows,period);
 const label=['1.5 참고 이력 '+range,excluded.size&&'그래프 제외 · '+[...excluded.values()].join(', '),gaps.length&&'보관본 누락 '+gaps.join(', '),late&&'이후 '+late+unit+' 제외',timing].filter(Boolean).join(' · ');
 return {first,last,count,late,after,sameDay,prior,source,url,kind,label,events,excluded};
}

// Read the same edition as the audit. Keep each release cadence and leave
// missing observations disconnected instead of drawing through the gap.
function dailyBreak(p,i,rows){
 if(!i)return false;
 const days=(Date.parse(p.date)-Date.parse(rows[i-1].date))/86400000;
 return !!p.breakBefore||days>1&&!(days===3&&new Date(p.date).getUTCDay()===1);
}

export function withStoredComparison(id,reference,item,fx,asOf){
 if(reference?.changeLabel||reference?.comparisonHold||reference?.conflict)return reference;
 if(id==='usdkrw'&&reference&&reference.date===asOf&&reference.source==='Yahoo Finance KRW=X'){
  const days=yahooFxEvidence(fx,asOf);
  const [prior,last]=[...days.keys()].sort().slice(-2).map(date=>days.get(date));
  if(!prior||!last||last.date!==asOf||dailyBreak(last,1,[prior,last])||
     reference.display!==last.value.toFixed(2)+' KRW/USD')return reference;
  const delta=directChange(id,'KRW/USD',prior.value,last.value);
  return {...reference,changeLabel:prior.date+' 대비 '+delta.display,
   priorLabel:prior.date+' KRW=X 보고 '+prior.value.toFixed(2)+' KRW/USD · H.10과 별도'};
 }
 if(reference&&id!=='nasdaq100')return reference;
 const saved=storedCloseReference(id,item,asOf);
 if(!reference)return saved??null;
 // Preserve the exchange quote. Calculate both sides of the change from
 // the same Yahoo series only when the published level agrees to cents.
 if(reference.date!==asOf||!saved?.chart||
    reference.display!==saved.chart.samples.at(-1).value.toFixed(2)+' pt')return reference;
 return {...reference,changeLabel:'Yahoo Finance '+saved.changeLabel,priorLabel:saved.priorLabel,
  comparisonUrl:saved.url,comparisons:[...reference.comparisons,...saved.comparisons]};
}

// A market close remains available for context when the selected model has
// no tracker weights. Never synthesize a direct model input or issue record.
export function storedCloseReference(id,item,asOf){
 if(!['nasdaq100','sp500','wti','us10y'].includes(id)||!validDay(asOf)||!Array.isArray(item?.rows)||
    item.id!==id||item.private||item.estimated!==false)return;
 const {unit,binding}=byId.get(id);
 if(item.unit!==unit||['route','symbol','source','sourceUrl'].some(k=>item.binding?.[k]!==binding[k]))return;
 const history=item.rows.filter(r=>r?.date<=asOf);
 const prior=history.at(-2),last=history.at(-1);
 if(!last||item.rows.filter(r=>r?.date===asOf).length!==1||last.date!==asOf||!reportedChartPoint(id,last))return;
 const point={id,unit,fields:[last.value],date:last.date,source:binding.source,
  publicSourceUrl:binding.sourceUrl,estimated:false,previousDate:prior?.date,previousValue:prior?.value};
 const chart=directPlot(point,item,asOf);
 const ref={date:last.date,kind:'보고',source:binding.source+' · '+binding.symbol,
  url:binding.sourceUrl,display:publicValue(point),note:'1.5 저장 종가 · 참고용',comparisons:[]};
 if(!chart||chart.breaks.at(-1))return {...ref,comparisonHold:'직전 보고 종가 또는 연속성 확인 필요'};
 for(const sample of chart.samples){
  sample.role=sample.role.replace('직접 입력','참고 종가');
  delete sample.endpoint;
 }
 const daily=chart.samples.at(-1).daily;
 return {...ref,chart,priorLabel:daily.detail,changeLabel:prior.date+' 대비 '+daily.display,
  comparisons:[{source:ref.source,url:ref.url,detail:daily.detail}]};
}

// The model uses the direct pair, not every point visible on the chart.
// Pin both endpoints and keep H.10 separate from the later Yahoo fallback.
export function directPlot(input,item,asOf,fx){
 if(!input||!issuedValue(input)||!input.publicSourceUrl||!validDay(asOf)||
    item?.private||item?.id!==input.id||item.unit!==input.unit||!Array.isArray(item.rows)||
    !validDay(input.date)||input.date>asOf)return null;
 const pair=inputPairSource(input,asOf);
 if(input.signs!==undefined&&!pair)return null;
 const {binding,unit}=byId.get(input.id);
 if(unit!==input.unit)return null;
 const rows=item.rows.filter(p=>p?.date<=input.date&&
  (input.id!=='usdkrw'||p.source==='Federal Reserve H.10 DEXKOUS')).slice(-60);
 if(rows.length<2||quoteBreak(rows.at(-2),rows.at(-1))||rows.at(-1).date!==input.date||rows.at(-1).value!==input.fields[0]||
    rows.at(-2).date!==input.previousDate||rows.at(-2).value!==input.previousValue||
    rows.some((p,i)=>!reportedChartPoint(input.id,p)||
     i&&p.date<=rows[i-1].date))return null;
 const source=input.id==='usdkrw'?'Federal Reserve H.10 DEXKOUS':binding.source;
 if(input.publicSourceUrl!==binding.sourceUrl||input.source&&input.source!==source)return null;
 const samples=rows.map(({date,value})=>({date,value,source,url:binding.sourceUrl,
  endpoint:date===input.date?'기준값':date===input.previousDate?'직전값':null,
  role:date===input.date?'직접 입력 · 기준값':date===input.previousDate?'직접 입력 · 직전값':'과거 이력 · 현재 방향 산출 제외'}));
 if(input.id==='usdkrw'&&!input.private&&fx){
  const source='Yahoo Finance KRW=X';
  const points=[...yahooFxEvidence(fx,input.date).values()].filter(Boolean);
  attachComparisons(samples,{source,points,url:'https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json'},
   input.date,input.unit,'H.10과 관측 시각·기준 별도 · 등락률 아님');
 }
 // Equity benchmarks follow exchange sessions. FX and futures have other calendars.
 const benchmark=input.id==='sp500'||input.id==='nasdaq100';
 const breaks=rows.map((p,i)=>i>0&&(benchmark&&!p.breakBefore?
  indexGap(rows[i-1].date,p.date):dailyBreak(p,i,rows)));
 if(benchmark&&breaks.at(-1))return null;
 for(let i=1;i<rows.length;i++){
  const p=samples[i],prior=samples[i-1];
  if(benchmark&&breaks[i]||quoteBreak(rows[i-1],rows[i])){
   breaks[i]=true;
   p.comparisonHold='만기·가격 기준 또는 관측 구간 단절 · 비교 제외';
   continue;
  }
  const change=directChange(input.id,input.unit,prior.value,p.value);
  const gap=breaks[i];
  const detail=prior.date+' 관측값 '+publicValue({...input,fields:[prior.value]})+' 대비 '+
   change.display+' (계산)'+(gap?' · 관측 간격 있음 · 전일 대비 아님':'');
  p.daily={prior:prior.date,value:prior.value,...change,gap,detail};
 }
 return {samples,labels:rows.map(p=>p.date),lines:{[input.unit]:rows.map(p=>p.value)},
  pair,breaks,kind:'보고',basis:input.id==='usdkrw'?'연준 H.10':'Yahoo Finance'};
}

// Secondary reports can be checked after the forecast. Keep them out of
// chart lines, time-series changes and model inputs, even when values match.
function attachComparisons(samples,other,asOf,unit,limit){
 for(const {first,second,difference} of pairedReports(samples,other.points,asOf)){
  const timing=other.checked?(other.checked>asOf?'전망일 이후 대조 ':'대조 ')+other.checked:'공개 시각 미확인';
  first.crossCheck={source:other.source,url:second.sourceUrl??other.url,value:second.value,
   checked:other.checked,difference,unit,detail:[first.date+(unit==='KRW/USD'?' 환율 보고':' 마감 보고'),second.value.toLocaleString('ko-KR')+' '+unit,
    difference?'출처 간 절대 차이 '+difference.toLocaleString('ko-KR')+' '+unit:'보고값 일치',
    timing,limit,unit==='USD/BTC'&&first.date===asOf?'기준일 미국 장 마감 후 · 사후 참고':'','모델 제외'].filter(Boolean).join(' · ')};
 }
}

function sampledIndex(id,asOf){
 if(!validDay(asOf)||!['dow','nasdaq','sox','nasdaq100_futures'].includes(id))return null;
 const ref=publicIndexReference(id,'3y');
 // Profitabul's sparse regular-session samples span a quarter. Do not
 // interpolate missing sessions or treat the series as a rolled contract.
 const days=id==='nasdaq100_futures'?90:30;
 const rows=ref.points.filter(p=>p.date<=asOf&&Date.parse(asOf)-Date.parse(p.date)<=days*86400000);
 if(rows.length<2)return null;
 const samples=rows.map(p=>({date:p.date,value:p.value,url:p.sourceUrl,
  source:id==='sox'?new URL(p.sourceUrl).hostname:ref.source}));
 const report=AP_CLOSE_SPECS.find(r=>r.id===id);
 if(report&&report.sourceDate<=asOf){
  const point=samples.find(p=>p.date===report.asOf&&p.url===report.url);
  if(point){
   point.published=report.sourceDate;
   point.afterClose=true;
   point.session='AP 장 마감 후 보도 '+ap.reportedAt+' · 공식 종가 미확인';
  }
 }
 if(id==='nasdaq100_futures'){
  attachComparisons(samples,NQ_RTH_REFERENCE,asOf,'pt','월물·정산가 미확인');
  for(const p of samples)p.comparisonHold='월물·롤 기준 및 CME 정산가 미확인 · 증감 비교 보류';
 }
 return {samples,labels:rows.map(p=>p.date),lines:{[ref.unit]:rows.map(p=>p.value)},breaks:rows.map(dailyBreak),
  kind:'보고',basis:id==='nasdaq100_futures'?'정규장 마감 표본 · 정산가 미확인':'종가 표본 · 관측일만 표시'};
}

// The decision and the effective date are separate. Carry only the source
// of the verified decision forward, never its publication date or its delta.
function attachPolicyDecision(samples,asOf){
 const ref=PUBLIC_GAP_REFS.fed_target_range;
 const move=policyMove(ref,asOf);
 if(!move)return;
 const {a,b,before,after,amount}=move;
 const start=samples.findIndex(p=>p.date===b.date);
 const day=samples[start]?.release?.day;
 if(!day||day>b.date||!ref.url.endsWith('monetary'+day.replaceAll('-','')+'a.htm'))return;
 for(let i=start;i<samples.length;i++){
  const p=samples[i];
  if(p.value.lower!==b.value.lower||p.value.upper!==b.value.upper||
   i>start&&(p.release||Date.parse(p.date)-Date.parse(samples[i-1].date)!==86400000))break;
  p.decision={effective:b.date,url:ref.url,detail:'FOMC '+day+' 결정 · '+b.date+' 효력 발생'};
  if(i!==start||samples[i-1]?.date!==a.date)continue;
  const detail=a.date+' '+before+'% → '+after+'% · 상·하한 각각 '+(amount>0?'+':'')+amount+' bp (계산)';
  p.bounds=['lower','upper'].map(key=>({prior:a.date,value:a.value[key],delta:amount,
   unit:'bp',url:key==='lower'?a.sourceUrl:a.upperUrl,detail}));
 }
}

// Navigate only an existing comparison. Same-source observations can skip
// intervening reports, and a missing month is never a comparison endpoint.
export function comparisonIndex(chart,i){
 const p=chart.samples?.[i];
 if(!p||i<1||p.monthly?.gap)return -1;
 const change=p.sameSource??p.estimateChange??p.daily??p.bounds?.[0]??p.balance??p.monthly;
 if(!change?.prior)return -1;
 const j=chart.labels.indexOf(change.prior),a=chart.samples[j];
 if(!a||j>=i||(!p.sameSource&&j!==i-1))return -1;
 if(p.bounds){
  return p.bounds.length===2&&p.bounds.every((bound,k)=>bound.prior===change.prior&&
   bound.url===(k?a.upperUrl:a.url)&&bound.value===(k?a.value.upper:a.value.lower))?j:-1;
 }
 if(change.url&&change.url!==a.url)return -1;
 return change.value===a.value||change===p.balance?j:-1;
}

// These anchors explain the latest observation without replacing its normal
// comparison. In particular a missing CPI month must remain a chart break.
export function contextAnchor(id,chart,evidence){
 const last=chart?.samples?.at(-1);
 if(!last)return;
 if(id==='fed_target_range'&&last.decision){
  const index=chart.labels.indexOf(last.decision.effective);
  const start=chart.samples[index];
  if(index>0&&index<chart.samples.length-1&&start.decision?.url===last.decision.url&&
     comparisonIndex(chart,index)>=0&&start.bounds&&start.value.lower===last.value.lower&&
     start.value.upper===last.value.upper)return {index,label:'효력 발생일'};
 }
 if(evidence?.points?.length!==2)return;
 const [a,b]=evidence.points;
 const index=chart.labels.indexOf(a.date),prior=chart.samples[index];
 if(!prior||index>=chart.samples.length-1||b.date!==chart.labels.at(-1)||
    a.url!==prior.url||b.url!==last.url||a.value!==prior.value||b.value!==last.value)return;
 if((id==='cpi_headline'||id==='cpi_core')&&last.monthly?.gap&&evidence.change&&
    a.date===String(Number(b.date.slice(0,4))-1)+b.date.slice(4))
  return {index,label:'1년 전 같은 달'};
 if(id==='sox_forward_pe'&&last.benchmark?.repeated&&!evidence.change&&
    index===chart.samples.length-2&&prior.value===last.value&&a.url!==b.url&&
    a.published===prior.published&&b.published===last.published&&a.published<b.published)
  return {index,label:'동일 추정치 직전판'};
}

export function referencePlot(id,asOf){
 const plot=dailyComparisons(id,balanceComparisons(id,observationPlot(id,asOf),asOf),asOf);
 // Preserve the individual quotes, but never draw an implied move where
 // the two endpoints were explicitly ruled incomparable.
 plot?.samples.forEach((p,i)=>{
  if(i&&p.comparisonHold)plot.breaks[i]=true;
 });
 return plot;
}

function observationPlot(id,asOf){
 const h=referenceHistory(id,asOf);
 if(!h?.count)return sampledIndex(id,asOf)??reportSamples(id,asOf);
 const monthly=priceIds.includes(id)||id==='m2';
 const weekly=['tga','fed_assets','fed_treasuries','bank_reserves'].includes(id);
 const cnn=id==='cnn_fear_greed';
 const period=p=>p.date.slice(0,monthly?7:10);
 const rows=editions.get(id).slice(0,h.count)
  .filter(p=>!h.excluded.has(p.date))
  .slice(-(monthly?24:weekly?26:id==='fed_target_range'?90:60));
 if(rows.length<2)return null;
 const labels=rows.map(period);
 const breaks=rows.map((p,i)=>{
  if(!i)return false;
  const days=(Date.parse(p.date)-Date.parse(rows[i-1].date))/86400000;
  if(p.breakBefore)return true;
  if(monthly||weekly)return days>(monthly?31:7);
  if(['btc','fear_greed','fed_target_range'].includes(id))return days>1;
  // Bridge only a normal Friday-to-Monday weekend, never a missing weekday.
  return dailyBreak(p,i,rows);
 });
 const unit=scalarSources.get(id)?.unit??({btc:'USD/BTC',tga:'USD 백만',cnn_fear_greed:'점'})[id]??'%';
 const lines=id==='fed_target_range'?{'하한 %':rows.map(p=>p.value.lower),'상한 %':rows.map(p=>p.value.upper)}:
  {[unit]:rows.map(p=>p.value)};
 const basis=cnn?'마감일 기준 · 기준일 전 2차 보도만 · 공식 종가 미확인':
  id==='sofr'?'SOFR 유효일 기준 · 다음 영업일 공표':
  id==='srf'?'전체 담보 낙찰 합계 · 시험 포함 · 정규 SRF 사용액과 구분':
  id==='fed_target_range'?'일별 효력 범위':id==='us2y'?'미 국채 2년물 금리':id==='tga'?'수요일 잔액':
  id==='btc'?'UTC 일말 기준가격 · 미국 장 마감 후':priceIds.includes(id)?'전년 동월 대비':scalarSources.get(id)?.basis;
 const samples=rows.map(p=>{
  const events=h.events.get(period(p))??[];
  const [,,day,agency,link,afterClose]=events.length===1?events[0]:[];
  return {date:p.date,value:p.value,source:p.source??h.source,
   url:cnn?p.url:p.sourceUrl??h.url,upperUrl:p.upperUrl,published:p.published,
   receipt:nyFedReceipt(id,p.date,asOf),
   release:day?{day,agency,link,afterClose:!!afterClose}:null};
 });
 if(id==='fear_greed')for(const p of samples){
  const evidence=moodEvidence(p,asOf);
  if(evidence)p.mood=evidence;
 }
 if(id==='fed_target_range')attachPolicyDecision(samples,asOf);
 if(priceIds.includes(id)){
  for(const p of samples)Object.assign(p,priceEdition(id,p.url,asOf,p.date));
  for(let i=1;i<samples.length;i++){
   const previous=samples[i-1],current=samples[i];
   const comparison=inflationComparison(previous,current);
   current.monthly=comparison.gap?comparison:
    {...comparison,prior:labels[i-1],value:previous.value,url:previous.url};
   if(comparison.gap)breaks[i]=true;
   else if(previous.edition!==current.edition){
    current.monthly.previousEdition=previous.edition;
    current.monthly.note+=' · 전월 인용판 '+previous.edition+' · 판본 간 수정 가능';
   }
  }
 }
 if(id==='btc'){
  const last=samples.at(-1);
  if(last.date===asOf)last.role='기준일 미국 장 마감 후 · 사후 참고 · 계산 제외';
  attachComparisons(samples,publicIndexReference('btc','3y'),asOf,unit,'UTC 일말과 산출 시점 별도 · 등락률 아님');
 }
 if(cnn)attachComparisons(samples,CNN_CLOSE_REFERENCE,asOf,'점','2차 집계 · 공식 종가 미확인');
 return {lines,labels,breaks,basis,notice:id==='btc'?PUBLIC_BTC_NOTICE:undefined,source:h.source,kind:h.kind,samples};
}

// Open only on a user's click. Do not mirror or download the underlying series.
export function hostedPlot(id,asOf){
 if(!validDay(asOf)||!Object.hasOwn(PUBLIC_HOSTED_RISK,id))return null;
 const risk=PUBLIC_HOSTED_RISK[id];
 if(risk.date>asOf)return null;
 const chart=hostedRiskChart(risk);
 const detail=chart.start+'~'+chart.end+' · 마지막 관측 '+risk.value+' '+risk.unit+' · '+risk.kind;
 const timing=[risk.date+' 종가',historyReviewDay+' KST 대조',historyReviewDay>asOf&&'전망 기준일 이후 확인',
  '최초 공개 시각 미확인 · 외부 그래프 보관본의 직전값 날짜 미확인'].filter(Boolean).join(' · ');
 return {...chart,source:risk.source,date:risk.date,kind:risk.kind,detail,timing};
}

// A card can quote a different edition, metric or reporting day from the
// chart. Never subtract the two endpoints or infer a same-day conflict.
export function chartTiming(id,reference,asOf,chart,hosted){
 const date=reference?.date?.slice(0,10);
 const last=chart?.labels.at(-1)??hosted?.date;
 if(!validDay(asOf))return '';
 if(!last){
  const risk=PUBLIC_HOSTED_RISK[id];
  return risk?.date>asOf?'FRED 그래프 종료일 '+risk.date+' · 전망 기준일 이후 관측 포함으로 표시 보류':'';
 }
 const point=chart?.samples?.at(-1);
 const late=id==='btc'&&point?.role?.includes('사후 참고')?'미국 장 마감 후 UTC 일말':
  point&&samplePublication(point,asOf).status==='later'?'기준 종가 이후 발표·보도':'';
 const end=late?'그래프 마지막 관측 '+last+' · '+late+' · 계산 제외':'';
 if(id==='btc'&&date===last)return (end||last)+' · 장중 보도와 UTC 일말 기준가격은 별도 · 등락률 비교 제외';
 if(!validDay(date)||date.startsWith(last))return end;
 const reason={
  fed_target_range:'결정 효력일과 일별 범위',
  retail_buying:'Vanda 1~11월 누적과 Goldman Sachs 연간 누적 추정은 별도 · 직접 비교 제외',
  algo_buying:'모델 기준일과 전망 보도일',
  sox_forward_pe:'기관별 추정 기준이 다름',
  hbm_price:'Gb당 가격과 스택당 계약가 구분'
 }[id];
 return [end||'그래프 마지막 관측 '+last,(date>asOf?'전망일 이후 참고 ':'참고값 기준 ')+date,reason].filter(Boolean).join(' · ');
}

// Compare the two complete calendar months preceding each case. These
// retrospective editions can contain revisions and never determine v3 votes.
export function monthlyCaseEvidence(id,cases,previous,asOf){
 const prices=priceIds.includes(id);
 if((!prices&&id!=='m2')||!cases?.length||!previous||!validDay(asOf))return null;
 const rows=editions.get(id),ref=prices?PUBLIC_GAP_REFS[id]:rows[0];
 const {source,kind}=ref,unit=prices?'%':'십억 USD';
 const byMonth=new Map(),windows=[],missing=[];
 for(const p of rows){
  if(!validDay(p.date)||!p.date.endsWith('-01')||p.date>asOf)continue;
  const month=p.date.slice(0,7),url=p.sourceUrl??ref.url;
  const valid=!byMonth.has(month)&&Number.isFinite(p.value)&&!p.estimated&&
   url?.startsWith('https://')&&(prices||p.source===source&&p.estimated===false);
  byMonth.set(month,valid?{...p,url}:null);
 }
 for(const {start,end} of cases){
  const prior=previous.get(end);
  if(!validDay(start)||!validDay(end)||!validDay(prior)||prior<start||prior>=end||end>asOf)continue;
  const cursor=new Date(end);
  cursor.setUTCDate(1);
  const back=()=>{cursor.setUTCMonth(cursor.getUTCMonth()-1);return cursor.toISOString().slice(0,7)};
  const to=back(),from=back(),a=byMonth.get(from),b=byMonth.get(to);
  const edition=p=>prices?priceEdition(id,p.url,end,p.date):{edition:'H.6 사후 관측판'};
  const {excluded}=historyWindow(id,end,[a,b].filter(Boolean),p=>p.date.slice(0,7));
  if(!a||!b||excluded.size){
   const absent=[from,to].filter(month=>!byMonth.get(month));
   const reasons=absent.map(month=>month+' '+(month<rows[0].date.slice(0,7)?'보관 시작일 이전':'보관판 관측값 미확인'));
   const w={end,from,to,reason:[...reasons,...excluded.values()].join(' · ')};
   // Preserve only the eligible side, in its original month. A revision
   // date documents the citation, not availability at the case close.
   for(const [side,p] of [['from',a],['to',b]]){
    if(!p||excluded.has(p.date))continue;
    const e=edition(p);
    w.partial=side;
    w[side+'Value']=p.value;
    w[side+'Url']=p.url;
    w[side+'Edition']=e.edition;
    w[side+'Vintage']=e.editionDate;
    w[side+'First']=e.firstRelease;
   }
   if(absent.length===2)w.missingMonths={url:ref.url??ref.sourceUrl,
    first:rows[0].date.slice(0,7),last:[...byMonth.keys()].sort().at(-1)};
   missing.push(w);
   continue;
  }
  const left=edition(a),right=edition(b);
  windows.push({prior,end,from,to,fromValue:a.value,toValue:b.value,fromUrl:a.url,toUrl:b.url,
   fromEdition:left.edition,toEdition:right.edition,
   fromVintage:left.editionDate,toVintage:right.editionDate,
   fromFirst:left.firstRelease,toFirst:right.firstRelease});
 }
 const basis=prices?'전년 동월비':'잔액(십억 달러)';
 const detail=source+' · '+kind+' · 사례 종료월 전 두 달 '+basis+' 대조 '+windows.length+'/'+cases.length+
  '건 · 사후 판본, 당시 공개 여부 미확인 · 모델 제외';
 return {source,kind,unit,asOf,windows,missing,detail,url:ref.url??ref.sourceUrl};
}
