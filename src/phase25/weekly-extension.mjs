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

// Month of the closing Wednesday, for retrospective comparison only.
// Recompute the seven-direction baseline on exactly the same subset.
export function weeklyExtensions(weekly,paths,weeks,chunks,held,now=new Date()){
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
 const matches=[],prices=[],money=[];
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
  if(w.m2!==null)money.push({...w,profile:{...expanded,m2:w.m2}});
 }
 const ids=['hy_spread','nasdaq100_futures','btc_etf'];
 const withPrices=ids.concat(monthly?.series.map(s=>s.id)??[]);
 return [[matches,ids],[prices,withPrices],[money,[...withPrices,'m2']]].flatMap(([rows,extra])=>{
  if(!rows.length)return [];
  const sample={...weekly,n:rows.length,profiles:rows.map(w=>w.profile)};
  const study=weeklyBridge(sample,paths,extra),baseline=weeklyBridge(sample,paths);
  if(!study||!baseline)return [];
  return [{study,baseline:baseline.sets[0].horizons,first:rows[0].start,through:rows.at(-1).end,
   omitted:weekly.n-rows.length,sources,months:new Set(rows.map(w=>w.end.slice(0,7))).size,
   priceSources:extra.length>3?[...monthly.sources]:[],money:extra.includes('m2')}];
 });
}
