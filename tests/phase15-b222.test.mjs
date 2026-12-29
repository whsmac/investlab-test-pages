// Synthetic account rows, synthetic daily files and a phase-one calendar fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import {collect,indexFiles} from '../scripts/phase15-account-collect.mjs';
import {dailyUrl,DAILY} from '../src/market/phase15-account-daily.mjs';
import {readReleases,HistoryTransportError} from '../src/market/phase15-account-history.mjs';
import {readAccountBundle} from '../src/market/phase15-account-restore.mjs';
import {overviewModel} from '../src/market/phase15-overview-model.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {supplierReports} from '../src/market/phase15-source-brief.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
const dec=d=>'2026-12-'+String(d).padStart(2,'0'),jan='2027-01-04';
const dates=Array.from({length:31},(_,i)=>dec(i+1)).filter(d=>![0,6].includes(new Date(d).getUTCDay())&&d!==dec(25));
const now=new Date(jan+'T22:31:00Z');
function calendar(days){
 const observations=['SPX','NDX'].flatMap(ticker=>days.map(date=>({date,ticker,
  source_symbol:ticker==='SPX'?'^GSPC':'^NDX',unit:'index_points',currency:'USD',price_basis:'index_close',close:'5000'})));
 return {mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,row_count:observations.length,observations};
}
const csv=(feed,days,delta=0)=>feed==='trader'?
 ['"Date","N100","Financial100","Composite","Composite_Hi","Composite_Low",'+Array(17).fill('"x"').join(','),
 ...days.map(day=>{const [y,m,d]=day.split('-');return [m+'/'+d+'/'+y+' 0:00:00',1,1,100+Number(d),200,10,...Array(17).fill(1)].join(',')})].join('\n'):
 ['observation_date,'+DAILY[feed].symbol,...days.map(d=>d+','+(100+delta+Number(d.slice(-2))))].join('\n');
const run=async(days,feed='trader',seen=[],benchmarks=null,delta=0)=>{
 const calls=[];
 const r=await collect({now,feeds:[feed],seen,benchmarks,load:async(k,end,_,start)=>{
  calls.push(end);return {url:dailyUrl(k,end,start),retrievedAt:now.toISOString(),
   body:Buffer.from(csv(k,days.filter(d=>k!=='trader'||d.slice(0,4)===end.slice(0,4)),delta))};
 }});
 return {...r,calls};
};
const db=docs=>({auth:{getUser:async()=>({data:{user:{id:'fixture'}}})},from:()=>({
 select(){return this},eq(){return this},order(){return this},like(_,p){this.prefix=p.slice(0,-1);return this},
 range(){const data=docs.filter(d=>d.document_key.startsWith(this.prefix)).map(d=>({...d,module:'research_reference',user_id:'fixture',revision:1}));return {count:data.length,data};}
})});
const restored=docs=>readReleases(db(docs),()=>true,{now:+now});
const item=(id='nasdaq',rows=[])=>({...byId.get(id),rows});
const days=[...dates.filter(d=>d>dec(22)),jan],bench=calendar([...dates,jan]);
test('an archived year is requested only for an uncovered session, never to fill a value from SPX',async()=>{
 const first=await run(days.filter(d=>d!==dec(23)),'trader',[],bench);
 assert.deepEqual(first.calls,[dec(31),jan]);
 assert.equal(first.audit.find(r=>r.firstMissing)?.firstMissing,dec(23));
 const retry=await run(days,'trader',first.documents,bench);
 assert.deepEqual(retry.calls,[dec(31)]);
 assert.deepEqual(retry.documents.map(r=>[r.payload.asOf,r.payload.value]),[[dec(23),123]]);
 const complete=[...first.documents,...retry.documents];
 assert.deepEqual((await run(days,'trader',complete,bench)).calls,[]);
 assert.deepEqual((await run(days,'trader',complete.filter(r=>r.payload.asOf!==jan),bench)).calls,[jan]);
 assert.deepEqual((await run(days,'trader',complete,{})).calls,[dec(31),jan]);
});
test('truncated calendars, peer-only gaps and missing final weekday leave the annual download open',()=>{
 const keys=days.map(d=>'p15obs_trader_'+d.replaceAll('-','')+'_'+'1'.repeat(24));
 const plan=(seen,calendar)=>indexFiles('trader',jan,seen,calendar).requests;
 assert.deepEqual(plan(keys,days.slice(-2)),[dec(31)]);
 assert.deepEqual(plan(keys,days.filter(d=>d!==dec(31))),[dec(31)]);
 const gap=days.filter(d=>d!==dec(29)),other=keys.filter(k=>!k.includes('20261229'));
 assert.deepEqual(plan([...other,'p15obs_comp_20261229_'+'b'.repeat(24)],gap),[dec(31)]);
});
test('GIW COMP and SOX require their own keys and dispatch only their own fixed workbook',async()=>{
 const keys=days.filter(d=>d>dec(28)).map(d=>'p15obs_giwcomp_'+d.replaceAll('-','')+'_'+'a'.repeat(24));
 const calls=[];
 const result=await collect({now,feeds:['giwcomp','giwsox'],seen:keys,benchmarks:bench,load:async(k,end)=>{
  calls.push([k,end]);throw Error('fixture-stop');
 }});
 assert.deepEqual(calls,[['giwsox',jan]]);
 assert.equal(result.audit.find(r=>r.feed==='giwcomp').status,'covered-or-preclose');
 assert.deepEqual(indexFiles('giwcomp',jan,keys.slice(1),days).requests,[jan]);
});
test('authenticated daily rows remain readable when the archive times out and are not read twice',async()=>{
 const {documents}=await run([dec(29),dec(30)],'comp');
 const untrusted=documents.map(d=>d.payload);
 assert.equal(overviewModel(item(),'1d',[],untrusted).view.latest,null);
 let calls=0;
 const client=db(documents);
 const extra=async(...args)=>{calls++;return readReleases(args[0],args[1],{...args[2],now:+now})};
 const first=await readAccountBundle(client,()=>true,{history:async()=>{throw new HistoryTransportError()},extra});
 assert.deepEqual(first.unavailable,['history']);
 const model=overviewModel(item(),'1d',[],first.rows);
 assert.equal(model.reference,true);assert.equal(model.view.latest.value,130);
 assert.match(model.source,/계정 후속 관측만/);assert.equal(model.view.baseline,dec(29));
 const again=await readAccountBundle(client,()=>true,{resume:first,history:async()=>['fixture'],extra});
 assert.equal(calls,1);
 const base={key:'fred-nasdaq',proof:'exact-receipt',rows:[{date:dec(24),value:120}]};
 const joined=overviewModel(item(),'1m',[base],again.rows);
 assert.deepEqual(joined.points.map(r=>r.value),[120,129,130]);assert.doesNotMatch(joined.source,/후속 관측만/);
});
test('conflicting observations cannot bridge a change or replace a later primary value',async()=>{
 const a=await run([dec(28),dec(29),dec(30)],'comp'),b=await run([dec(29)],'comp',[],null,2);
 const rows=await restored([...a.documents,...b.documents]);
 const view=overviewModel(item(),'1d',[],rows).view;
 assert.deepEqual(view.points.map(r=>r.date),[dec(28),dec(30)]);
 assert.equal(view.change,null);assert.equal(view.points.at(-1).breakBefore,true);
 const primary=item('nasdaq',[{date:jan,value:1}]);
 assert.equal(overviewModel(primary,'1d',[],rows).view.latest.value,1);
 assert.equal(overviewModel(item('sox'),'1d',[],rows).view.latest,null);
});
test('sibling dates expose a hole without borrowing their values, later receipt rejoins the curve',async()=>{
 const a=await run([dec(28),dec(30)],'comp'),b=await run([dec(29),jan]);
 const merged=[...a.documents,...b.documents.filter(r=>r.payload.asOf!==jan)];
 const model=async d=>overviewModel(item(),'1d',[],await restored(d));
 const partial=await model(merged);
 assert.equal(partial.view.change,null);assert.equal(partial.points.length,2);
 const back=await run([dec(29)],'comp',[],null,5);
 assert.equal((await model([...merged,...back.documents])).points[0].value,134);
});
test('industry inventory commentary does not create a quarter-end quantity',()=>{
 const reports=supplierReports.filter(r=>/13092.html$|RP260429UK$/.test(r.url));
 assert.equal(reports.length,2);
 assert.deepEqual(quantitySeries(reports),[]);
 assert.ok(reports.every(r=>r.asOf===null&&r.kind==='보고'));
});
import {dailyPlan} from '../scripts/phase15-account-proof.mjs';
const flow=async(values,seen=[])=>{
 let cum=0;
 const data=[{date:'2024-01-11',flow:1,cum:++cum},...values.map((flow,i)=>({date:dec(28+i),flow,cum:cum+=flow}))];
 const latest={...data.at(-1),cum_total:cum};
 const body=Buffer.from(JSON.stringify({success:true,asset:'BTC',unit:'million_usd',days:data.length,count:data.length,data,latest}));
 return collect({now,feeds:['btc'],seen,load:async(k,d)=>({url:dailyUrl(k,d),retrievedAt:now.toISOString(),body})});
};
test('unsettled ETF zero tail cannot become a receipt, later nonzero evidence releases interior dates once',async()=>{
 const one=await flow([-2,0,0]);
 assert.equal(one.audit[0].status,'unconfirmed-zero-retry');
 assert.deepEqual(one.audit[0].pendingDates,[dec(29),dec(30)]);
 assert.equal(one.audit[0].confirmedThrough,dec(28));
 assert.deepEqual(dailyPlan(one.documents,[]).batches[0].items.map(x=>x.last),[dec(28)]);
 const two=await flow([-2,0,3],one.documents);
 assert.deepEqual(two.documents.map(d=>d.payload.value),[0,3]);
 const all=one.documents.concat(two.documents);
 assert.equal((await flow([-2,0,3],all)).documents.length,0);
 const older=await restored(all.slice(0,2));
 assert.deepEqual(older.map(r=>r.asOf),[dec(28)]);
 assert.deepEqual((await restored(all)).map(r=>r.value),[3,0,-2]);
 const both=all.concat((await flow([-2,0,4],all)).documents);
 const conflict=await restored(both);
 assert.equal(conflict.filter(r=>r.state==='revision').length,2);
 assert.equal(conflict.some(r=>r.asOf===dec(29)),false);
});
test('partial account rows cannot displace a pinned independent history or supply a different feed',async()=>{
 const a=await run([dec(29),dec(30)],'comp');
 const series=await restored(a.documents);
 const trader={key:'nasdaq-trader',proof:'exact-receipt',rows:[{date:dec(21),value:51},{date:dec(22),value:53}]};
 const m=overviewModel(item(),'1d',[trader],series);
 assert.deepEqual(m.points.map(r=>r.value),[51,53]);
 assert.equal(m.source,DAILY.trader.series);
 assert.equal(overviewModel(item('nasdaq',[{date:dec(21),value:11},{date:dec(22),value:12}]),'1d',[],series).reference,false);
});
