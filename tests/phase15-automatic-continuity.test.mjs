import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {H41_BASIS_REFERENCE as reference} from '../src/market/phase15-h41-basis-reference.mjs';
import {baselineKey,WEEKLY,weeklyUrl,weekDue,parseWeekly,decodeWeek,weeklySummaries} from '../src/market/phase15-account-weekly.mjs';
import {collect,collectWeekly,privateSql} from '../scripts/phase15-account-collect.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {readReleases,observationGroups} from '../src/market/phase15-account-history.mjs';
import {checkAcceptanceSession} from '../tools/phase15-acceptance-session.mjs';
import {priorityBatch} from '../tools/phase15-priority-batch.mjs';
import {loadCurrentReviewPlan} from '../tools/phase15-review-plan.mjs';
const now=new Date('2027-01-01T00:00:00.000Z');
const seen=Object.keys(WEEKLY).map(baselineKey);
// Only the public B192 overlap is real. Test-only subsequent rows cannot be exported by these tests.
function load(symbol,end,delta,value=100){
 const {average:v,averageWeeklyChange:d}=reference.rows[WEEKLY[symbol].id];
 const text='observation_date,'+symbol+'\n2026-12-16,'+(v-d)+'\n2026-12-23,'+v+'\n2026-12-30,'+value+'\n';
 return {url:weeklyUrl(symbol,end,delta),body:Buffer.from(text),retrievedAt:now.toISOString()};
}
test('weekly release check does not request files on an idle day and catches up on every missed Wednesday',async()=>{
 const result=await collectWeekly({now:new Date('2026-12-30T13:00:00Z'),seen,load:()=>assert.fail()});
 assert.ok(result.audit.every(a=>a.status==='not-due'));
 const first=await collectWeekly({now,seen,load});
 assert.equal(first.documents.length,2);
 const after=[...seen,...first.documents.map(d=>d.document_key)];
 const done=await collectWeekly({now,seen:after,load});
 assert.equal(done.documents.length,0);assert.ok(done.audit.every(a=>a.status==='not-due'));
 assert.ok(weekDue('WRESBAL',new Set(after),'2027-01-07'));
 const missing=new Set([seen[0],after[2].replace('20261230','20270106')]);
 assert.ok(weekDue('WRESBAL',missing,'2027-01-07'));
 const pair=privateSql(first.documents);
 assert.match(pair.append,/on conflict do nothing/);assert.match(pair.verify,/as verified/);
 assert.throws(()=>privateSql([{...first.documents[0],payload:{...first.documents[0].payload,symbol:'WTREGEN'}}]));
});
test('weekly source, series, anchor and actual week checks isolate a corrupt feed',async()=>{
 const end='2027-01-01',source=load('WRESBAL',end,true);
 for(const b of [source.body.toString().replace('WRESBAL','WTREGEN'),source.body.toString().replace('2026-12-30','2026-12-31'),source.body.toString().replace(/2026-12-16,\d+/,'2026-12-16,1')]){
  await assert.rejects(parseWeekly('WRESBAL',{...source,body:Buffer.from(b)},end,true));
 }
 const {documents,audit}=await collectWeekly({now,seen,load:(k,...args)=>k==='WTREGEN'?source:load(k,...args)});
 assert.equal(documents.length,1);assert.ok(audit.some(a=>a.feed==='WTREGEN'&&a.status==='retry'));
 const doc={...documents[0],revision:1};
 await decodeWeek(doc,+now);
 await assert.rejects(decodeWeek(doc,+now-1));
 await assert.rejects(decodeWeek({...doc,revision:2},+now));
 await assert.rejects(decodeWeek({...doc,payload:{...doc.payload,rows:[['2026-12-30',2]]}},+now));
});
test('weekly unchanged delta must still carry a canonical current retrieval coordinate',async()=>{
 const end='2027-01-01',source=load('WRESBAL',end,true);
 source.body=Buffer.from(source.body.toString().replace(/2026-12-30,\d+\n/,''));
 const good=await parseWeekly('WRESBAL',source,end,true);
 assert.equal(good.latest,'2026-12-23');assert.equal(good.documents.length,0);
 for(const retrievedAt of [null,'bad','2027-01-01','2026-12-31T23:59:59.000Z']){
  await assert.rejects(parseWeekly('WRESBAL',{...source,retrievedAt},end,true));
 }
});
test('different weekly editions cannot alter the stock series or bridge a disputed observation',()=>{
 const packet={symbol:'WRESBAL',url:weeklyUrl('WRESBAL','2027-01-01'),rows:[['2026-12-16',1],['2026-12-23',2],['2026-12-30',3]]};
 const result=weeklySummaries([packet,{...packet,rows:[['2026-12-23',22]]}]);
 assert.equal(result.length,1);assert.match(result[0].series,/정정/);
 assert.deepEqual(observationGroups(result)[0].map(r=>r.value),[1,3]);
 assert.equal(result[0].published,null);
});
test('daily VIX peer outage cannot downgrade an already matched close or duplicate it',async()=>{
 const inputs={vix:'DATE,OPEN,HIGH,LOW,CLOSE\n12/28/2026,10,12,9,11\n',vixfred:'observation_date,VIXCLS\n2026-12-28,11\n'};
 const cfg={now,feeds:['vix'],load:async(k,end)=>({body:Buffer.from(inputs[k]),url:dailyUrl(k,end),retrievedAt:now.toISOString()})};
 const saved=await collect(cfg);assert.equal(saved.documents[0].payload.state,'matched');
 inputs.vixfred='bad';
 const retry=await collect({...cfg,seen:saved.documents});assert.equal(retry.documents.length,0);
 assert.equal(retry.audit.find(r=>r.feed==='vixfred').status,'retry');
});
test('restore retries one transient page with the same cursor, fails closed on user change and isolates malformed rows',async()=>{
 const {documents}=await collectWeekly({now,seen,load});
 const docs=documents.map(d=>({...d,user_id:'owner',module:'research_reference',revision:1}));
 let calls=0,bad=0;
 const client={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(){return {
  select(){return this},eq(){return this},like(_,p){this.p=p;return this},order(){return this},
  range(){if(this.p!=='p15week%')return {data:[],count:0};if(++calls===1)return {status:503,error:{}};
   return {data:[docs[0],{...docs[1],revision:3}],count:2}}
 }}};
 const list=await readReleases(client,()=>true,{now:+now,onInvalid:()=>bad++});
 assert.equal(calls,2);assert.equal(bad,1);assert.equal(list.length,1);
 docs[0].user_id='other';await assert.rejects(readReleases(client,()=>true,{now:+now}));
});
test('NDX changed source attribution is distinguishable from malformed prices and leaks no rows',()=>{
 const input={_canonical:'https://dollarliquidity.com/api/series/ndx-forward-pe',_terms:'https://dollarliquidity.com/en/license',_attribution:'Dollar Liquidity (dollarliquidity.com)',
 data:[{date:'2026-12-28',value:20}],meta:{lastAvailableDate:'2026-12-28'}};
 const run=notice=>{
  const dir=mkdtempSync(join(tmpdir(),'il-pe-')),file=join(dir,'source.json');
  try{
   writeFileSync(file,JSON.stringify({...input,_license:notice}));
   return spawnSync('python3',['scripts/parse-phase15-official-response.py','dollarliquidity-ndx-pe',file,'2026-12-27','2026-12-28'],{encoding:'utf8'});
  }finally{rmSync(dir,{recursive:true,force:true})}
 };
 assert.equal(run('CC BY 4.0').status,0);
 const changed=run('Individual quotes with attribution. Application requires a licence.');
 assert.equal(changed.status,2);assert.match(changed.stderr,/NDX_SOURCE_NOTICE_CHANGED/);assert.equal(changed.stdout,'');
});
test('offline findings cover each prior coordinate once without producing an acceptance session',()=>{
 const result=JSON.parse(readFileSync('docs/phase15-b199-offline-evidence-20261229.json','utf8'));
 const prior=JSON.parse(readFileSync('docs/phase15-b192-live-acceptance-20261229.json','utf8'));
 const key=c=>c.itemId+'@'+c.criterion;
 const past=new Map(prior.cells.map(c=>[key(c),c.decision]));
 assert.equal(new Set(result.cells.map(key)).size,354);assert.equal(result.cells.length,past.size);
 for(const c of result.cells){assert.equal(c.previous,past.get(key(c)));assert.ok(c.offline);assert.equal(c.decision,undefined)}
 assert.equal(result.formalResult,null);assert.equal(result.summary.interpretations,282);
 assert.throws(()=>checkAcceptanceSession(priorityBatch(loadCurrentReviewPlan()),result,prior.expectedSha));
 assert.equal(result.summary.publicContractReference.connected,11);
 assert.ok(result.cells.filter(c=>c.criterion==='update').length===59);
});
test('200-row boundary retries preserve the cursor, ownership checks and page uniqueness',async()=>{
 const archive=Array.from({length:201},(_,n)=>({user_id:'a',module:'research_reference',revision:1,
  document_key:'p15release20261228_'+String(999-n),payload:{format:'P15_RELEASE_1',file:'DJIA.csv',id:'dow',series:'test',kind:'관측',unit:'pt',asOf:'2026-12-28',published:'2026-12-28',url:'https://example.org',value:n}}));
 const cursors=[];let deny=false;
 const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from(){return {
  select(){return this},eq(){return this},like(_,prefix){this.prefix=prefix;return this},order(){return this},
  lt(_,key){this.before=key;return this},range(){
   if(this.prefix!=='p15release%')return {data:[],count:0};
   cursors.push(this.before);
   if(deny)return {error:{},status:401};
   if(!this.before)return {data:archive.slice(0,200),count:archive.length};
   if(cursors.length===2)return {error:{},status:502};
   return {data:archive.slice(200),count:1};
  }
 }}};
 const out=await readReleases(client,()=>true,{now:+now});
 assert.equal(out.length,201);
 assert.deepEqual(cursors,[undefined,archive[199].document_key,archive[199].document_key]);
 deny=true;await assert.rejects(readReleases(client,()=>true,{now:+now}));assert.equal(cursors.length,4);
});
test('a verified peer date warns about a later close without manufacturing a missing value',async()=>{
 const cfg={now,feeds:['vix'],seen,load:async(k,end)=>({url:dailyUrl(k,end),retrievedAt:now.toISOString(),
  body:Buffer.from(k==='vix'?'DATE,OPEN,HIGH,LOW,CLOSE\n12/28/2026,10,12,9,11\n':'observation_date,VIXCLS\n2026-12-24,10\n')})};
 const {audit,documents}=await collect(cfg);
 assert.equal(audit.find(x=>x.feed==='vixfred').lastMissing,'2026-12-28');
 assert.equal(documents.length,1);assert.equal(documents[0].payload.state,'single');
 await assert.rejects(collect({...cfg,seen:['unrelated']}),/invalid-checkpoint/);
});
