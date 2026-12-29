// Offline evidence only. The cited quotes are separate comparison observations.
// No tracker, live account, provider request, scheduler or acceptance update.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {review218} from './phase15-b218-review.mjs';
import {reviewQueue} from './phase15-b210-review.mjs';
import {adaptPhase1,periodView} from '../src/market/phase15-model.mjs';
import {parseMarketTrendsReport} from '../src/market/market-trends-model.mjs';
import {supplierReports} from '../src/market/phase15-source-brief.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
import {dailyReviewWorklist} from '../src/market/phase15-daily-review.mjs';
const read=(d,k)=>readFileSync(join(d,k),'utf8');
const json=(d,k)=>JSON.parse(read(d,k));
const percent=(from,to)=>+((to/from-1)*100).toFixed(2);
const day='2026-12-28',prior='2026-12-24',sun='2026-12-27';
const c=n=>Math.round(n*100);
function wti(pub){
 const today=new Date('2026-12-29T06:20Z');
 const trends=parseMarketTrendsReport(json(pub,'market-trends-public-review.json'),{today});
 const w=adaptPhase1({today,trends}).get('wti'),daily=periodView(w,w.rows,'1d');
 assert.deepEqual(daily.points.map(r=>r.date),[prior,day]);
 assert.equal(w.pendingSession.date,'2026-12-29');
 const [before,current]=daily.points.map(r=>c(r.value));
 // Etoday 2666080 and FinancialJuice 3M3lsU (reported Feb 2027 settlement).
 assert.equal(current,7989);assert.equal(current-before,-104);
 const officialBasis=percent(before,current),extraRowBasis=percent(8029,current);
 assert.equal(+daily.change.value.toFixed(2),officialBasis);
 assert.equal(officialBasis,-1.29);assert.equal(extraRowBasis,-0.5);
 return {day,feed:'CL=F',kind:'보고',peerMonth:'2027-02',close:current/100,
  prior,priceChange:(current-before)/100,investlabPercent:officialBasis,
  extraRow:sun,peerPercent:extraRowBasis,sameEndLevel:true,changeGapPp:+(extraRowBasis-officialBasis).toFixed(2),
  editionHeld:w.pendingSession.date,contractContinuityVerified:false,trackerMatch:null};
}
function nq(cache){
 const rows=read(cache,'nq').trim().split(/\r?\n/).slice(1).map(line=>line.split(','));
 const [a,b]=rows.slice(-2);assert.equal(a[0],prior);assert.equal(b[0],day);
 const cme=json(cache,'cme').nq[2].split('|').map(s=>s.trim());
 assert.equal(cme[0],'MAR 27');assert.equal(+cme[6],+a[2]);
 // Two Investing.com March pages. The session rows and contract field
 // are not interchangeable with Yahoo continuous or a CME settlement.
 const last=+cme[4],kr=28193.25,us=28196.75,extra=28112;
 assert.equal(percent(last,kr),-0.19);assert.equal(percent(extra,us),0.30);
 return {day,kind:'보고',peerMonth:'2027-03',kr:{prior,percent:percent(last,kr)},
  us:{prior:sun,percent:percent(extra,us)},usMinusKr:us-kr,usWithKrBaseline:percent(last,us),
  sameBaselineDirection:percent(last,us)<0&&percent(last,kr)<0,
  sameHighLow:+b[3]===28234.5&&+b[4]===27862.25,archiveEqualsEither:[kr,us].includes(+b[2]),
  officialClose:null,trackerMatch:null};
}
export async function review220(pub,fred,cache,archive){
 const b=await review218(pub,fred,cache,archive);
 assert.deepEqual(b,json('docs','phase15-b218-review-20261229.json'));
 const {indicators,slots,accepted,decisions,needsBoth,sameEditionDisplay,criteria,yahoo}=b;
 const work=dailyReviewWorklist();assert.equal(new Set(work.map(r=>r.id)).size,indicators);
 const tasks=reviewQueue().tasks;
 const checks=tasks.map(({item,criterion,next})=>{
  const key=item+'@'+criterion;
  assert.ok(Object.values(b.groups).flat().includes(key));
  const focus=({wti:'WTI-previous-session',nasdaq100_futures:'NQ-previous-session',
    inventory:'supplier-scope',cdx_hy:'contract-vs-return',nasdaq100_growth_margin:'CY2027-margin',
    vix:'revision-vs-receipt'})[item]||'B217';
  return {key,focus,next};
 });
 assert.equal(new Set(checks.map(t=>t.key)).size,26);
 assert.equal(checks.filter(t=>t.next.startsWith('tracker')).length,needsBoth);
 const stock=supplierReports.filter(r=>/\/(RP260729YF|RP260909GQ)$/.test(r.url));
 assert.equal(stock.length,2);assert.deepEqual(quantitySeries(supplierReports),[]);
 return {batch:'B220',asOf:b.asOf,offline:true,liveAccountReads:0,writes:0,trackerCompared:false,
  indicators,slots,accepted,decisions,criteria,needsBoth,sameEditionDisplay,yahoo,wti:wti(pub),nq:nq(cache),
  stock,quantity:null,forecastMargin:null,cdxIndexClose:null,checks};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await review220(...process.argv.slice(2)),null,2));
