import {yahooBase} from './phase15-yahoo-vix.mjs';
import {isRestoredYahooVix,isRestoredDaily} from './phase15-account-history.mjs';
import {reportPoints} from './phase15-report-points.mjs';
import {pairedOverview} from './phase15-pair-view.mjs';
// B198: presentation only. No mutation of the accepted source, archive or comparison model.
import {periodView,changeBetween,calendarStart,validDay,phaseOneEvidence} from './phase15-model.mjs';
import {DAILY} from './phase15-account-daily.mjs';
import {reportRows} from './phase15-account-fsr.mjs';
import {gpuMonths} from './phase15-account-gpu.mjs';
import {TRACKER_LAYOUT} from './phase15-tracker-layout.mjs';
import {dashboardReference} from './phase15-dashboard-reference.mjs';
import {hostedIndexReference,publicIndexReference,PUBLIC_TGA_ROWS,PUBLIC_TGA_SOURCE,PUBLIC_BTC_ROWS,PUBLIC_BTC_SOURCE} from './phase15-index-public-history.mjs';
import {PUBLIC_SCALAR_HISTORY} from './phase15-public-scalar-history.mjs';
export const MAJOR_INDEX_IDS=TRACKER_LAYOUT.find(x=>x.key==='indices').ids;
const aliases={
 'giw-nasdaq-b195':'giwcomp','giw-nasdaq-b171':'giwcomp','giw-sox-b195':'giwsox','giw-sox-b171':'giwsox',
 'fred-dow':'djia','fred-dow-b194':'djia','fred-hy_spread':'hy','fred-hy_spread-b194':'hy','fred-nasdaq':'comp','fred-sox':'sox',
 'nasdaq-trader':'trader','vix-pair':'vix','nq-b160':'nq','cnn-b188':'sentiment','btc-b147':'btc'
};
const valid=r=>validDay(r.date)&&Number.isFinite(r.value);
const caution={btc:'대안',nq:'2차',sentiment:'2차',vix:'공통 종가'};
// Other verified indexes provide session dates only, never the missing quote.
function indexDates(id,releases,state){
 const dates=new Set(releases.filter(r=>isRestoredDaily(r)&&r.id===id).map(r=>r.asOf));
 const series=phaseOneEvidence(state);
 const ndx=new Set(series.find(s=>s.id==='nasdaq100')?.rows.map(r=>r.date));
 for(const {date} of series.find(s=>s.id==='sp500')?.rows||[])if(ndx.has(date))dates.add(date);
 return dates;
}
// During a scoped retry the pinned archive can be missing while the independent
// account day page is complete. Only the authenticated reader can supply rows.
// Never synthesize the base close or splice together different providers.
function dailyOnly(item,releases,state){
 if(item.id==='vix'||item.rows.length>=2)return [];
 const groups=new Map(),out=[];
 for(const r of releases){
  if(!isRestoredDaily(r)||r.id!==item.id)continue;
  if(!groups.has(r.feed))groups.set(r.feed,new Map());
  const dates=groups.get(r.feed),prior=dates.get(r.asOf);
  if(r.state!=='observation'||prior===null||prior&&prior.value!==r.value)dates.set(r.asOf,null);
  else dates.set(r.asOf,r);
 }
 const sessions=['nasdaq','sox','dow'].includes(item.id)?indexDates(item.id,releases,state):[];
 for(const [feed,dates] of groups){
  const spec=DAILY[feed],rows=[];
  const timeline=[...new Set([...dates.keys(),...sessions])].sort();
  let gap=false;
  for(const date of timeline){
   const r=dates.get(date);
   if(!r){gap=true;continue;}
   const prev=rows.at(-1);
   rows.push({date,value:r.value,source:spec.series,sourceUrl:r.url,
    breakBefore:!!prev&&(gap||Date.parse(date)-Date.parse(prev.date)>7*86400000)});
   gap=false;
  }
  if(rows.length&&(!item.rows.length||rows.at(-1).date>item.rows.at(-1).date))
   out.push({feed,rows,spec,partial:true});
 }
 return out;
}
export function overviewModel(item,period,chunks=[],releases=[],state=null,major=false){
 let view=periodView(item,item.rows,period);
 const joined=[];
 for(const chunk of chunks){
  if(!chunk||!(chunk.proof==='exact-receipt'||chunk.proof==='giw-sheet'&&['giw-nasdaq-b195','giw-sox-b195'].includes(chunk.key)||chunk.proof==='paired-unverified'&&chunk.key==='vix-pair'||chunk.proof==='direct-api'&&chunk.key==='btc-b147'))continue;
  const feed=aliases[chunk.key],spec=DAILY[feed];
  if(!spec||item.id!==spec.id||!chunk.rows.length||!chunk.rows.every((r,i)=>valid(r)&&(!i||chunk.rows[i-1].date<r.date)))continue;
  const base=chunk.rows.at(-1).date;
  const same=releases.filter(r=>r.feed===feed&&r.id===item.id&&r.unit===spec.unit&&r.series===spec.series);
  const revisions=same.filter(r=>r.state==='revision').map(r=>r.asOf);
  // A restored Yahoo session can reveal a missing paired session, never supply its price.
  const sessions=feed==='vix'?new Set([...same.filter(r=>r.state==='single'),...releases.filter(isRestoredYahooVix)].map(r=>r.asOf)):null;
  if(sessions)for(const [date] of yahooBase)sessions.add(date);
  const add=same.filter(r=>r.asOf>base&&r.state===(feed==='vix'?'matched':'observation')).sort((a,b)=>a.asOf.localeCompare(b.asOf));
  const dates=sessions||(['nasdaq','sox','dow'].includes(item.id)?indexDates(item.id,releases,state):null);
  if(dates)for(const r of add)dates.delete(r.asOf);
  const missing=dates?[...dates].filter(d=>d>base).sort():[];
  let cursor=0;
  // A different provider, a revised value, or an unconfirmed VIX tail stays separate.
  const rows=chunk.rows.map((r,i)=>({...r,breakBefore:!!r.breakBefore||i>0&&Date.parse(r.date)-Date.parse(chunk.rows[i-1].date)>7*86400000}));
  if(base===spec.through)for(const next of add){
   if(next.asOf<=rows.at(-1).date)continue;
   const prev=rows.at(-1).date;
   while(cursor<missing.length&&missing[cursor]<=prev)cursor++;
   const interrupted=cursor<missing.length&&missing[cursor]<next.asOf;
   rows.push({date:next.asOf,value:next.value,source:spec.series,sourceUrl:next.url,breakBefore:interrupted||Date.parse(next.asOf)-Date.parse(prev)>7*86400000||revisions.some(d=>prev<=d&&d<=next.asOf)});
  }
  joined.push({feed,rows,spec});
 }
 if(!joined.length)joined.push(...dailyOnly(item,releases,state));
 if(major&&MAJOR_INDEX_IDS.includes(item.id))return majorIndexProjection(item,period,joined,releases,state);
 const longIndex=['dow','nasdaq','sox','nasdaq100_futures'].includes(item.id)&&period!=='1d';
 const newest=joined.map(c=>c.rows.at(-1).date).sort().at(-1);
 const alt=joined.sort((a,b)=>{
  if(longIndex){const recent=c=>Date.parse(newest)-Date.parse(c.rows.at(-1).date)<=7*86400000;
   if(recent(a)&&recent(b)){const points=c=>c.rows.filter(r=>r.date>=calendarStart(c.rows.at(-1).date,period)).length;const coverage=points(b)-points(a);if(coverage)return coverage;}
  }
  return b.rows.at(-1).date.localeCompare(a.rows.at(-1).date)||b.rows.length-a.rows.length;
 })[0];
 const result={item,view,unit:item.unit,kind:item.kind,source:'',tag:item.estimated?'추정':item.alternativeDefinition?'대안':item.archiveCoverage?.complete===false?'일부':'',reference:false};
 // Keep the longer paired chart available for periods the Yahoo history cannot cover.
 const yahoo=item.id==='vix'&&item.binding?.route==='yvix';
 if(alt){
  const {feed,rows,spec}=alt;
  const noReturn=feed==='nq'||feed==='btc';
  const latest=rows.at(-1),start=period==='1d'?rows.at(-2)?.date:calendarStart(latest.date,period);
  const alternative=noReturn?{latest,change:null,points:rows.filter(r=>r.date>=(start||latest.date)),status:feed==='nq'?'월물 교체·정산 기준 미확인':'일별 보고 순유입 · 누적액 아님'}:periodView({...item,cadence:'일간'},rows,period);
  // A short restored primary history must not hide a verified, independent
  // longer history. Never concatenate the two or apply the alternate return
  // to the primary quote. Keep short period primary and complete views intact.
  const longer=longIndex&&
   !view.change&&alternative.points.length>Math.max(1,view.points.length)&&
   (noReturn||!!alternative.change||alternative.points[0].date<(view.points[0]?.date||latest.date));
  const use=yahoo?!view.baseline&&period!=='1d'&&alt.rows.length>item.rows.length:item.rows.length<2||longer;
  if(use){
   const primary=view.latest;
   view=alternative;
   Object.assign(result,{view,unit:spec.unit,reference:true,source:spec.series+(alt.partial?' · 계정 후속 관측만':''),tag:alt.partial?(caution[feed]?caution[feed]+' · 일부':'일부'):caution[feed]||'개인 참고'});
   if(primary&&Number.isFinite(primary.value)&&(primary.date!==latest.date||primary.value!==latest.value))result.separatePrimary=primary;
  }
 }
 // Use only the complete monthly edition for this plot. The original daily estimate remains independent.
 if(item.id==='sp500_forward_pe'&&item.rows.length<2&&['1m','6m','1y','3y'].includes(period)){
  const base=chunks.find(c=>c?.key==='fsr-pe'&&c.proof==='exact-receipt')?.edition;
  const report=reportRows([base,...releases.filter(r=>r.id===item.id&&r.fsr).map(r=>r.fsr)]);
  if(report){
   view=periodView({...item,cadence:'월간',kind:'multiple'},report.rows,period);
   Object.assign(result,{view,reference:true,source:report.rows.at(-1).source,
    tag:'월별 추정 · '+report.close.replaceAll('-','.'),kind:'multiple',unit:'배'});
  }
 }
 if(item.id==='gpu_price'&&item.rows.length<2&&['1m','6m','1y','3y'].includes(period)){
  const base=chunks.find(c=>c?.key==='gpu-month'&&c.proof==='exact-receipt')?.months||[];
  const monthly=gpuMonths(base,releases.filter(r=>r.id===item.id&&r.gpu).map(r=>r.gpu));
  if(monthly.length>=2){
   const window=periodView({...item,cadence:'월간'},monthly,period);
   if(window.points.length>=2){
    view={...window,baseline:null,change:null,status:'종료월 호가 요약 · 기간 끝은 일별 가격 관측일이 아닙니다. 부분월·체결가 제외'};
    Object.assign(result,{view,reference:true,source:monthly.at(-1).source,tag:'월 호가 추정 · '+monthly.at(-1).date.slice(0,7).replace('-','.'),unit:'USD/카드',monthlySummary:true});
   }
  }
 }
 const sparse=reportPoints(item,period,chunks,releases);
 if(sparse)return {...result,...sparse};
 const pair=pairedOverview(item,period,chunks,releases);
 if(pair)return {...result,...pair,points:[]};
 if(item.id==='usdkrw'&&view.fxSourceTransition){
  const yahooRows=(item.rows||[]).filter(r=>r.source==='Yahoo Finance KRW=X'&&valid(r));
  const yahooView=periodView({...item},yahooRows,period);
  if(yahooView.change&&yahooView.latest?.date===view.latest?.date){view=yahooView;Object.assign(result,{view,source:'Yahoo Finance KRW=X',tag:'Yahoo 동일 원천'});}
 }
 // A published weekly Wednesday series, not the weekly-average TGA or an isolated
 // dashboard quote. Reuse a complete private same-basis history when available.
 if(item.id==='tga'){
  const current=item.rows||[],official=PUBLIC_TGA_ROWS;
  const complete=current.length>=official.length&&current[0].date<=official[0].date&&current.at(-1).date>=official.at(-1).date&&current.every((r,i)=>valid(r)&&(!i||(!r.breakBefore&&Date.parse(r.date)-Date.parse(current[i-1].date)===7*86400000)));
  if(!complete){
   view=periodView({...item,cadence:'주간'},official,period);
   if(period==='1d')view={...view,points:[official.at(-1)],change:null,status:'주간 발표 지표 · 일간 변화 미산출'};
   Object.assign(result,{view,reference:true,source:PUBLIC_TGA_SOURCE,unit:'USD 백만',tag:'수요일 잔액 · 보고',kindLabel:'보고'});
  }
 }
 // Public source editions fill missing/sparse presentation only; complete native
 // account/Phase 1 history stays in place and no mixed-source series is constructed.
 const publicSpec=PUBLIC_SCALAR_HISTORY[item.id];
 if(publicSpec){
  let publicView=periodView({...item,cadence:publicSpec.cadence},publicSpec.rows,period);
  if(publicView.latest&&(!view.latest||publicView.points.length>view.points.length&&
     (!view.change||publicView.latest.date>=view.latest.date)||publicView.latest.date>view.latest.date&&publicView.points.length>=view.points.length)){
   view=publicView;
   Object.assign(result,{view,unit:publicSpec.unit,reference:true,publicHistory:true,source:publicSpec.source,publicSpec,
      tag:publicSpec.basis,kindLabel:'보고/관측'});
  }
 }
 const scalar=view.points?.filter(valid)||[];
 result.points=scalar.length===view.points?.length&&!view.fxSourceTransition?scalar:[];
 if(item.id==='usdkrw'&&view.fxSourceTransition&&scalar.length===view.points.length&&
   scalar.every(r=>['Federal Reserve H.10 DEXKOUS','Yahoo Finance KRW=X'].includes(r.source))){
  // Separate paths on the same amount axis. Never infer performance between providers.
  result.points=scalar.map((r,i)=>({...r,breakBefore:r.breakBefore||i>0&&
   (scalar[i-1].source!==r.source||Date.parse(r.date)-Date.parse(scalar[i-1].date)>7*86400000)}));
  result.view={...view,points:result.points,baseline:null,change:null};
  result.tag='원천별 구간';
  result.source=[...new Set(scalar.map(r=>r.source))].join(' / ');
 }
 return result;
}
// A major-index card selects ONE edition of history, independent of the period.
// Existing verified sources are read only; a newer sparse report is never spliced
// into a different provider's daily series just to update a headline.
function majorIndexProjection(item,period,joined,releases,state){
 const id=item.id,sourceOf=r=>r?.source||item.binding?.source||'';
 const base={item,kind:item.kind,unit:item.unit,source:'',tag:'',reference:false,major:true};
 // Public charts remain primary for the three indices, even with a private
 // account archive. Only factual comparison dates are held in this model.
 const hosted=hostedIndexReference(id,period);
 if(hosted){
  const points=hosted.points,latest=points.at(-1);
  return {...base,unit:hosted.unit,source:hosted.source,tag:'일별 종가 · FRED',reference:true,publicPrimary:true,primaryReference:hosted,hostedChart:hosted.chart,points,
   view:{latest,points,baseline:hosted.baseline,change:{value:hosted.change,unit:'%'},status:'공개 원출처 일별 그래프 · 기간 시작 종가 대비'},
   separatePrimary:item.rows.at(-1)};
 }
 const candidates=[];
 const sessions=['sp500','nasdaq100','dow','nasdaq','sox'].includes(id)?[...indexDates(id,releases,state)].sort():[];
 const add=(rows,meta={})=>{
  if(!rows?.length||!rows.every((r,i)=>valid(r)&&(!i||r.date>rows[i-1].date)))return;
  let cursor=0;
  const points=rows.map((r,i)=>{
   const prior=rows[i-1]?.date;
   while(cursor<sessions.length&&sessions[cursor]<=prior)cursor++;
   const missing=i>0&&cursor<sessions.length&&sessions[cursor]<r.date;
   return {...r,breakBefore:!!r.breakBefore||i>0&&(missing||Date.parse(r.date)-Date.parse(prior)>(id==='btc'?1:7)*86400000)};
  });
  candidates.push({rows:points,...meta});
 };
 if(id==='usdkrw'){
  // The Fed noon rate and Yahoo close are different observations. Select an
  // independent known-source history before choosing a display period.
  for(const source of ['Yahoo Finance KRW=X','Federal Reserve H.10 DEXKOUS']){
   const rows=item.rows.filter(r=>r.source===source);
   add(rows,{source,tag:'동일 원천',preferred:source==='Yahoo Finance KRW=X'});
  }
  if(!candidates.length)add(item.rows.slice(-1),{source:sourceOf(item.rows.at(-1)),tag:'원천 확인 대기',noReturn:true});
 }else add(item.rows,{preferred:true,source:sourceOf(item.rows.at(-1)),tag:item.estimated?'추정':item.archiveCoverage?.complete===false?'일부':'',noReturn:id==='nasdaq100_futures'&&!item.rows.every(r=>String(r.source||'').includes('NQ=F'))});
 for(const {feed,rows,spec,partial} of joined){
  add(rows,{unit:spec.unit,source:spec.series+(partial?' · 계정 후속 관측만':''),tag:partial?'일부 관측':caution[feed]||'개인 참고',reference:true,priceOnly:feed==='nq',noReturn:id==='nasdaq100_futures'&&feed!=='nq'});
 }
 if(id==='btc')add(PUBLIC_BTC_ROWS,{unit:'USD/BTC',source:PUBLIC_BTC_SOURCE,tag:'UTC 기준가격 · 대안',reference:true,public:true,kindLabel:'보고/대안'});
 const publicLong=publicIndexReference(id,'3y');
 if(publicLong&&!publicLong.sparse)add(publicLong.points,{unit:publicLong.unit,source:publicLong.source,tag:'공개 일별 관측',reference:true,public:true,kindLabel:publicLong.kind});
 // Rank only comparable dates from the actual observations. Prefer a recent
 // daily history with many points over a handful of newer, unrelated quotes.
 const newest=candidates.map(c=>c.rows.at(-1).date).sort().at(-1);
 const recent=c=>Date.parse(newest)-Date.parse(c.rows.at(-1).date)<=7*86400000;
 const count=c=>c.rows.filter(r=>r.date>=calendarStart(c.rows.at(-1).date,'3y')).length;
 // Prefer a real long series even when a newer short series is a few days
 // beyond the restore boundary; do not falsely upgrade scattered samples.
 const dense=c=>count(c)>=60&&c.rows.slice(1).filter(r=>r.breakBefore).length<=Math.max(1,Math.floor(count(c)*.1));
 candidates.sort((a,b)=>Number(dense(b))-Number(dense(a))||
  Number(recent(b))-Number(recent(a))||
  (dense(a)&&dense(b)?Number(!!b.preferred&&b.rows.at(-1).date>=a.rows.at(-1).date)-Number(!!a.preferred&&a.rows.at(-1).date>=b.rows.at(-1).date):0)||
  (recent(a)&&recent(b)||dense(a)&&dense(b)?count(b)-count(a):0)||b.rows.at(-1).date.localeCompare(a.rows.at(-1).date)||Number(!!b.preferred)-Number(!!a.preferred));
 const best=candidates[0];
 // With no daily history, show the existing dated public observations once,
 // explicitly as a sparse fallback. Only validated endpoint returns are used.
 const ref=publicIndexReference(id,period)||(!best?dashboardReference(item,period):null);
 if((!best||best.rows.length<2)&&ref&&validDay(ref.asOf)&&Number.isFinite(ref.value)&&(!best||ref.asOf>=best.rows.at(-1).date)){
  const latest={date:ref.asOf,value:ref.value,source:ref.source,sourceUrl:ref.url,kind:ref.kind};
  const rows=(ref.points?.length?ref.points:[latest]).filter(valid).map((r,i,a)=>({...r,source:r.source||ref.source,kind:ref.kind,breakBefore:!!r.breakBefore||i>0&&Date.parse(r.date)-Date.parse(a[i-1].date)>7*86400000}));
  if(rows.at(-1)?.date===latest.date&&rows.at(-1)?.value===latest.value){
   const change=Number.isFinite(ref.change)&&rows.length>=2?{value:ref.change,unit:ref.changeUnit}:null;
   const view={latest:rows.at(-1),points:rows,baseline:change?rows[0].date:null,change,status:ref.periodNote||'공개 확인값 · 기간 이력 미확보'};
   return {...base,view,points:rows,unit:ref.unit,source:ref.source,tag:ref.sparse?'공개 종가 표본':'공개 참고',reference:true,publicPrimary:true,sparse:!!ref.sparse,primaryReference:ref};
  }
 }
 if(!best)return {...base,view:{latest:null,points:[],change:null,status:'자료 없음'},points:[]};
 const latest=best.rows.at(-1),def={...item,cadence:'일간'},raw=periodView(def,best.rows,period);
 const priceOnly=best.priceOnly||id==='nasdaq100_futures'&&!best.noReturn;
 const view=best.noReturn?{...raw,change:null,baseline:null,status:id==='nasdaq100_futures'?'정산·롤 기준 미확인 · 수익률 보류':raw.status}:priceOnly?{...raw,status:raw.change?'연속선물 종가 변화 · 월물 교체 포함 · 투자수익률 아님':raw.status}:raw;
 const points=view.points;
 const longest=points.reduce((a,r,i)=>{a.current=!i||r.breakBefore?1:a.current+1; a.max=Math.max(a.max,a.current);return a;},{current:0,max:0}).max;
 const sparse=['1m','6m','1y','3y'].includes(period)&&points.length>1&&longest<4&&points.some((r,i)=>i&&r.breakBefore);
 const primary=item.rows.at(-1);
 const separatePrimary=primary&&(primary.date!==latest.date||primary.value!==latest.value)?primary:null;
 return {...base,view,points,source:best.source,unit:best.unit||item.unit,tag:best.tag||'',reference:!!best.reference,publicPrimary:!!best.public,kindLabel:best.kindLabel,separatePrimary,priceOnly,sparse};
}
export function majorIndexModel(item,period,chunks=[],releases=[],state=null){
 return overviewModel(item,period,chunks,releases,state,true);
}

// Resolve the closest actual observation on that card, using the earlier
// date for an equal-distance tie. Never create a quote for the requested day.
export function atObservation(m,date){
 const {view,kind,points}=m;
 const available=m.paired?(m.dailyPair||view.points):points?.length?points:view.points||[];
 if(!date)return {row:view.latest,change:view.change,rangeChange:view.changes?.upper,requestedDate:null};
 const nearest=(m.major||m.paired||m.item?.cadence==='주간'||kind==='range'||kind==='multi');
 const exact=available.find(r=>r.date===date)||(view.latest?.date===date?view.latest:null);
 const row=exact||(nearest?[...available, ...(available.length?[]:view.latest?[view.latest]:[])].reduce((best,r)=>{
  if(!best)return r;
  const diff=Math.abs(Date.parse(r.date)-Date.parse(date)),prior=Math.abs(Date.parse(best.date)-Date.parse(date));
  return diff<prior||diff===prior&&r.date<best.date?r:best;
 },null):null);
 const base={row,change:null,requestedDate:date,nearest:!!row&&row.date!==date};
 if(!row)return base;
 if(kind==='range'&&view.step&&view.baseline){
  const first=available.find(r=>r.date===view.baseline)||view.points.find(r=>r.date===view.baseline);
  if(first&&row.date>=first.date)return {...base,rangeChange:{value:(row.value.upper-first.value.upper)*100,unit:'bp'}};
 }
 if(!view.change||!view.baseline||row.date<=view.baseline)return base;
 if(row.date===view.latest.date)return {...base,change:view.change};
 const first=available.find(r=>r.date===view.baseline);
 return {...base,change:first?changeBetween(kind,first.value,row.value):null};
}
