// Reads saved source files only. No tracker/UI/database or scheduled-run status access.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {review214} from './phase15-b214-review.mjs';
import {reviewQueue} from './phase15-b210-review.mjs';
import {collectCredit,median} from '../scripts/phase15-credit-median.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
import {IRATES_CDX_KEYS} from '../src/market/phase15-irates-cdx-policy.mjs';
import {yahooDisplay} from '../src/market/phase15-yahoo-vix.mjs';
import {isoDay} from '../src/market/phase15-account-daily.mjs';
const read=(dir,f)=>readFileSync(join(dir,f),'utf8');
const json=(dir,f)=>JSON.parse(read(dir,f));
const hash=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');
const now=new Date('2026-12-29T06:20:00.000Z');
function csv(dir,name){
 const [header,...rows]=read(dir,name).trim().split(/\r?\n/);
 const map=new Map(rows.map(line=>line.split(',')).map(([date,...v])=>[date,v]));
 assert.equal(map.size,rows.length);
 return (d,col)=>{const i=header.split(',').indexOf(col);assert.ok(i>0&&map.get(d)?.[i-1]);return map.get(d)[i-1];};
}
function variants(archive,cache){
 const d='2026-12-24',end='2026-12-28',prior='2026-12-23';
 const early=csv(archive,'Yahoo_NQ_daily_20261224.csv'),late=csv(cache,'nq');
 const changed=['Open','High','Low','Close','Adj Close','Volume'].filter(k=>early(d,k)!==late(d,k));
 const views=['FearGreedFlow_daily_20261228.csv','FearGreedFlow_daily_20261229_postclose.csv','sentiment']
  .map((file,i)=>csv(i===2?cache:archive,file));
 const levels=views.map(f=>+f(end,'value'));
 assert.ok(views.every(f=>f(d,'value')===views[0](d,'value')));
 const delta=levels.map(v=>Math.round(v*10)-Math.round(+views[0](d,'value')*10));
 return {nq:{asOf:d,changed,closeDifference:+late(d,'Close')-early(d,'Close'),
   repeatedPriorVolume:late(d,'Volume')===late(prior,'Volume'),volumeChangeEvidenceOfSettlement:false,
   autoAccepted:false},sentiment:{asOf:end,editions:levels.length,distinct:new Set(levels).size,
   distinctRounded:new Set(levels.map(Math.round)).size,distinctRating:new Set(views.map(f=>f(end,'rating'))).size,
   moves:delta.map(n=>n/10),includedProvisional:false,autoAccepted:false}};
}
async function credit(cache){
 const raw=json(cache,'rates'),unsorted=Object.keys(raw).filter(isoDay);
 const orderBreaks=unsorted.filter((d,i)=>i>0&&d<unsorted[i-1]);
 const dates=unsorted.slice().sort(),checkpoints=[];
 for(const [feed,{family}] of Object.entries(IRATES_CDX_KEYS)){
  const receipts=CURATED_REPORT_RECEIPTS.filter(r=>r.id===feed);
  const history=receipts.find(r=>r.cdxHistory),screen=receipts.find(r=>r.last==='2026-12-24');
  let adjacent=0;
  const facts=dates.flatMap(d=>{
   const m=median(feed,raw[d],d);
   if(!m)return [];
   const group=raw[d].idx[family];
   if(Object.entries(group.levels).some(([exp,l])=>exp>m.maturity&&l.T>=4.3&&l.T<=5.6&&l.n>=5&&!l.bp))adjacent++;
   return [m];
  });
  const rows=facts.filter(m=>m.asOf>=history.first&&m.asOf<=history.last)
   .map(m=>[...m.row,m.maturity,m.prints,m.model]);
  const last=facts.find(m=>m.asOf===screen.last);
  assert.equal(hash(rows),history.rowsSha);assert.equal(hash([[last.asOf,String(Math.round(+last.row[1]))]]),screen.rowsSha);
  assert.equal(rows.length,history.count);
  checkpoints.push({feed,exactHistory:rows.length,roundedScreenMatch:true,screenDate:last.asOf,
   laterMaturityWithoutBp:adjacent,closeConfirmed:false});
 }
 let requests=0;
 const result=await collectCredit({now,load:async url=>{
  requests++;assert.equal(url,'https://irates.today/credit.html');
  return {url,body:Buffer.from('Series through 2026-12-24'),retrievedAt:now.toISOString()};
 }});
 assert.equal(requests,1);assert.equal(result.facts.length,0);
 assert.ok(result.audit.every(r=>r.status==='no-new-final'));
 return {orderBreaks,checkpoints,unchangedMarkerReplay:{fixtureRequests:requests,seriesRequests:0,candidates:0}};
}
export async function review217(pub,fred,cache,archive){
 const b=await review214(pub,fred,cache);
 assert.deepEqual(b,json('docs','phase15-b214-review-20261229.json'));
 const queue=reviewQueue().tasks;
 assert.equal(new Set(queue.map(t=>t.item+'@'+t.criterion)).size,26);
 const indicators=[...new Set(queue.map(t=>t.item))];
 const packets=indicators.map(item=>{
  const tasks=queue.filter(t=>t.item===item);
  assert.equal(new Set(tasks.map(t=>t.next)).size,1);
  return {item,next:tasks[0].next,checks:tasks.map(t=>({criterion:t.criterion,cause:t.cause}))};
 });
 const v=yahooDisplay({id:'vix'},[],+now);
 assert.equal(v.binding.symbol,'^VIX');assert.equal(v.collectedAt,null);
 const cboe=csv(cache,'vix');
 for(const {date,value} of v.rows){
  const [y,m,d]=date.split('-');assert.equal(+cboe(m+'/'+d+'/'+y,'CLOSE'),value);
 }
 return {batch:'B217',asOf:b.asOf,offline:true,liveAccountReads:0,writes:0,trackerCompared:false,
  indicators:b.indicators,slots:b.slots,decisions:b.decisions,accepted:b.accepted,reviewed:queue.length,
  distinctItems:indicators.length,needsBoth:b.needsBoth,sameEditionDisplay:b.sameEditionDisplay,
  yahoo:{symbol:v.binding.symbol,pairedCboeDays:v.rows.length,through:v.lastAsOf,scheduledRunVerified:false},
  cdx:await credit(cache),...variants(archive,cache),quantity:null,forecastMargin:null,packets};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await review217(...process.argv.slice(2)),null,2));
