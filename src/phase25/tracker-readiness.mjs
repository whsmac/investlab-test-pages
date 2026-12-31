import {priorYear} from './inflation-editions.mjs';
import {h6Windows} from './m2-revisions.mjs';
import {reportedObservation,matchesWeeklyAverage,announcedPolicy,sameMoneyEdition,consecutiveEdition,boardEdition,pendingReason,publicationDay,knownByClose,timestampDay,closeBoundaryDay} from './observation-status.mjs';
import {policyIndex} from './policy-index.mjs';
import {forecast,focusModel,currentVersions} from '../analysis/phase25-market-forecast.mjs';
import {trackerDefinitions,trackerAges,minimumComparisons} from './tracker-model.mjs';
import {pairedOverview} from '../market/phase15-pair-view.mjs';
import {WEEKLY} from '../market/phase15-account-weekly.mjs';
import {pairedSeries,QUARTERS} from '../market/phase15-account-pairs.mjs';
import {gpuMonths} from '../market/phase15-account-gpu.mjs';
import {btcTrailingUnconfirmedDates} from '../market/phase15-btc-farside-audit.mjs';
import {validDay} from '../market/phase15-model.mjs';

// The 1.5 chart compares levels on Board event dates. For retrospective
// windows also require the daily path to change on exactly those dates.
// No inference outside the overlap or from the first daily level alone.
function policyChangesAgree(rows,events){
 if(!events?.length)return false;
 const byDay=new Map(rows.map((r,i)=>[r.date,i]));
 const expected=new Set();
 for(const event of events){
  const d=event.effectiveDate??event.date;
  if(!validDay(d)||d!==event.date||event.estimated||pendingReason(event))return false;
  if(d<rows[0].date)continue;
  const i=byDay.get(d);
  if(i===undefined||expected.has(d))return false;
  const current=rows[i].value;
  if(current.lower!==event.value?.lower||current.upper!==event.value?.upper)return false;
  expected.add(d);
  if(!i)continue;
  const prior=rows[i-1].value;
  if(current.lower===prior.lower&&current.upper===prior.upper)return false;
  if(event.changeBp!=null&&(!Number.isFinite(Number(event.changeBp))||
    ['lower','upper'].some(k=>Math.abs((current[k]-prior[k])*100-Number(event.changeBp))>1e-6)))return false;
 }
 return rows.every(({date,value},i)=>!i||expected.has(date)||
  (value.lower===rows[i-1].value.lower&&value.upper===rows[i-1].value.upper));
}

// Descriptive owner-only summary of an already reconciled pair. Do not
// return account levels or translate the direction into a market signal.
export function pairedHistory(r,verified,events){
 const rows=verified?.dailyPair??r.pair;
 if(!verified?.paired||rows?.at(-1)?.date!==r.asOf||!validDay(r.asOf))return null;
 const direction=(a,b)=>b>a?'상승':b<a?'하락':'보합';
 if(r.id==='fed_target_range'){
  if(!verified.dailyPair||rows.length<2||rows.some((row,i)=>!validDay(row.date)||row.estimated||pendingReason(row)||i&&row.breakBefore||
    !Number.isFinite(row.value?.lower)||!Number.isFinite(row.value?.upper)||row.value.lower>row.value.upper||
    i&&Date.parse(row.date)-Date.parse(rows[i-1].date)!==86400000))return null;
  if(events!==undefined&&!policyChangesAgree(rows,events))return null;
  const changes=[];
  for(let i=1;i<rows.length;i++){
   const a=rows[i-1].value,b=rows[i].value;
   if(a.lower!==b.lower||a.upper!==b.upper)changes.push({date:rows[i].date,
    lower:direction(a.lower,b.lower),upper:direction(a.upper,b.upper)});
  }
  return {from:rows[0].date,through:r.asOf,changes,
   receipts:new Map(rows.map(r=>[r.date,r.collectedAt]))};
 }
 if(!['nasdaq100_growth_margin','sp500_growth_margin'].includes(r.id)||rows.length<5)return null;
 const spec=Object.values(QUARTERS).find(x=>x.id===r.id);
 if(r.url!=null&&r.url!==spec.url)return null;
 const last=rows.at(-1),prior=rows.at(-5);
 if(!last.basis||!/^\d{4}-Q[1-4]$/.test(last.quarter))return null;
 const latest=Number(last.quarter.slice(0,4))*4+Number(last.quarter.at(-1))-1;
 const quarters=[];
 for(let i=rows.length-1;i>=4&&quarters.length<8;i--){
  const end=rows[i],start=rows[i-4];
  if(rows.slice(i-4,i+1).some((row,k)=>{
   const n=latest-(rows.length-1-i)-4+k;
   const year=Math.floor(n/4);
   return row.quarter!==year+'-Q'+(n%4+1)||row.date!==year+'-'+['03-31','06-30','09-30','12-31'][n%4]||
    row.basis!==last.basis||row.estimated||pendingReason(row)||(row.sourceUrl!=null&&row.sourceUrl!==spec.url)||
    !Number.isFinite(row.value?.growth)||!Number.isFinite(row.value?.margin)||k&&row.breakBefore;
  }))break;
  quarters.push({quarter:end.quarter,margin:direction(start.value.margin,end.value.margin),
   growth:direction(start.value.growth,end.value.growth)});
 }
 if(!quarters.length)return null;
 return {quarters,from:prior.quarter,through:last.quarter,margin:quarters[0].margin,growth:quarters[0].growth};
}

// Only dates already present in the policy comparison qualify. Reported
// auction amounts are operational proxies, not balance or facility series.
function auctionBands(items,common,sofr){
 const maps=['on_rrp','srf'].map(id=>{
  const item=items.get(id);
  if(item?.unit!=='USD 백만'||item.estimated!==false||!item.rows?.length||item.archiveCoverage?.complete===false)return null;
  const map=new Map();
  for(const r of item.rows){
   if(r.date<common[0].date||r.date>common.at(-1).date)continue;
   if(map.has(r.date)||!reportedObservation(r,'Federal Reserve Bank of New York',item.unit)||r.value<0)return null;
   map.set(r.date,r.value);
  }
  return map;
 });
 if(maps.includes(null))return null;
 const groups=Array.from({length:4},()=>({below:0,inside:0,above:0}));
 let missing=0;
 for(const {date,value:{lower,upper}} of common){
  if(!maps.every(m=>m.has(date))){missing++;continue;}
  const group=Number(maps[0].get(date)>0)+2*Number(maps[1].get(date)>0);
  const rate=sofr.get(date);
  groups[group][rate<lower?'below':rate>upper?'above':'inside']++;
 }
 return {groups,missing};
}

// Compare only reported rates on common calendar dates in the latest
// reconciled policy interval. This is not an effective fed funds series.
export function rateContext(items,dailyPair,effective,side,tenYear,indices){
 const sources=['Federal Reserve Bank of New York','U.S. Department of the Treasury'];
 const inputs=['sofr','us2y'].map(id=>items?.get(id));
 if(!validDay(effective)||!dailyPair?.some(r=>r.date===effective)||dailyPair.some((r,i)=>
    !validDay(r.date)||r.estimated||pendingReason(r)||!Number.isFinite(r.value?.lower)||!Number.isFinite(r.value?.upper)||
    r.value.lower>r.value.upper||i&&r.date<=dailyPair[i-1].date)||inputs.some(item=>
   item?.unit!=='%'||item.estimated!==false||item.alternativeDefinition||!item.rows?.length))return null;
 const maps=inputs.map((item,i)=>{
  const map=new Map();
  for(const row of item.rows){
   if(row.date<effective||row.date>dailyPair.at(-1).date)continue;
   if(map.has(row.date)||!reportedObservation(row,sources[i],item.unit))return null;
   map.set(row.date,row.value);
  }
  return map;
 });
 if(maps.includes(null))return null;
 let common=dailyPair.filter(r=>r.date>=effective&&maps.every(m=>m.has(r.date)));
 if(side){
  common=side==='before'?common.slice(-10):common.slice(0,10);
  if(common.length!==10||common.some((r,i)=>i&&Date.parse(r.date)-Date.parse(common[i-1].date)>4*86400000)||
     inputs.some(item=>item.archiveCoverage?.complete===false||item.rows.some(r=>r.breakBefore&&
      r.date>=common[0].date&&r.date<=common.at(-1).date)))return null;
 }
 if(!common.length)return null;
 const bands=maps.map((map,i)=>{
  const counts={below:0,inside:0,above:0};
  for(const {date,value:{lower,upper}} of common){
   const rate=map.get(date);
   counts[rate<lower?'below':rate>upper?'above':'inside']++;
  }
  return {source:sources[i],...counts};
 });
 const curve=curveDays(common,maps,tenYear);
 const equity=curve?.missing===0?policyIndex(common,indices,!side):null;
 const auctions=side?auctionBands(items,common,maps[0]):null;
 return {from:common[0].date,through:common.at(-1).date,count:common.length,bands,...(equity?{equity}:{}),...(curve?{curve}:{}),...(auctions?{auctions}:{})};
}

// Descriptive comparisons only. Restrict both spreads to the same three
// published observations. Never forward-fill a holiday or expose levels.
function curveDays(common,[sofr,two],ten){
 if(ten?.unit!=='%'||ten.estimated!==false||ten.binding?.route!=='market-trends'||
    ten.binding.symbol!=='^TNX'||!ten.rows?.length||ten.private||ten.modelEligible===false)return null;
 const quotes=new Map();
 for(const r of ten.rows){
  if(r.date<common[0].date||r.date>common.at(-1).date)continue;
  if(quotes.has(r.date)||r.breakBefore||!reportedObservation(r,r.source===undefined?undefined:ten.binding.source,ten.unit))return null;
  quotes.set(r.date,r.value);
 }
 const out={missing:0,shortInverted:0,longInverted:0,both:0};
 for(const {date} of common){
  if(!quotes.has(date)){out.missing++;continue;}
  // Yahoo ^TNX is displayed to 0.001 percentage points.
  const short=Math.round(two.get(date)*1000)<Math.round(sofr.get(date)*1000);
  const long=Math.round(quotes.get(date)*1000)<Math.round(two.get(date)*1000);
  out.shortInverted+=Number(short);out.longInverted+=Number(long);out.both+=Number(short&&long);
 }
 return out.missing===common.length?null:out;
}

// Compare equal-length windows within consecutive target regimes. No
// forward filling, raw rates, or conversion to a market signal.
export function policyWindows(items,dailyPair,changes,tenYear,indices){
 const dates=changes.map(c=>c.date);
 const windows=[];
 for(const [i,date] of dates.entries()){
  const before=dailyPair.filter(r=>r.date<date&&(!i||r.date>=dates[i-1]));
  const after=dailyPair.filter(r=>r.date>=date&&(!dates[i+1]||r.date<dates[i+1]));
  if(!before.length||!after.length)continue;
  const left=rateContext(items,before,before[0].date,'before',tenYear,indices);
  const right=rateContext(items,after,date,'after',tenYear,indices);
  if(!left||!right||Date.parse(right.from)-Date.parse(left.through)>4*86400000)continue;
  windows.push({date,left,right});
 }
 return windows;
}

export function earningsPairs(references){
 const series=['nasdaq100_growth_margin','sp500_growth_margin'].map(id=>
  references.filter(r=>r.id===id&&r.kind==='보고'&&r.history?.quarters?.length));
 if(series.some(list=>list.length!==1))return [];
 const [ndx,spx]=series.map(([r])=>r.history.quarters);
 return ndx.flatMap(n=>{
  const s=spx.find(v=>v.quarter===n.quarter);
  return s?[{quarter:n.quarter,ndx:n,spx:s}]:[];
 });
}

// A Wednesday balance and a weekly average have different definitions.
// Pair only exact week ends and compare across consecutive weeks.
export function weeklyContext(item,release,onPair){
 if(!['bank_reserves','tga'].includes(release.id)||item?.unit!=='USD 백만'||item.estimated!==false||
    release.unit!==item.unit||!release.weekly?.length||item.archiveCoverage?.complete===false)return null;
 const symbol=Object.keys(WEEKLY).find(key=>WEEKLY[key].id===release.id);
 if((item.id!=null&&item.id!==release.id)||!item.rows?.length||release.weekly.some((r,i)=>
    !validDay(r.asOf)||i&&r.asOf<=release.weekly[i-1].asOf||r.asOf>release.asOf||
    (r.id!=null&&r.id!==release.id)||(r.file!=null&&r.file!==symbol+'.csv')||
    (r.unit??item.unit)!==item.unit||r.estimated||pendingReason(r)||!Number.isFinite(r.value)))return null;
 const balances=new Map(item.rows.filter(r=>reportedObservation(r,'Federal Reserve Board',item.unit)&&
   !matchesWeeklyAverage(release.id,r)).map(r=>[r.date,r]));
 if(balances.size!==item.rows.length)return null;
 const pairs=release.weekly.filter(r=>validDay(r.asOf)&&r.asOf<=release.asOf&&
  new Date(r.asOf).getUTCDay()===3&&Number.isFinite(r.value)&&balances.has(r.asOf));
 if(pairs.length<2||pairs.at(-1).asOf!==release.asOf)return null;
 let aligned=0,opposed=0,flat=0;
 for(let i=1;i<pairs.length;i++){
  const a=pairs[i-1],b=pairs[i];
  if(a.asOf>=b.asOf)return null;
  if(Date.parse(b.asOf)-Date.parse(a.asOf)!==7*86400000||b.breakBefore||balances.get(b.asOf).breakBefore)continue;
  const product=(b.value-a.value)*(balances.get(b.asOf).value-balances.get(a.asOf).value);
  onPair?.(a.asOf,b.asOf,Math.sign(product));
  if(product>0)aligned++;else if(product<0)opposed++;else flat++;
 }
 return aligned+opposed+flat?{first:pairs[0].asOf,last:release.asOf,count:pairs.length,aligned,opposed,flat}:null;
}

// The account reader already verifies receipts and reconciles conflicting feeds.
// Keep its derived series separate from the model and from the older report.
export function referenceEditions(archive,releases,member,tenYear,indices,basis){
 const updates=[...releases];
 if(member?.proof==='exact-receipt'&&member.key==='ndx-members'&&member.packet?.feed==='ndx'&&
    !updates.some(r=>r.id==='nasdaq100_growth_margin'&&r.pair)){
  updates.push(...pairedSeries([member.packet]));
 }
 const btc=updates.filter(r=>r.feed==='btc'&&r.state==='observation')
  .map(r=>({date:r.asOf,value:r.value})).sort((a,b)=>a.date.localeCompare(b.date));
 const pending=new Set(btcTrailingUnconfirmedDates(btc));
 const groups=new Map();
 for(const r of updates){
  if(!trackerDefinitions.some(d=>d.id===r.id)||!validDay(r.asOf))continue;
  const source=r.gpu?'GPU Poet · H100 PCIe 월 호가':r.series;
  if(!source)continue;
  const kind=r.kind==='추정'?'추정':r.kind==='전망'?'전망':['관측','보고'].includes(r.kind)?'보고':'미확인';
  const key=JSON.stringify([r.id,r.feed,source,kind,r.unit]);
  if(!groups.has(key))groups.set(key,{id:r.id,source,kind,dates:new Set(),held:new Set(),note:''});
  const g=groups.get(key);
  if(r.pair){
   const item=archive?.items.get(r.id);
   const view=item&&pairedOverview(item,'3y',[],updates);
   if(!view){g.held.add(r.asOf);g.note='기존 판본과 대조 보류';continue;}
   if(['single','revision'].includes(r.state)||updates.filter(x=>x.id===r.id&&x.pair).length!==1){
    g.held.add(r.asOf);g.note='판본 대조 보류';continue;
   }
   g.history=pairedHistory(r,view,item.rows);
   if(!g.history){
    g.held.add(r.asOf);
    g.note=r.id==='fed_target_range'?'효력일·일별 상하한 변동 대조 보류':'분기말·구성 기준 대조 보류';
    continue;
   }
   if(g.history?.changes?.length){
    g.history.windows=policyWindows(archive.items,view.dailyPair,g.history.changes,tenYear,indices);
    g.history.context=rateContext(archive.items,view.dailyPair,g.history.changes.at(-1).date,null,tenYear,indices);
   }
   g.note=r.id==='fed_target_range'?'효력일 기준 상·하한':'현재 구성사 재집계 실적 · 전망과 구분';
  }
  if(r.weekly){
   g.note='주간 일평균 · 수요일 잔액과 구분';
   if(!['revision','single'].includes(r.state)&&updates.filter(v=>v.id===r.id&&v.weekly).length===1)
    {
     const pairs=new Map();
     g.weeklyComparison=weeklyContext(archive?.items.get(r.id),r,(start,end,sign)=>pairs.set(end,{start,sign}));
     if(g.weeklyComparison)basis?.set(r.id,pairs);
    }
  }
  if(r.feed==='btc'&&pending.has(r.asOf)){
   g.held.add(r.asOf);g.note='말일 0 미확정';continue;
  }
  if(r.state==='revision'||r.state==='single'||(r.gpu&&!gpuMonths([],[r.gpu]).length)){
   g.held.add(r.asOf);
   g.note=r.gpu?'미마감 월':r.state==='revision'?'정정 대조 필요':'단일 원천 확인';
   continue;
  }
  for(const row of r.pair??r.weekly??[r]){
   const date=row.date??row.asOf;
   if(validDay(date)&&date<=r.asOf)g.dates.add(date);
  }
 }
 return [...groups.values()].map(({dates,held,...meta})=>{
  const days=[...dates].filter(d=>!held.has(d)).sort();
  if(held.size){delete meta.history;delete meta.weeklyComparison;}
  return {...meta,count:days.length,first:days[0]??null,last:days.at(-1)??null,
   held:held.size,heldThrough:[...held].sort().at(-1)??null};
 });
}

// Use the cadence restored by the 1.5 reader for the owner edition only.
// A quarterly alternative must not change the canonical tracker definition.
function archiveCadence(item,fallback){
 if(item.private&&item.modelEligible===false&&item.binding?.route==='private-research-reference-existing')
  return item.cadence??fallback;
 return fallback;
}

// Owner-only date audit of the actual v3 windows. An observation pair
// can exist without being published by that close. Never pass owner rows
// to forecast(), infer a release from receipt time or return levels.
export function archiveWindows(item,cadence,cases,asOf){
 if(!item)return null;
 cadence=archiveCadence(item,cadence);
 const age=trackerAges[cadence],rows=item.rows;
 if(!age||!rows?.length||!cases?.length||!validDay(asOf)||
    rows.some((r,i)=>!validDay(r?.date)||i&&rows[i-1].date>=r.date))return null;
 const ends=cases.map(c=>c.end).sort();
 if(ends.some((d,i)=>!validDay(d)||d>=asOf||d===ends[i-1]))return null;
 const limit=age*86400000;
 // A pair of YoY rates needs four dated levels. Never substitute row
 // offsets for exact months or infer the release of a revised denominator.
 const levels=item.valueBasis==='monthly-index-level'&&/^(cpi|ppi|pce)_(headline|core)$/.test(item.id)
  ?new Map(rows.map(r=>[r.date,r])):null;
 const source=r=>r.source||item.binding?.source;
 const kind=r=>r.estimated??item.estimated;
 const released=(r,end)=>{
  const published=publicationDay(r);
  if(!published||published>end||r.date>end)return false;
  if(published<r.date&&!announcedPolicy(item.id,source(r),r))return false;
  const board=boardEdition(item.id,source(r),r.date);
  if(item.id==='m2'&&source(r)==='Federal Reserve Board H.6'&&end<=published)return false;
  if(board&&(published!==board.date||end<=board.date))return false;
  if(r.availableOn!=null&&(!validDay(r.availableOn)||r.availableOn<published||r.availableOn>end))return false;
  if(!knownByClose(r,end))return false;
  if(r.verifiedAvailableAt==null)return true;
  const verified=timestampDay(r.verifiedAvailableAt);
  return !!verified&&verified<=(r.availableOn??end);
 };
 // The release calendar can predate receipt of the archived edition.
 // Audit the same selected pair, never search for a better receipt history.
 const receipts={byClose:0,afterClose:0,unknown:0};
 let i=0,observed=0,published=0,undated=0,late=0;
 // Check the forecast cutoff separately. It must never enlarge the
 // historical sample, even when both most recent releases are available.
 let current=null;
 for(const end of [...ends,asOf]){
  while(i<rows.length&&rows[i].date<=end)i++;
  // A newer observation may still be waiting for release. Look for the
  // last adjacent pair within the same age limit, without bridging gaps.
  let found=false,dated=false,confirmed=false;
  for(let j=i-1;j>0;j--){
   const a=rows[j-1],b=rows[j];
   if(Date.parse(end)-Date.parse(b.date)>limit)break;
   if(b.breakBefore||pendingReason(a)||pendingReason(b)||!consecutiveEdition(item.id,cadence,a,b)||
      !source(b)||source(a)!==source(b)||typeof kind(b)!=='boolean'||kind(a)!==kind(b)||
      Date.parse(b.date)-Date.parse(a.date)>limit)continue;
   if(!sameMoneyEdition(item.id,source(b),a,b))continue;
   const required=[a,b];
   if(levels){
    const x=levels.get(priorYear(a.date)),y=levels.get(priorYear(b.date));
    if(!x||!y||y.breakBefore||kind(b)!==false||[x,y].some(r=>pendingReason(r)||source(r)!==source(b)||
       kind(r)!==false||r.basis!==b.basis||r.unit!==b.unit))continue;
    required.push(x,y);
   }
   found=true;
   if(required.every(r=>released(r,end))){
    confirmed=true;
    const boundaries=required.map(r=>closeBoundaryDay(r.collectedAt));
    const timing=boundaries.some(d=>d>end)?'afterClose':boundaries.every(Boolean)?'byClose':'unknown';
    if(end!==asOf)receipts[timing]++;
    if(end===asOf)current={from:a.date,through:b.date,published:required.map(publicationDay).sort().at(-1),
     source:source(b),kind:kind(b)?'추정':'보고',...(timing==='unknown'?{}:{receipt:timing})};
    break;
   }
   if(required.every(r=>publicationDay(r)>=r.date||announcedPolicy(item.id,source(r),r)))dated=true;
  }
  if(end===asOf||!found)continue;
  observed++;
  if(confirmed)published++;
  else if(dated)late++;
  else undated++;
 }
 const h6=h6Windows(item,ends,asOf);
 return {...(receipts.byClose||receipts.afterClose?{receipts}:{}),...(levels?{yoy:true}:{}),...(h6?{h6}:{}),observed,published,undated,late,current,cadence,total:ends.length,minimum:minimumComparisons(ends.length)};
}

// The actual model result decides inclusion separately for each index.
// An additional observation or successful account read is never an eligibility grant.
export function readiness(market,archive,comparison,references,onPath,onConsensus){
 const bySymbol=[];
 for(const [symbol,rows] of market.indices){
  const useContext=Object.hasOwn(currentVersions,market.model);
  const inspect=market.model===focusModel&&!!archive?.items?.size;
  const f=forecast(rows,useContext?market.model:focusModel,market.items,inspect);
  const {used,excluded}=f.coverage;
  if(market.model===focusModel&&f.estimates.length===10)onConsensus?.({symbol,base:rows.at(-1).close,date:rows.at(-1).date,ids:used.map(v=>v.id),path:f.estimates.map(v=>v.close)});
  if(f.estimates.length===10&&f.coverage.events?.other&&
     (f.model==='yearReview'?f.coverage.rolling==='reviewed':
      f.coverage.rolling==='history'&&!f.coverage.adjustment&&used.every(v=>!v.currentOnly)))
   onPath?.({symbol,model:f.model,base:rows.at(-1).close,date:rows.at(-1).date,
    ids:used.map(v=>v.id),path:f.estimates.map(v=>v.close),
    scheduled:[...new Set([...(f.coverage.events?.policy?["fed_target_range"]:[]),...(f.coverage.events?.sessions??[]).flatMap(day=>day.events.flatMap(e=>e.ids))])],
    credit:used.filter(s=>['cdx_ig','cdx_hy'].includes(s.id)),
    sensitivity:f.coverage.sensitivity?.filter(r=>['hbm_price','sourceGaps','cdx_ig','cdx_hy','bank_reserves','tga'].includes(r.key))});
  const compared=comparison?.find(c=>c.symbol===symbol&&(!c.date||c.date===rows.at(-1).date))?.added??[];
  const entries=trackerDefinitions.map(({id,label,group,cadence})=>{
   const model=used.find(v=>v.id===id),personal=compared.find(v=>v.id===id);
   const account=archive?.items.get(id);
   const windows=inspect&&!model&&account&&f.estimates.length?
    archiveWindows(account,cadence,f.cases,rows.at(-1).date):null;
   const extra=references.filter(r=>r.id===id);
   const note=[];
   if(model&&!f.estimates.length)note.push(f.coverage.hold??'모델 공통 표본 또는 축 부족');
   if(!model){
    if(personal)note.push('별도 종가 판본 · 관측일 기준 개인 비교');
    if(account){
     if(account.modelEligible===false||account.private)note.push('계정 조회 전용');
     if(account.archiveCoverage?.complete===false)note.push('부분 복원');
     if(account.alternativeDefinition)note.push('대안 정의');
     if(account.rows.length<2)note.push('보관 시계열 2건 미만');
     if(!account.lastAsOf)note.push('기준일 미확인');
     if(account.reportedFields?.some(v=>v.value==null))note.push('보고 항목 결측');
    }else note.push(excluded.find(v=>v.id===id)?.reason??'자료 확인 필요');
    if(extra.some(r=>r.held))note.push('후속 판본 보류 포함');
   }
   const ref=model??personal;
   const latest=account?.rows.at(-1);
   const estimated=ref?ref.estimated:latest?.estimated??account?.estimated;
   if(!ref&&latest){
    const status=pendingReason(latest);
    if(status)note.push(status);
   }
   if(model?.currentOnly)note.push((model.mix?'혼합 ASP 가정 · ':model.reportEstimate?'보도일 기준 누적 추정 · ':model.partial?'발표월 기준 전망 시나리오 · ':model.scenario?'발표일 기준 전망 시나리오 · ':'현재 신호 · ')+model.description);
   return {id,label,group,role:model?(f.estimates.length?'모델 입력':'전망 보류'):personal?'개인 비교':'제외',
    source:ref?.source??latest?.source??account?.binding?.source??null,date:ref?.date??account?.lastAsOf??null,
    classification:!model&&personal&&personal.estimated==null?'보고':estimated===true?'추정':estimated===false?'보고':'미확인',
    ...(windows?{windows}:{}),comparable:ref?.comparable??null,accountRows:account?.rows.length??null,
    references:extra.length,reason:note.join(' · ')};
  });
  if(entries.length!==47||new Set(entries.map(e=>e.id)).size!==47)throw Error('트래커 정의 중복 또는 누락');
  const count=role=>entries.filter(e=>e.role===role).length;
  bySymbol.push({symbol,selected:market.model===f.model,version:'v'+(useContext?currentVersions[market.model]:3),date:rows.at(-1).date,used:count('모델 입력'),personal:count('개인 비교'),
   held:count('제외')+count('전망 보류'),entries});
 }
 return bySymbol;
}

// These counts describe one specific projected path. The separate retrospective
// index comparison never contributes to this total.
export function sessionCoverage(coverage,risk){
 if(!risk)return [];
 return coverage.filter(r=>r.version===risk.version).map(r=>{
  const result=risk.results.find(x=>x.symbol===r.symbol&&x.date===r.date);
  const added=new Map(risk.signals.map(v=>[v.id,v]));
  const entries=r.entries.map(e=>{
   if(e.role==='모델 입력')return {...e,usage:'공개 모델'};
   const s=added.get(e.id);
   if(!s)return {...e,usage:'양쪽 보류'};
   return {...e,usage:'개인 비교 전용',source:s.source,date:s.date,classification:s.classification,reason:s.description};
  });
  const count=usage=>entries.filter(e=>e.usage===usage).length;
  const used=count('공개 모델'),personal=count('개인 비교 전용'),held=count('양쪽 보류');
  if(!result||entries.length!==47||new Set(entries.map(e=>e.id)).size!==47||
    used!==r.used||personal!==risk.signals.length||used+personal!==risk.total)
   throw Error('개인 비교 기준일 또는 입력 대장 불일치');
  return {symbol:r.symbol,version:r.version,date:r.date,used,personal,held,entries};
 });
}
