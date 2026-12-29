// Offline diagnosis. Archived source dates are not assumed to be new tracker observations.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {auditLedger,cdxCheck} from './phase15-b209-review.mjs';
import {parseFeed} from '../scripts/phase15-account-collect.mjs';
import {componentAudit} from '../scripts/phase15-source-timing.mjs';
import {supplierReports} from '../src/market/phase15-source-brief.mjs';
import {directStockFacts} from '../src/market/phase15-inventory-quantity.mjs';
import {dailyReviewWorklist} from '../src/market/phase15-daily-review.mjs';
import {yahooBase} from '../src/market/phase15-yahoo-vix.mjs';
const read=(dir,f)=>readFileSync(join(dir,f),'utf8');
const json=(dir,f)=>JSON.parse(read(dir,f));
const cents=x=>Math.round(Number(x)*100);
const round=x=>Number(x.toFixed(6));
const topics={
 commonClose:['sp500','dow','nasdaq','sox','nasdaq100','market_summary'],
 quotedInstrument:['us10y','wti','nasdaq100_futures','usdkrw'],
 releaseClock:['vix','hy_spread','cnn_fear_greed'],
 definition:['cdx_hy','sp500_growth_margin','nasdaq100_growth_margin','inventory'],
 weeklyBasis:['bank_reserves','tga'],context:['fed_briefing','glossary']
};
export function reviewQueue(){
 const {work,decisions}=auditLedger();
 const original=json('docs','phase15-b207-review-20261229.json').review;
 const tasks=work.flatMap(w=>w.criteria.map(criterion=>{
  const batches=Object.keys(topics).filter(k=>topics[k].includes(w.itemId));
  const rows=original.filter(r=>r.itemId===w.itemId&&r.criterion===criterion);
  assert.equal(batches.length,1);assert.equal(rows.length,1);
  const r=rows[0];assert.equal(r.requiresFreshTracker,w.next.startsWith('tracker'));
  return {item:w.itemId,criterion,batch:batches[0],next:w.next,cause:r.priorCause,verify:r.check};
 }));
 const order=['value_source','history_reference','interpretation'];
 assert.ok(tasks.every(t=>order.includes(t.criterion)&&t.cause&&t.verify));
 tasks.sort((a,b)=>order.indexOf(a.criterion)-order.indexOf(b.criterion)||a.batch.localeCompare(b.batch));
 return {decisions,counts:Object.fromEntries(Object.keys(topics).map(k=>[k,tasks.filter(t=>t.batch===k).length])),tasks};
}
export function indexQuoteCheck(a,b){
 const result=cdxCheck(a,b);
 for(const r of [a,b]){
  if(r?.pricing!=='observed'||r?.snapshot!=='end-of-day')result.issues.push('pricing-basis');
  if(r?.currency!=='USD'||!Number.isFinite(r?.indexFactor))result.issues.push('contract-details');
 }
 return {...result,issues:[...new Set(result.issues)],equal:result.issues.length?null:result.equal};
}
function shiftCheck(official,yahoo){
 const common=[...official.keys()].filter(d=>yahoo.has(d)).sort();
 assert.ok(common.length>4);
 // Use identical interior dates for all offsets. No shifted series is written back.
 const rows=common.slice(1,-1);
 return {first:rows[0],last:rows.at(-1),pairs:rows.length,tests:[-1,0,1].map(offset=>{
  const delta=rows.map((d,i)=>cents(yahoo.get(common[i+1+offset]))-cents(official.get(d)));
  return {yahooOffset:offset,exact:delta.filter(d=>!d).length,meanAbsKRW:round(delta.reduce((s,n)=>s+Math.abs(n),0)/(100*rows.length))};
 })};
}
function indexImpact(tape,ndx){
 const dates=[...tape.keys()];
 const change=(m,i,lag)=>Math.round(10000*(cents(m.get(dates[i]))/cents(m.get(dates[i-lag]))-1));
 return [1,5,21,63,126].map(lag=>{
  let different=0,opposite=0,maxBp=0;const exceptions=[];
  for(let i=lag;i<dates.length;i++){
   assert.ok(ndx.has(dates[i])&&ndx.has(dates[i-lag]));
   const a=change(tape,i,lag),b=change(ndx,i,lag);
   if(a!==b){different++;exceptions.push({start:dates[i-lag],end:dates[i],traderBp:a,yahooBp:b});}
   if(a*b<0)opposite++;
   maxBp=Math.max(maxBp,Math.abs(a-b));
  }
  return {lag,windows:dates.length-lag,different,opposite,maxBp,exceptions};
 });
}
export async function review210(pub,cache){
 const end='2026-12-28',q=reviewQueue();
 const {observations}=json(pub,'market-index-benchmarks.json');
 const series=id=>new Map(observations.filter(r=>r.ticker===id).map(r=>[r.date,Number(r.close)]));
 const sp=series('SPX'),ndx=series('NDX');
 const vix=(await parseFeed('vix',readFileSync(join(cache,'vix')),end)).rows;
 const fgj=read(cache,'fgj');
 const windows=componentAudit(fgj,end,vix);
 const days=new Set(JSON.parse(fgj).indicators.market_volatility_vix.dates);
 const equityDates=[...sp.keys()].filter(d=>d>='2023-12-29'&&d<=end);
 const {providerMean,peer}=windows.vix;
 const calendar={equityDays:equityDates.length,missingFromComponent:equityDates.filter(d=>!days.has(d)),
  cboeOnlyVsEquity:vix.filter(r=>r.date>='2023-12-29'&&!sp.has(r.date)).length,
  providerLessNative:round(providerMean-peer.nativeMean),levels:round(providerMean-peer.sameDatesMean),
  sessions:round(peer.sameDatesMean-peer.nativeMean)};
 assert.equal(round(calendar.levels+calendar.sessions),calendar.providerLessNative);
 const trader=readFileSync(join(cache,'trader')),columns=trader.toString().trim().split(/\r?\n/).slice(1);
 const t=(await parseFeed('trader',trader,end)).rows;
 const n100=new Map(t.map((r,i)=>[r.date,+columns[i].split(',')[1]]));
 const fx=json(pub,'recent-usdkrw-history.json').rows;
 const y=new Map(fx.map(r=>[r.date,r.close]));
 const h=new Map(read(cache,'DEXKOUS').trim().split(/\r?\n/).slice(1).map(s=>s.split(',')).filter(([,x])=>x&&Number.isFinite(+x)));
 const rates=json(cache,'rates');
 const rows=Object.entries(rates).flatMap(([day,v])=>{
  const r=v.idx?.['CDX.NA.HY']?.['5y'];
  if(r?.exp!=='2031-12-20')return [];
  return [{...r,valuation:day,family:'CDX.NA.HY',tenor:'5Y',maturity:r.exp}];
 });
 const pages=['20260202-12911','20260703-13134','20260709-13140','20260930-13258','20261119-13314','20261127-13327','20261224-13372'].map(id=>{
  const file=id+'.html',url='https://www.trendforce.com/presscenter/news/'+file;
  const result=directStockFacts(read(pub,file),url);
  const buyerNotes={'20260202-12911':'구매자의 재고 비축과 기업용 SSD 가격 전망','20260703-13134':'기업용 SSD 구매사의 재고 축적과 공급사의 생산 확대'};
  return {url,explicitRows:result.facts.length,scopeReview:result.needsReview,review:buyerNotes[id]||null};
 });
 const work=dailyReviewWorklist();assert.equal(work.length,47);
 return {batch:'B210',asOf:'2026-12-29',offline:true,liveReads:0,writes:0,trackerCompared:false,formalResult:null,
  indicators:work.length,slots:354,accepted:0,windows,calendar,
  yahooVixStored:yahooBase.map(([d,v])=>({day:d,agreesWithCboe:vix.find(r=>r.date===d)?.value===v})),
  yahooFxRelativeToH10:shiftCheck(h,y),ndxCloseImpactBp:indexImpact(n100,ndx),
  cdx:{rows:rows.length,priceModel:rows.filter(r=>r.model==='price').length,
   complete:rows.filter(r=>indexQuoteCheck(r,r).equal===true).length,verifiedClose:null},
  inventory:{pages,reports:supplierReports.filter(r=>['2026-09-30','2026-12-16'].includes(r.date)),verifiedQuantity:null},
  ...q};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await review210(...process.argv.slice(2)),null,2));
