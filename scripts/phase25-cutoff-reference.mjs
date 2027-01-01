import {validDay} from '../src/market/phase15-model.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import {referencePlot} from '../src/phase25/reference-history.mjs';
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
  return {status:'기준일 이전 수치 보류',reason:reading.note,releaseOnly,
   later:{date:ref.date,kind:ref.kind,source:ref.source,url:ref.url,published:reading.laterEvent?.published??null}};
 }
 const {date,kind,source,url,note,event}=reading;
 const day=date?.length===7?date+'-01':date?.slice(0,10);
 if(!validDay(day)||day>asOf||!source||!kind||!url?.startsWith('https://'))
  throw Error(id+' '+asOf+' 참고 근거 확인 필요');
 const prior=reading.later&&ref.cutoff?.date===date&&ref.cutoff.url===url?ref.cutoff:null;
 const published=event?.published??prior?.published??null;
 const metadata={date,kind,source,url,timing:note,published};
 const other=reading.other;
 if(other?.source&&other.url?.startsWith('https://')){
  metadata.alternate={source:other.source,url:other.url,date,kind,checked:other.checked??null};
 }
 if(observationHeld(reading)||published>asOf)
  return {...metadata,status:'수치 보류',reason:reading.conflict?'출처 불일치':note};
 return {...metadata,status:reading.later?'이전 관측 참고':'참고',display:reading.value};
}
