import {historyReviewDay} from '../src/phase25/public-history-reference.mjs';
import {unclosedMonth} from '../src/phase25/observation-status.mjs';
import {hostedIndexReference,publicIndexReference} from '../src/market/phase15-index-public-history.mjs';
import {reportFacts,hostedCloseFacts} from '../src/phase25/report-samples.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import {referencePlot,priceIds,hostedPlot} from '../src/phase25/reference-history.mjs';
import {h6Calendar,samplePublication} from '../src/phase25/receipt-calendar.mjs';
import {observationSplit,observationHeld} from '../src/phase25/input-routes.mjs';

// Only these stored charts have a known interpretation here. In particular,
// an older CPI/PCE observation in a later release is not a historic vintage.
const series=new Map([
 ['fed_target_range','%'],['fear_greed','포인트'],['algo_buying','십억 USD'],
 ['nand_price','USD/wafer'],['sox_forward_pe','배']
]);

function chartReading(id,asOf){
 if(!series.has(id))return;
 const plot=referencePlot(id,asOf);
 if(!plot?.basis||!plot.kind)return;
 const unit=series.get(id);
 for(let i=plot.samples.length-1;i>=0;i--){
  const p=plot.samples[i];
  if(!validDay(p.date)||p.date>asOf||!p.source||!p.url?.startsWith('https://')||
     p.conflict||p.crossCheck||p.editionDate>asOf)continue;
  const {status,published}=samplePublication(p,asOf);
  if(status==='later')continue;
  const base={date:p.date,kind:plot.kind,source:p.source,url:p.url,basis:plot.basis,
   published:published??null,timing:'보관 차트 · 종가 전 공개 미확인'};
  if(id==='fed_target_range'){
   const {lower,upper}=p.value??{};
   if(!Number.isFinite(lower)||!Number.isFinite(upper)||lower>upper||
      lower!==plot.lines['하한 %']?.[i]||upper!==plot.lines['상한 %']?.[i]||
      !p.upperUrl?.startsWith('https://')||p.upperUrl===p.url)continue;
   return {...base,upperUrl:p.upperUrl,display:lower+'~'+upper+'%'};
  }
  if(id==='fear_greed'){
   if(p.date===asOf||p.value<0||p.value>100||p.source!=='Alternative.me')continue;
   base.kind='보고/대안';
  }else if(!published)continue;
  if(Number.isFinite(p.value)&&plot.lines[unit]?.[i]===p.value)
   return {...base,display:p.value+' '+unit};
 }
}

// Single observations are useful evidence even when there are too few
// points for a chart. Never carry a boundary close to the forecast date.
export function indexBoundary(id,asOf,hosted,press){
 if(!['dow','nasdaq','sox'].includes(id)||!validDay(asOf))return;
 hosted??=hostedIndexReference(id,'3y');
 press??=publicIndexReference(id,'3y');
 if(hosted?.unit!=='pt'||press?.unit!=='pt'||!validDay(hosted.asOf))return;
 const p=hosted.points.findLast(r=>validDay(r.date)&&r.date<asOf);
 if(!p||Date.parse(asOf)-Date.parse(p.date)>30*86400000||p.date>hosted.asOf||
    !Number.isFinite(p.value)||p.value<=0||!p.source||!p.sourceUrl?.startsWith('https://')||
    !p.kind||hosted.points.filter(r=>r.date===p.date).length!==1)return;
 const matches=press.points.filter(r=>r.date===p.date);
 const citations=[{url:p.sourceUrl,label:p.source+' · '+p.date}];
 const result={basis:'1.5 보관 지수 종가 · 사후 대조',kind:p.kind,date:p.date,
  edition:hosted.asOf,timing:'최초 공개 시각 미확인 · 기준일 종가로 대체하지 않음',citations};
 if(matches.length){
  const [q]=matches;
  if(matches.length!==1||!press.source||!q.sourceUrl?.startsWith('https://')||
     q.sourceUrl===p.sourceUrl)return;
  citations.push({url:q.sourceUrl,label:press.source+' · '+q.date});
  if(q.value!==p.value)return {...result,status:'마감 보도 불일치 · 수치 보류'};
 }
 return {...result,status:matches.length?'마감 보도 일치':'FRED 단일 관측',facts:[[p.date,p.value+' pt']]};
}

// Show both citations and the magnitude of a disagreement. Neither
// disputed value becomes the display value or a historical close.
function disagreement(id,asOf,reading,prior){
 const nq=id==='nasdaq100_futures';
 const point=nq?referencePlot(id,asOf)?.samples.find(p=>p.date===reading.date):prior;
 const other=nq?point?.crossCheck:point?.alternate;
 if(!point||point.date!==reading.date||point.url!==reading.url||
    !other?.source||!other.url?.startsWith('https://')||other.url===point.url||
    !Number.isFinite(point.value)||!Number.isFinite(other.value))return;
 const difference=Math.abs(point.value-other.value);
 if(!difference||nq&&(difference!==other.difference||other.unit!=='pt'))return;
 return {date:point.date,kind:'보고 · 출처별 대조',status:'불일치 · 수치 제외',
  basis:nq?'NQ 정규장 마감 보도 · 월물·정산가 미확인':'CNN 공포·탐욕 · 공식 종가 미확인',
  timing:nq?'공개 시각 미확인':reading.note,
  citations:[point,other].map(p=>({label:point.date+' · '+p.source,url:p.url})),
  facts:[['출처 간 절대 차이',difference+(nq?' pt':'점')]]};
}

// These cover a different measurement or a reconciliation. They cannot
// replace institutional trading, a GPU offer or an ETF daily net flow.
function separateEvidence(id,asOf){
 if(id==='nasdaq100_futures'){
  // A session recap is not a settlement. Never carry it across days or rolls.
  const plot=referencePlot(id,asOf);
  const i=plot?.samples.findIndex(p=>p.date===asOf);
  const p=plot?.samples[i];
  if(!p||p.crossCheck||p.conflict||p.estimated||p.editionDate>asOf||
     samplePublication(p,asOf).status==='later'||!p.source||!p.url?.startsWith('https://')||
     !Number.isFinite(p.value)||p.value<=0||plot.lines.pt?.[i]!==p.value)return;
  return {date:asOf,kind:'보고 · 단일 출처',basis:'NQ 정규장 마감 보도 · 월물·CME 정산가 미확인',
   timing:'종가 전 공개 미확인',status:'별도 자료 · 증감 및 모델 제외',
   citations:[{label:asOf+' · '+p.source,url:p.url}],facts:[['정규장 마감 보도',p.value+' pt']]};
 }
 if(['institutional_buying','gpu_price','btc_etf'].includes(id)){
  const report=reportFacts(id,asOf);
  if(!report?.citations?.length||!report.facts?.length||!report.kind||!report.timing||
     report.citations.some(c=>!c.label||!c.url?.startsWith('https://')))return;
  const {basis,kind,timing,citations,facts}=report;
  return {basis,kind,timing,citations,facts,status:'별도 자료 · 모델 제외'};
 }
 return indexBoundary(id,asOf);
}

// A month printed in a later report is not a release date. Keep only
// citations for those months, and show verified first releases separately.
function monthlyArchive(id,asOf){
 if(!priceIds.includes(id)&&id!=='m2')return;
 const plot=referencePlot(id,asOf);
 if(!plot?.samples.length)return;
 const point=plot.samples.at(-1);
 const month=point.date.slice(0,7);
 if(month>=asOf.slice(0,7)||!point.source||!point.url?.startsWith('https://'))return;
 const edition=validDay(point.editionDate)?point.editionDate:null;
 const reason=!edition?'발표판 날짜 미확인':edition>=asOf?'기준 종가 전 판본 미확인':'최초 발표판 미확인';
 const archive={month,source:point.source,url:point.url,kind:plot.kind,basis:plot.basis,edition,reason};
 if(id!=='ppi_core')return archive;
 // FD49104 excludes food and energy but includes trade services.
 // Do not splice in July onward, calculated from a revised index series.
 const reports=plot.samples.filter((p,i)=>validDay(p.firstRelease)&&p.firstRelease===p.editionDate&&
  p.firstRelease<asOf&&p.date.slice(0,7)<p.firstRelease.slice(0,7)&&
  p.source===point.source&&p.url?.startsWith('https://www.bls.gov/news.release/archives/ppi_')&&
  Number.isFinite(p.value)&&plot.lines['%']?.[i]===p.value)
  .map(p=>({month:p.date.slice(0,7),published:p.firstRelease,source:p.source,url:p.url,
   kind:'보고 · 최초 발표판',value:p.value,unit:'%'}));
 if(reports.length)archive.firstReleases={basis:'식품·에너지 제외 · 무역서비스 포함 · 전년 동월 대비',
  status:'과거 발표값 · 기준월 대체 및 모델 입력 제외',reports};
 return archive;
}

// This is an offline explanation of an exclusion, never a forecast input.
// A later headline can identify the source but cannot supply the earlier value.
export function cutoffReference(id,asOf,fx){
 if(!validDay(asOf))throw Error('전망 기준일 확인 필요');
 const ref=trackerReference(id,null,fx,asOf);
 if(!ref||ref.private||ref.scope==='private-descriptive-only')return {status:'공개 참고 근거 미확인'};
 const reading=observationSplit({route:{id},reference:ref},asOf);
 if(reading.later&&!reading.date){
  const point=chartReading(id,asOf);
  if(point)return {status:'보관 차트 참고',...point};
  // A dated H.6 receipt without a month is not evidence of a level.
  const receipt=id==='m2'&&h6Calendar(asOf).findLast(([ids,month,day])=>
   ids.includes('m2')&&month===null&&validDay(day)&&day<=asOf);
  const releaseOnly=receipt?{published:receipt[2],source:receipt[3],url:receipt[4],kind:'보고 일정',
   note:'관측월·발표 당시 값 미확인'}:undefined;
  const separate=separateEvidence(id,asOf);
  const reason=id==='nasdaq100_futures'&&separate?separate.basis:reading.note;
  return {status:'기준일 이전 수치 보류',reason,releaseOnly,archive:monthlyArchive(id,asOf),separate,
   later:{date:ref.date,kind:ref.kind,source:ref.source,url:ref.url,published:reading.laterEvent?.published??null}};
 }
 const {date,kind,source,url,note,event}=reading;
 const day=date?.length===7?date+'-01':date?.slice(0,10);
 if(!validDay(day)||day>asOf||unclosedMonth(date,asOf)||!source||!kind||!url?.startsWith('https://'))
  throw Error(id+' '+asOf+' 참고 근거 확인 필요');
 const prior=reading.later&&ref.cutoff?.date===date&&ref.cutoff.url===url?ref.cutoff:null;
 const published=event?.published??prior?.published??null;
 const metadata={date,kind,source,url,timing:note,published};
 // These receipts were matched to the selected day by observationSplit.
 // Ingestion is neither a release time nor proof of pre-close availability.
 if(reading.receipt){
  const {collectedAt,late,url}=reading.receipt;
  metadata.collection={collectedAt,afterClose:late,url};
 }
 const checked=id==='margin_debt'?ref.finraReview:reading.creditChecked;
 if(validDay(checked))metadata.checked=checked;
 const hosted=hostedPlot(id,asOf);
 const review=hosted&&hostedCloseFacts(id,asOf,ref,hosted);
 if(review)metadata.closeReview={...review,checked:historyReviewDay,date:hosted.date,source:hosted.source,url:hosted.url};
 const other=reading.other;
 if(other?.source&&other.url?.startsWith('https://')){
  metadata.alternate={source:other.source,url:other.url,date,kind,checked:other.checked??null};
 }
 if(observationHeld(reading)||published>asOf){
  const separate=['nasdaq100_futures','cnn_fear_greed'].includes(id)?
   disagreement(id,asOf,reading,prior):separateEvidence(id,asOf);
  return {...metadata,status:'수치 보류',separate,reason:reading.conflict?'출처 불일치':note};
 }
 return {...metadata,status:reading.later?'이전 관측 참고':'참고',display:reading.value};
}
