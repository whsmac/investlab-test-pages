import {usableNdxEstimate} from './ndx-estimate.mjs';
import {NDX_PE_PROVIDER} from '../market/phase15-dollarliquidity-ndx-policy.mjs';
import {alternativeEditions} from './alternative-editions.mjs';
import {IRATES_CDX_SOURCE,validIratesCdxRow} from '../market/phase15-irates-cdx-policy.mjs';
import {creditEditionSummary,consecutiveEdition,isBoardBalance,matchesWeeklyAverage,publicationDay,pendingReason} from './observation-status.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Same-period descriptive counts, never a prediction. A completed month
// needs an observed transition to the next month on both trading calendars.
export function closingIntervals(indices){
 const series=['NDX','SPX'].map(id=>indices?.get(id));
 if(series.some(rows=>!rows?.length)||series[0].at(-1).date!==series[1].at(-1).date)return null;
 const prices=new Map(),months=new Map();
 const [a,b]=series;
 for(const rows of series)if(rows.some((r,i)=>!validDay(r.date)||i&&r.date<=rows[i-1].date))return null;
 const peer=new Map(b.map((r,i)=>[r.date,i]));
 let block=0;
 for(const [i,r] of a.entries()){
  const j=peer.get(r.date);
  if(j===undefined||![r.close,b[j].close].every(x=>Number.isFinite(x)&&x>0)){block++;continue;}
  const prev=a[i-1];
  if(!prev||!j||prev.date!==b[j-1].date||r.breakBefore||b[j].breakBefore||
     Date.parse(r.date)-Date.parse(prev.date)>4*86400000)block++;
  else if(prev.date.slice(0,7)!==r.date.slice(0,7)&&prices.has(prev.date))months.set(prev.date.slice(0,7),prev.date);
  prices.set(r.date,{block,ndx:r.close,spx:b[j].close,previous:prev?.date});
 }
 return {prices,months,asOf:a.at(-1).date};
}

// Join only accepted owner intervals, never by row number. Keep contract
// details and per-day signs local to this review.
export function heldAlignments(held,items,market){
 const ig=new Map(),results=new Map();
 for(const {id} of held){
  if(id==='cdx_hy')continue;
  results.set(id,align(id,items.get(id),market,id==='cdx_ig'?ig:null));
 }
 if(held.some(r=>r.id==='cdx_hy'))results.set('cdx_hy',align('cdx_hy',items.get('cdx_hy'),market,ig));
 return results;
}

export function heldAlignment(id,item,market){
 return align(id,item,market,null);
}

function align(id,item,market,ig){
 if(!market||!item||item.archiveCoverage?.complete===false)return null;
 const alternative=item.id===id?alternativeEditions(item):null;
 const quarterly=alternative?.cadence==='분기';
 const inflation=/^(cpi|ppi|pce)_(headline|core)$/.test(id);
 const monthly=inflation||id==='m2'||alternative?.cadence==='월간';
 const weekly=isBoardBalance(id);
 const mood=id==='fear_greed';
 const credit=id==='cdx_ig'||id==='cdx_hy';
 if(mood&&(item.id!==id||item.private!==true||item.modelEligible!==false||item.unit!=='포인트'))return null;
 if(credit&&(item.id!==id||!item.rows?.length||!creditEditionSummary(item)))return null;
 if(!monthly&&!weekly&&!quarterly&&!mood&&!credit&&!['on_rrp','srf','sofr','us2y','btc'].includes(id))return null;
 if(alternative){
  // Revisions are retrospective. Never use an edition still unpublished at the index cutoff.
  if(!alternative.latestRelease||alternative.latestRelease>market.asOf)return null;
 }else if(!credit&&item.estimated!==false)return null;
 // Do not splice the later rounded screen quote into the transaction sample.
 const rows=credit?item.rows.filter(r=>r.sourceUrl===IRATES_CDX_SOURCE):inflation?item.seasonallyAdjustedRows:item.rows;
 if(!rows?.length||inflation&&item.valueBasis!=='monthly-index-level')return null;
 const key=d=>monthly?d.slice(0,7):d;
 const cadence=quarterly?'분기':monthly?'월간':weekly?'주간':'일간';
 const limit=monthly||quarterly?12:weekly?52:60;
 const selected=rows.filter(r=>validDay(r.date)&&key(r.date)<=key(market.asOf)).slice(-limit-1);
 if(selected.length<2||selected.some((r,i)=>i&&key(r.date)<=key(selected[i-1].date)))return null;
 const source=selected.at(-1).source;
 if(!source)return null;
 const summary={source,unit:quarterly?'분기':monthly?'개월':weekly?'주':'일',inflation,first:null,last:null,count:0,skipped:0,
  up:{bothUp:0,bothDown:0,other:0},down:{bothUp:0,bothDown:0,other:0},flat:{bothUp:0,bothDown:0,other:0}};
 if(alternative)summary.edition=[alternative.series,alternative.kind+'값',alternative.latestRelease+' 발표',alternative.note].join(' · ');
 if(mood)summary.edition='보고값 · UTC 관측일 기준 · 미국 종가 시각과 다름';
 if(credit){
  summary.estimated=true;
  summary.exclusions={roll:0,gap:0,market:0,other:0};
 }
 const paired={count:0,wider:0,narrower:0,other:0};
 if(credit)summary.edition='추정값 · 5년 동일 만기 거래 표본 · '+(id==='cdx_ig'?'스프레드 중앙값':'가격 환산 등가 스프레드')+' · 공식 종가와 구분';
 const eligible=r=>{
  if(credit)return (r.unit??item.unit)==='bp'&&validIratesCdxRow(id,[r.date,String(r.value),r.expiration,r.printCount,r.quoteModel]);
  if(mood)return !r.estimated&&source==='Alternative.me'&&(r.unit??item.unit)===item.unit&&
   /^https:\/\/api\.alternative\.me\/fng\/(?:\?limit=\d+)?$/.test(r.sourceUrl)&&Number.isInteger(r.value)&&r.value>=0&&r.value<=100;
  if(alternative)return publicationDay(r)===alternative.latestRelease;
  if(r.estimated)return false;
  if(!weekly)return true;
  return source==='Federal Reserve Board'&&(r.unit??item.unit)==='USD 백만'&&
   !r.alternativeDefinition&&!item.alternativeDefinition&&new Date(r.date).getUTCDay()===3&&!matchesWeeklyAverage(id,r);
 };
 // Reduce the two public index returns locally. Only aggregates leave
 // this function, never individual account observations or dates by sign.
 const declines={up:[],down:[],flat:[]};
 const spreads={up:[],down:[],flat:[]};
 // A quarter ends at the last common close in its final month, including weekend quarter ends.
 const day=r=>monthly||quarterly?market.months.get(r.date.slice(0,7)):r.date;
 for(let i=1;i<selected.length;i++){
  const x=selected[i-1],y=selected[i],start=day(x),end=day(y);
  const a=market.prices.get(start),b=market.prices.get(end);
  const gap=(Date.parse(y.date)-Date.parse(x.date))/86400000;
  if(!a||!b||a.block!==b.block||y.breakBefore||x.source!==source||y.source!==source||
     !eligible(x)||!eligible(y)||pendingReason(x)||pendingReason(y)||
     ![x.value,y.value].every(Number.isFinite)||id==='m2'&&x.date<'2026-07-01'||
     !consecutiveEdition(id,cadence,x,y)||
     (cadence==='일간'&&(b.previous!==start||(id==='btc'||mood)&&gap!==1))){
   if(credit){
    const reason=x.expiration!==y.expiration?'roll':gap!==1?'gap':
     !a||!b||a.block!==b.block||b.previous!==start?'market':'other';
    summary.exclusions[reason]++;
   }
   summary.skipped++;continue;
  }
  const key=y.value>x.value?'up':y.value<x.value?'down':'flat';
  if(ig&&credit){
   const interval=start+'/'+end+'/'+y.expiration;
   if(id==='cdx_ig')ig.set(interval,key);
   else if(ig.has(interval)){
    paired.count++;
    if(ig.get(interval)===key&&key!=='flat')paired[key==='up'?'wider':'narrower']++;
    else paired.other++;
   }
  }
  const group=summary[key];
  const drawdown=jointDrawdown(market,start,end);
  if(drawdown!==null)declines[key].push(drawdown);
  spreads[key].push(100*(b.ndx/a.ndx-b.spx/a.spx));
  group[b.ndx>a.ndx&&b.spx>a.spx?'bothUp':b.ndx<a.ndx&&b.spx<a.spx?'bothDown':'other']++;
  summary.first??=start;summary.last=end;summary.count++;
 }
 if(paired.count)summary.paired=paired;
 summary.drawdowns=Object.fromEntries(Object.entries(declines).map(([k,values])=>[k,summarizeDrawdowns(values)]));
 summary.relative={};
 for(const [key,values] of Object.entries(spreads)){
  const sorted=values.sort((a,b)=>a-b),n=sorted.length;
  const ndx=values.filter(v=>v>1e-10).length,spx=values.filter(v=>v< -1e-10).length;
  summary.relative[key]={ndx,spx,tie:n-ndx-spx,median:n<3?null:(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2};
 }
 return summary.count?summary:null;
}

// Use only reconciled policy windows. Compare first and last common closes
// within each arm, without inferring a return on a missing boundary.
export function policyAlignment(history,market){
 if(!market||!history?.windows?.length)return [];
 const read=window=>{
  if(window?.count!==10||window.from>=window.through)return null;
  const a=market.prices.get(window.from),b=market.prices.get(window.through);
  if(!a||!b||a.block!==b.block)return null;
  return {from:window.from,through:window.through,ndx:(b.ndx/a.ndx-1)*100,spx:(b.spx/a.spx-1)*100};
 };
 return history.windows.flatMap(({date,left,right})=>{
  const change=history.changes.find(d=>d.date===date);
  const before=read(left),after=read(right);
  if(!change||!before||!after||before.through>=date||after.from<date)return [];
  return [{...change,before,after}];
 });
}

// An incomplete alternative P/E series has no comparable value signal.
// Check only which exchange dates have one, multiple or no archive rows.
export function valuationDates(item,market,source){
 if(!market||!source||!item?.rows?.length)return [];
 const seen=new Map();
 for(const row of item.rows){
  if(row.source!==source||!validDay(row.date)||row.date>market.asOf)continue;
  if(source===NDX_PE_PROVIDER&&!usableNdxEstimate(row,market.asOf))continue;
  seen.set(row.date,(seen.get(row.date)??0)+1);
 }
 if(!seen.size)return [];
 const dates=[...seen.keys()].sort(),months=new Map();
 for(const day of market.prices.keys()){
  if(day<dates[0]||day>dates.at(-1))continue;
  const key=day.slice(0,7);
  const m=months.get(key)??{from:day,unique:0,duplicates:0,missing:0};
  m.through=day;
  m[!seen.has(day)?'missing':seen.get(day)===1?'unique':'duplicates']++;
  months.set(key,m);
 }
 return [...months.values()];
}

// Largest simultaneous decline from each index's own running closing high.
// Reconstruct only the common market path, never return owner observations.
export function jointDrawdown(market,from,through){
 const prices=market?.prices,first=prices?.get(from);
 if(!first||from>=through||prices.get(through)?.block!==first.block)return null;
 const path=[];
 for(let date=through;date!==from;){
  const p=prices.get(date);
  if(!p||p.block!==first.block||!(p.previous>=from&&p.previous<date))return null;
  path.push(p);date=p.previous;
 }
 let ndx=first.ndx,spx=first.spx,worst=0;
 for(const p of path.reverse()){
  ndx=Math.max(ndx,p.ndx);spx=Math.max(spx,p.spx);
  worst=Math.max(worst,Math.min(1-p.ndx/ndx,1-p.spx/spx));
 }
 return Number.isFinite(worst)?100*worst:null;
}

function summarizeDrawdowns(values){
 const n=values.length;
 if(n<3)return null;
 const sorted=values.slice().sort((a,b)=>a-b);
 return {count:n,median:(sorted[(n-1)>>1]+sorted[n>>1])/2,worst:sorted.at(-1)};
}

export function policyStress(regimes,market){
 const before=[],after=[];
 for(const r of regimes??[]){
  const read=w=>jointDrawdown(market,w.from,w.through);
  const x=read(r.before),y=read(r.after);
  if(x===null||y===null)continue;
  before.push(x);after.push(y);
 }
 return before.length<3?null:{before:summarizeDrawdowns(before),after:summarizeDrawdowns(after)};
}
