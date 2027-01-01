import {periodDates} from './phase25-period-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {trackerDefinitions,weigh,weightedMedian} from '../src/phase25/tracker-model.mjs';
import {forecast} from '../src/analysis/phase25-market-forecast.mjs';

const date=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
const matches=Array.from({length:20},(_,i)=>({end:date(i+1)}));
function sample(){
 const dates=Array.from({length:30},(_,i)=>date(i));
 return new Map(trackerDefinitions.map(d=>[d.id,{...d,alternativeDefinition:null,modelEligible:true,status:'정상',maxAgeDays:10,estimated:false,
  rows:periodDates(d.cadence,dates).map((date,i)=>({date,availableOn:date,source:d.id==='usdkrw'?'Federal Reserve H.10 DEXKOUS':'fixture',
   value:d.kind==='multi'?{growth:i,margin:i}:d.kind==='range'?{lower:i,upper:i+1}:i}))}]));
}
test('all 47 eligible fixture series can participate, with no gold or duplicated ids',()=>{
 const result=weigh(sample(),matches,date(26));
 assert.equal(new Set(result.used.map(v=>v.id)).size,47);
 assert.ok(result.used.every(v=>v.id!=='gold'));
 assert.ok(result.weights.every(w=>w===1.5));
});
test('ineligible sources, gaps, future editions and alternatives cannot tilt weights',()=>{
 const items=sample();
 items.get('sofr').modelEligible=false;
 items.get('btc').alternativeDefinition='other';
 items.get('us10y').rows[26].breakBefore=true;
 items.get('vix').private=true;
 items.get('tga').rows.forEach(r=>r.availableOn=date(40));
 const result=weigh(items,matches,date(26));
 assert.deepEqual(result.excluded.map(v=>v.id).sort(),['btc','sofr','tga','us10y','vix']);
 assert.equal(weightedMedian([1,3],[1,1]),2);
 assert.equal(weightedMedian([1,3],[1,1.5]),3);
});
test('a missing tracker model never silently records the baseline',()=>{
 const rows=Array.from({length:1250},(_,i)=>({date:date(i),close:100+i/100}));
 assert.equal(forecast(rows).estimates.length,10);
 assert.equal(forecast(rows,'tracker').estimates.length,0);
});
import {publishedOutlooks} from '../src/phase25/outlooks.mjs';
import {comparable} from '../src/phase25/14.mjs';
import {validate} from '../src/phase25/library.mjs';
test('14 summary revisions retain both dates and cannot become a trading-day target',()=>{
 const [a,b]=publishedOutlooks;
 assert.equal(b.level-a.level,400);
 assert.equal(a.date,'2026-04-24');assert.equal(a.published,'2026-04-29');
 assert.ok(comparable(a,b)&&!comparable(a,{...b,precision:undefined}));
 assert.ok(publishedOutlooks.every(o=>!o.modelEligible&&new URL(o.url).hostname==='www.goldmansachs.com'));
});
test('13 refuses executable and credential-bearing links',()=>{
 const entry={title:'A',date:'2026-01-01',kind:'target',body:'B',source:'C',level:100,index:'SPX',target:'2026-12-31'};
 for(const url of ['javascript:alert(1)','https://u:p@example.org','https://example.org/?key=x'])
  assert.throws(()=>validate({...entry,url}));
 assert.equal(validate({...entry,url:'https://example.org/report'}).url,'https://example.org/report');
});
import {sharing} from '../src/phase25/sharing.mjs';
test('13 explicit selection excludes private fields and rechecks identity',async()=>{
 const a='10000000-0000-0000-0000-000000000001',b='10000000-0000-0000-0000-000000000002';
 let id=a;
 const writes=[];
 const client={auth:{getUser:async()=>({data:{user:{id}}})},
  from:()=>({insert:async rows=>{writes.push(...rows);return {error:null};}})};
 const api=await sharing(client);
 const items=['keep private','selected'].map(title=>({title,date:'2026-01-01',kind:'study',body:'text',source:'test',notes:'private'}));
 await assert.rejects(api.publish(b,items,new Set()));
 await assert.rejects(api.publish(a,items,new Set([1])));
 await api.publish(b,items,new Set([1]));
 assert.equal(writes.length,1);assert.equal(writes[0].payload.title,'selected');
 assert.ok(!JSON.stringify(writes).includes('private'));
 id=b;
 await assert.rejects(api.publish(b,items,new Set([0])),/계정 변경/);
 assert.equal(writes.length,1);
});
import {accountBalances} from '../src/phase25/holdings.mjs';
test('10 reads only own ledger, isolates accounts, excludes later transactions and rejects login changes',async()=>{
 const id='10000000-0000-0000-0000-000000000001';
 const storage={getItem:()=>null};
 const payload={version:1,accounts:[{id:'a',name:'A'},{id:'b',name:'B'}],entries:[
  {id:'e1',accountId:'a',date:'2026-01-01',type:'DEPOSIT',amount:100,currency:'USD'},
  {id:'e2',accountId:'b',date:'2026-01-01',type:'OPEN',qty:5,price:55,symbol:'TQQQ',currency:'USD'},
  {id:'e3',accountId:'a',date:'2026-01-03',type:'DEPOSIT',amount:200,currency:'USD'}
 ]};
 const query={select(){return this;},eq(k,v){assert.equal(k,'user_id');assert.equal(v,id);return this;},
  async maybeSingle(){return {data:{payload,updated_at:'2026-01-04T00:00:00Z'}};}};
 const client={from:()=>query,auth:{getUser:async()=>({data:{user:{id}}})}};
 const {balances}=await accountBalances(client,storage,'2026-01-02');
 assert.deepEqual(balances.map(b=>[b.usd,b.shares.TQQQ]),[[100,0],[0,5]]);
 let reads=0;
 client.auth.getUser=async()=>({data:{user:{id:reads++?'other':id}}});
 await assert.rejects(accountBalances(client,storage,'2026-01-02'),/계정 확인 실패/);
});
import {monitor} from '../src/phase25/monitor.mjs';
test('08 rechecks once per interval in a visible tab with rules and never overlaps',async()=>{
 let time=0,calls=0,enabled=true;
 const view={hidden:false};
 const timer=monitor(async()=>{calls++;},()=>enabled,view,{now:()=>time},100);
 timer.started();time=99;await timer.check();assert.equal(calls,0);
 time=101;view.hidden=true;await timer.check();assert.equal(calls,0);
 view.hidden=false;await Promise.all([timer.check(),timer.check()]);assert.equal(calls,1);
 time=202;enabled=false;await timer.check();assert.equal(calls,1);
});

test('all tracker versions reject restricted rows, ambiguous times and inverted rate bands',()=>{
 const items=sample();
 const row=id=>items.get(id).rows.at(-1);
 row('sofr').historicalPointInTimeEligible=false;
 row('fed_assets').verifiedAvailableAt=date(29)+'T23:30:00-05:00';
 row('us2y').verifiedAvailableAt=date(29)+'T12:00:00';
 row('fed_target_range').value={lower:5,upper:4};
 row('m2').source=' ';
 row('cpi_core').provisional=true;
 row('ppi_core').state='revision';
 row('pce_core').forecast=true;
 for(const balanced of [false,true]){
  const result=weigh(items,matches,date(29),balanced);
  for(const id of ['sofr','fed_assets','us2y','fed_target_range','m2','cpi_core','ppi_core','pce_core'])
   assert.ok(result.excluded.some(r=>r.id===id),id);
 }
});

import {stagePlan} from '../src/phase25/trade-alerts.mjs';
test('stage plan preserves order at first crossings and skips paused rules',()=>{
 const buy={type:'price',limit:90,pct:30,buy:true};
 const actions=stagePlan([buy,{...buy,paused:true},{...buy,type:'index',limit:950}],
  [100,90,85],[1000,920,900]);
 assert.deepEqual(actions.map(a=>[a.day,a.stage]),[[1,1],[1,3]]);
});
test('an uploaded year-end outlook compares only at the same precision',()=>{
 const r=validate({title:'note',source:'fixture',date:'2026-04-01',kind:'target',index:'SPX',
  body:'test',level:7300,target:'2026년 말',precision:'year-end'});
 assert.ok(comparable(r,publishedOutlooks[0]));
 assert.ok(!comparable(r,{...r,target:'2026-12-31',precision:undefined}));
});

import {shareUpload} from '../src/phase25/sharing.mjs';
test('13 shares new news and outlooks with members, excluding private uploads, research and unrelated inbox rows',async()=>{
 const a='10000000-0000-0000-0000-000000000001',b='10000000-0000-0000-0000-000000000002';
 const writes=[];
 const client={auth:{getUser:async()=>({data:{user:{id:b}}})},from:()=>({
  insert:async rows=>{writes.push(...rows);return {error:null};},
  select:()=>({order:async()=>({data:[
   ...writes.map(r=>({...r,owner_id:a})),
   {...writes[0],owner_id:a,audience:'direct',recipient_id:a},
   {...writes[0],owner_id:a,payload:{...writes[0].payload,kind:'study'}}
  ]})})
 })};
 const news={title:'N',date:'2026-01-01',kind:'news',body:'B',source:'S'};
 const study={...news,kind:'study'};
 const target={...news,kind:'target',index:'NDX',target:'2027년 말',precision:'year-end',level:32000};
 for(const item of [news,target]){
  assert.equal(await shareUpload(null,item,true),false);
  assert.equal(await shareUpload(client,item,false),true);
 }
 assert.equal(await shareUpload(null,study,false),false);
 const api=await sharing(client);
 await assert.rejects(api.publishMembers([news,study]));
 assert.deepEqual(writes.map(r=>[r.audience,r.recipient_id]),[['members',null],['members',null]]);
 assert.deepEqual((await api.list()).map(r=>r.payload),[news,target]);
});

import {uploads,uploadMode} from '../src/phase25/uploads.mjs';
test('archive pins account, fails on quota errors and keeps personal material off both share paths',async()=>{
 const a='10000000-0000-0000-0000-000000000001',b='10000000-0000-0000-0000-000000000002';
 let id=a;
 const item={kind:'news',personal:true,title:'A',body:'private',source:'B',date:'2026-01-01'};
 const client={auth:{getUser:async()=>({data:{user:{id}}})},rpc:async()=>({error:{message:'quota'}})};
 const api=await uploads(client),shares=await sharing(client);
 assert.equal(uploadMode('news',false,true),'personal');
 assert.equal(uploadMode('target',false,false),'members');
 assert.equal(uploadMode('study',false,false),'selected');
 assert.equal(uploadMode('news',true,false),'selected');
 await assert.rejects(api.save([item],'personal'),/보관 확인/);
 await assert.rejects(shares.publishMembers([item]),/전체 공유/);
 await assert.rejects(shares.publish(b,[item],new Set([0])),/수신 계정/);
 id=b;
 await assert.rejects(api.page(0),/계정 변경/);
 await assert.rejects(api.save([item],'personal'),/계정 변경/);
});

test('all 47 routes respect zoned publication times independently of availability fields',()=>{
 const items=sample();
 for(const row of items.get("usdkrw").rows)row.source="Federal Reserve H.10 DEXKOUS";
 const setTime=(item,time)=>{
  const row=item.rows.findLast(r=>r.date<=date(26));
  row.publishedAt=row.date+time;
 };
 for(const item of items.values())setTime(item,'T20:15:00-05:00');
 assert.equal(weigh(items,matches,date(26),true).used.length,0);
 for(const item of items.values())setTime(item,'T18:15:00-05:00');
 assert.equal(weigh(items,matches,date(26),true).used.length,47);
 items.get('sofr').rows[26].publishedAt=date(26)+'T18:15:00';
 assert.equal(weigh(items,matches,date(26),true).used.length,46);
});

test('owner backups and mixed JSON stay private even before validation removes flags',async()=>{
 const {readBundle,ownerBackup}=await import('../src/phase25/uploads.mjs');
 const item={kind:'news',title:'A',body:'private',source:'B',date:'2026-01-01'};
 const backup=readBundle(ownerBackup(item));
 assert.equal(backup.mode,'personal');
 assert.deepEqual(backup.entries,[{...item,personal:true}]);
 const packet=items=>JSON.stringify({format:'InvestLab-25',items});
 assert.equal(readBundle(packet([item])).mode,'selected');
 assert.equal(readBundle(packet([item,...backup.entries])).mode,'personal');
 const id='10000000-0000-0000-0000-000000000001';
 let calls=0;
 const api=await uploads({auth:{getUser:async()=>({data:{user:{id}}})},rpc:async()=>{calls++;return {data:1};}});
 for(const mode of ['selected','members'])await assert.rejects(api.save(backup.entries,mode),/개인용/);
 assert.equal(calls,0);
 assert.equal(await api.save(backup.entries,backup.mode),1);
});
