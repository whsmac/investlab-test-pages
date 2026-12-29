import {dailyStudy,expandedStudy} from './weekly-daily.mjs';
import {basisStudy} from './weekly-basis.mjs';
import {balanceStudy,purchasingStudy} from './weekly-liquidity.mjs';
import {flowStudy,futuresStudy,relativeStudy,combinedStudy} from './weekly-flows.mjs';
import {creditComparison} from './weekly-credit.mjs';
import {weeklyMacro} from './weekly-macro.mjs';
import {ctaStudies,ctaEditions,pooledCTA} from './cta-history.mjs';
import {contributions,roleEffects} from './weekly-contribution.mjs';
import {disposition} from './source-gaps.mjs';
import {ctaDirection} from './session-conditions.mjs';
import {weeklyPool,timingStudy,withoutMultiples,sourceStudy} from './weekly-pool.mjs';
import {valuationHistory} from './valuation-history.mjs';
import {wtsEvidence} from './sox-sensitivity.mjs';
import {broadMarket,gpuOffers} from './session-valuation.mjs';
import {weeklyBridge} from './weekly-bridge.mjs';
import {reportedSeries} from './inflation-breadth.mjs';
import {compareLocalHistory} from '../market/phase15-local-history-compare.mjs';
import {FRED_LOCAL_SOURCES} from '../market/phase15-fred-local-history.mjs';
import {BTC_ETF_HISTORY_RECEIPT} from '../market/phase15-btc-etf-local-history.mjs';
import {NQ_YAHOO_SOURCE} from '../market/phase15-nq-yahoo-local-history.mjs';
import {farsideB174Disposition} from '../market/phase15-btc-farside-audit.mjs';

const editions=[
 ['fred-hy_spread-b194',FRED_LOCAL_SOURCES.hy_spread.additionalReceipts.find(r=>r.batch==='B194')],
 ['nq-b160',NQ_YAHOO_SOURCE.receipt],['btc-b147',BTC_ETF_HISTORY_RECEIPT]
];
const usable=r=>Number.isFinite(r?.value)&&!r.private&&!r.estimated&&!r.provisional&&!r.breakBefore&&
 r.state!=='revision'&&r.modelEligible!==false&&r.historicalPointInTimeEligible!==false;

function availableVotes({start,end,sessions},[credit,nq,flows],onFlow){
 const votes={};
 if(!sessions.length||sessions.at(-1)!==end)return votes;
 const a=credit.get(start),b=credit.get(end),x=nq.get(start),y=nq.get(end);
 if(usable(a)&&usable(b)&&a.value>=0&&b.value>=0&&!sessions.some(day=>credit.get(day)?.breakBefore))
  votes.hy_spread=Math.sign(a.value-b.value);
 if(usable(x)&&usable(y)&&x.value>0&&y.value>0&&!sessions.some(day=>nq.get(day)?.breakBefore))
  votes.nasdaq100_futures=Math.sign(y.value-x.value);
 let total=0,balance=0;
 for(const day of sessions){
  const f=flows.get(day);
  if(!usable(f)||!f.value||farsideB174Disposition(day)!=='not-flagged')return votes;
  total+=f.value;
  balance+=Math.sign(f.value);
 }
 votes.btc_etf=Math.sign(total);
 onFlow?.(Math.sign(balance));
 return votes;
}

export function marketVotes(week,maps){
 const votes=availableVotes(week,maps);
 return Object.keys(votes).length===3?votes:null;
}

// Only a continuous paired daily record can establish an unchanged range.
export function policyDirection(history,start,end){
 if(!history||!(history.from<=start&&start<end&&end<=history.through)||!Array.isArray(history.changes))return null;
 const changes=history.changes.filter(c=>start<c.date&&c.date<=end);
 if(!changes.length)return 0;
 if(changes.length!==1||changes[0].lower!==changes[0].upper)return null;
 return changes[0].lower==='하락'?1:changes[0].lower==='상승'?-1:null;
}

function monthlyDirection(rows,period,key,valid){
 const i=rows.findIndex(r=>key(r)===period);
 if(i<1)return null;
 const a=rows[i-1],b=rows[i];
 const prior=new Date(period+'-01');
 prior.setUTCMonth(prior.getUTCMonth()-1);
 if(key(a)!==prior.toISOString().slice(0,7)||!valid(a)||!valid(b)||b.breakBefore)return null;
 return Math.sign((b.summaryUsd??b.value)-(a.summaryUsd??a.value));
}

// Month of the closing Wednesday, for retrospective comparison only.
// Recompute the seven-direction baseline on exactly the same subset.
export function weeklyExtensions(weekly,paths,weeks,chunks,held,reports,references,now=new Date(),onPool,ctaView){
 if(!weekly||!chunks||!weeks.length)return [];
 const maps=[],sources=[];
 for(const [key,r] of editions){
  maps.push(new Map());
  const files=chunks.filter(c=>c.key===key);
  if(files.length!==1||files[0].proof!=='exact-receipt'||!(Date.parse(r.retrievedAt??r.retrievedOn)<=now.getTime()))continue;
  const [g]=compareLocalHistory([],files).groups;
  const map=new Map(files[0].rows.map(row=>[row.date,row]));
  if(!g?.numericEligible||map.size!==r.count||g.sourceRows!==r.count||g.first!==r.first||g.last!==r.last)continue;
  maps[maps.length-1]=map;
  sources.push({source:g.source,url:g.url,edition:g.edition});
 }
 const monthly=reportedSeries(held);
 const matches=[],prices=[],money=[],hardware=[],valuation=[];
 const ranges=references.filter(r=>r.id==='fed_target_range'&&r.history&&r.kind==='보고'&&!r.held);
 const gpu=gpuOffers(reports?.gpu,now),pe=broadMarket(reports?.fed,now);
 const validOffer=r=>r.status==='ended-month'&&Number.isFinite(r.summaryUsd)&&r.summaryUsd>0&&
  r.minDayUsd<=r.summaryUsd&&r.summaryUsd<=r.maxDayUsd;
 const validMultiple=r=>r.estimated===true&&r.sourceUrl===pe.url&&Number.isFinite(r.value)&&r.value>0;
 const timed=[],buckets=new Map(),ndx=valuationHistory(now),sox=wtsEvidence(now);
 const used=new Set(paths.flatMap(p=>p.ids));
 for(const w of weeks){
  const period=w.end.slice(0,7);
  let breadth;
  const votes=availableVotes(w,maps,v=>{breadth=v;});
  const all={...votes};
  const directions=monthly?.series.map(s=>s.points.get(period)?.mom)??[];
  const inflation={};
  monthly?.series.forEach(({id},i)=>{
   const v=directions[i];
   if(['상승','하락','보합'].includes(v))inflation[id]=v==='상승'?-1:v==='하락'?1:0;
  });
  Object.assign(all,inflation);
  const rate=ranges.length===1?policyDirection(ranges[0].history,w.start,w.end):null;
  const offer=gpu?monthlyDirection(reports.gpu.rows,period,r=>r.month,validOffer):null;
  const multiple=pe&&reports.fed.view.points?.length?
   monthlyDirection(reports.fed.view.points,period,r=>r.date.slice(0,7),validMultiple):null;
  if(rate!==null)all.fed_target_range=rate;
  if(offer!==null)all.gpu_price=offer;
  if(multiple!==null)all.sp500_forward_pe=-multiple;
  if(w.m2!==null)all.m2=w.m2;
  // Retrospective references only. Never assign a date to a month-only quote
  // or carry a single dated comparison through subsequent weeks.
  if(ndx&&period==='2026-11')all.nasdaq100_forward_pe=-Math.sign(ndx.change);
  if(sox&&w.start<'2026-12-04'&&w.end>='2026-12-04')all.sox_forward_pe=1;
  const extra=Object.keys(all).filter(id=>!used.has(id)).sort();
  const key=extra.join('/');
  if(!buckets.has(key))buckets.set(key,{extra,profiles:[]});
  const weeklyProfile={...w.profile,...all};
  buckets.get(key).profiles.push(weeklyProfile);
  timed.push({marketMean:marketAverage(w.sessions,maps,votes),average:w.average,period,breadth,remainder:w.remainder,extra,profile:weeklyProfile,start:w.start,end:w.end});
  if(Object.keys(votes).length!==3)continue;
  const profile={...w.profile,...votes};
  matches.push({...w,profile});
  if(Object.keys(inflation).length!==6)continue;
  const expanded={...profile,...inflation};
  prices.push({...w,profile:expanded});
  if(w.m2===null)continue;
  expanded.m2=w.m2;
  money.push({...w,profile:expanded});
  if(rate===null||offer===null)continue;
  const full={...expanded,fed_target_range:rate,gpu_price:offer};
  hardware.push({...w,profile:full});
  if(multiple!==null)valuation.push({...w,profile:{...full,sp500_forward_pe:-multiple}});
 }
 if(onPool){
  const pool=weeklyPool(weekly,paths,[...buckets.values()]);
  if(pool){
   const cta=paths.every(p=>p.date==='2026-12-28'&&p.model==='yearReview')&&!used.has('algo_buying')?
    ctaDirection(ctaView,now):null;
   const overlay=cta&&weeklyPool(weekly,paths,[...buckets.values()].map(({extra,profiles})=>({
    extra:[...extra,cta.id],profiles:profiles.map(p=>({...p,[cta.id]:cta.sign}))
   })));
   const studies=ctaStudies(weekly,paths,timed,ctaEditions(reports?.ctaHistory,now));
   const details=contributions(paths,timed,pool);
   onPool({...pool,daily:dailyStudy(weekly,paths,timed,reports?.indices),
    expanded:expandedStudy(weekly,paths,timed,reports?.indices),
    relative:relativeStudy(weekly,paths,timed,reports?.indices,maps[1]),
    balance:balanceStudy(weekly,paths,timed,reports?.indices),
    basis:basisStudy(weekly,paths,timed,references,reports?.basis,reports?.indices),
    purchasing:purchasingStudy(weekly,paths,timed,reports?.purchasing),
    flows:flowStudy(weekly,paths,timed,reports?.indices),
    futures:futuresStudy(weekly,paths,timed,reports?.indices),
    combined:combinedStudy(weekly,paths,timed,reports?.creditWeeks,reports?.purchasing),
    credit:creditComparison(weekly,paths,timed,reports?.creditWeeks),
    macro:weeklyMacro(weekly,paths,timed,monthly,reports?.moneyWindows),ctaStudies:studies,ctaImpact:pooledCTA(weekly,paths,timed,studies,pool),
    contributions:details,roleEffects:roleEffects(paths,details,pool.n),contrasts:sourceStudy(weekly,paths,[...buckets.values()],disposition(now)),
    withoutPE:withoutMultiples(weekly,paths,[...buckets.values()]),timing:timingStudy(weekly,paths,timed),ndx:ndx?.rows.slice(2,4),sox,sources,peUrl:pe?.url,
    scenario:overlay?{cta,horizons:overlay.horizons}:null});
  }
 }
 const ids=['hy_spread','nasdaq100_futures','btc_etf'];
 const withPrices=ids.concat(monthly?.series.map(s=>s.id)??[]);
 const withMoney=[...withPrices,'m2'],withHardware=[...withMoney,'fed_target_range','gpu_price'];
 return [[matches,ids],[prices,withPrices],[money,withMoney],[hardware,withHardware],
  [valuation,[...withHardware,'sp500_forward_pe']]].flatMap(([rows,extra])=>{
  if(!rows.length)return [];
  const sample={...weekly,n:rows.length,profiles:rows.map(w=>w.profile)};
  const study=weeklyBridge(sample,paths,extra),baseline=weeklyBridge(sample,paths);
  if(!study||!baseline)return [];
  return [{study,baseline:baseline.sets[0].horizons,first:rows[0].start,through:rows.at(-1).end,
   omitted:weekly.n-rows.length,sources,months:new Set(rows.map(w=>w.end.slice(0,7))).size,
   priceSources:extra.length>3?[...monthly.sources]:[],money:extra.includes('m2'),
   policySource:extra.includes('fed_target_range')?ranges[0].source:null,
   peUrl:extra.includes('sp500_forward_pe')?pe.url:null}];
 });
}

// Require the same validated receipt and complete sessions for every series.
// availableVotes has already checked ETF disputes and zero placeholders.
export function marketAverage(sessions,maps,votes){
 if(sessions.length<3||sessions.length>5||Object.keys(votes).length!==3)return null;
 const result={};
 for(const [i,id] of ['hy_spread','nasdaq100_futures','btc_etf'].entries()){
  const rows=sessions.map(day=>maps[i].get(day));
  if(rows.some(r=>!usable(r)||i===0&&r.value<0||i===1&&r.value<=0))return null;
  result[id]=rows.reduce((s,r)=>s+r.value,0)/rows.length;
 }
 return result;
}
