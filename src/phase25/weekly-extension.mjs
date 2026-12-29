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

export function marketVotes({start,end,sessions},[credit,nq,flows]){
 if(!sessions.length||sessions.at(-1)!==end)return null;
 const a=credit.get(start),b=credit.get(end),x=nq.get(start),y=nq.get(end);
 if(![a,b,x,y].every(usable)||a.value<0||b.value<0||x.value<=0||y.value<=0)return null;
 let total=0;
 for(const day of sessions){
  const f=flows.get(day);
  if(credit.get(day)?.breakBefore||nq.get(day)?.breakBefore||!usable(f)||!f.value||
     farsideB174Disposition(day)!=='not-flagged')return null;
  total+=f.value;
 }
 return {hy_spread:Math.sign(a.value-b.value),nasdaq100_futures:Math.sign(y.value-x.value),btc_etf:Math.sign(total)};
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
export function weeklyExtensions(weekly,paths,weeks,chunks,held,reports,references,now=new Date()){
 if(!weekly||!chunks||!weeks.length)return [];
 const maps=[],sources=[];
 for(const [key,r] of editions){
  const files=chunks.filter(c=>c.key===key);
  if(files.length!==1||files[0].proof!=='exact-receipt'||!(Date.parse(r.retrievedAt??r.retrievedOn)<=now.getTime()))return [];
  const [g]=compareLocalHistory([],files).groups;
  const map=new Map(files[0].rows.map(row=>[row.date,row]));
  if(!g?.numericEligible||map.size!==r.count||g.sourceRows!==r.count||g.first!==r.first||g.last!==r.last)return [];
  maps.push(map);
  sources.push({source:g.source,url:g.url,edition:g.edition});
 }
 const monthly=reportedSeries(held);
 const matches=[],prices=[],money=[],hardware=[],valuation=[];
 const ranges=references.filter(r=>r.id==='fed_target_range'&&r.history&&r.kind==='보고'&&!r.held);
 const gpu=gpuOffers(reports?.gpu,now),pe=broadMarket(reports?.fed,now);
 const validOffer=r=>r.status==='ended-month'&&Number.isFinite(r.summaryUsd)&&r.summaryUsd>0&&
  r.minDayUsd<=r.summaryUsd&&r.summaryUsd<=r.maxDayUsd;
 const validMultiple=r=>r.estimated===true&&r.sourceUrl===pe.url&&Number.isFinite(r.value)&&r.value>0;
 for(const w of weeks){
  const votes=marketVotes(w,maps);
  if(!votes)continue;
  const profile={...w.profile,...votes};
  matches.push({...w,profile});
  if(!monthly)continue;
  const period=w.end.slice(0,7);
  const directions=monthly.series.map(s=>s.points.get(period)?.mom);
  if(!directions.every(v=>['상승','하락','보합'].includes(v)))continue;
  const expanded={...profile};
  monthly.series.forEach(({id},i)=>expanded[id]=directions[i]==='상승'?-1:directions[i]==='하락'?1:0);
  prices.push({...w,profile:expanded});
  if(w.m2===null)continue;
  expanded.m2=w.m2;
  money.push({...w,profile:expanded});
  if(!gpu||ranges.length!==1)continue;
  const rate=policyDirection(ranges[0].history,w.start,w.end);
  const offer=monthlyDirection(reports.gpu.rows,period,r=>r.month,validOffer);
  if(rate===null||offer===null)continue;
  const full={...expanded,fed_target_range:rate,gpu_price:offer};
  hardware.push({...w,profile:full});
  if(!pe||!reports.fed.view.points?.length)continue;
  const multiple=monthlyDirection(reports.fed.view.points,period,r=>r.date.slice(0,7),validMultiple);
  if(multiple!==null)valuation.push({...w,profile:{...full,sp500_forward_pe:-multiple}});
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
