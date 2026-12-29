import test from 'node:test';
import assert from 'node:assert/strict';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {yahooDisplay} from '../src/market/phase15-yahoo-vix.mjs';
const now=new Date('2026-12-29T22:30:00Z'),date='2026-12-29',base='2026-12-28';
const chart=(dates=[base,date],close=[15.430000305175781,17.11])=>({chart:{error:null,result:[{
 meta:{symbol:'^VIX',instrumentType:'INDEX',dataGranularity:'1d',exchangeTimezoneName:'America/Chicago',priceHint:2},
 timestamp:dates.map(d=>Date.parse(d+'T14:30Z')/1000),indicators:{quote:[{close}],adjclose:[{adjclose:[999,999]}]}}]}});
const bytes=x=>Buffer.from(JSON.stringify(x));
import {collect} from '../scripts/phase15-account-collect.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {readAccountBundle} from '../src/market/phase15-account-restore.mjs';
import {automaticHistory,publishedSpecs} from '../src/market/phase15-automatic-history.mjs';
import {historyChunk,compareLocalHistory,LOCAL_HISTORY_SPECS as specs} from '../src/market/phase15-local-history-compare.mjs';
import {cdxCheck,auditLedger} from '../tools/phase15-b209-review.mjs';
import {stamp} from '../tools/phase15-b208-review.mjs';
const next='2026-12-30',clock=new Date(+now+86400000);
const get=(seen=[],feeds=['yvix','vix'],calls=[],skip=false)=>collect({now:clock,feeds,seen,load:async(k,end,_,start)=>{
 calls.push([k,start,end]);
 if(k==='vixfred')throw Error('unavailable');
 const dates=[base,date,next].filter(d=>d>=start&&d<=end&&(!skip||d!==date));
 const body=k==='yvix'?bytes(chart(dates,dates.map(d=>d===date?17.11:d===next?18:15.43))):
 k==='nq'?Buffer.from('Date,Open,Close,High,Low,Volume,Adj Close\n2026-12-24,10,11,12,10,100,11\n'):
 Buffer.from('DATE,OPEN,HIGH,LOW,CLOSE\n12/28/2026,15,16,14,15.43\n12/29/2026,16,18,15,17.12\n12/30/2026,17,19,16,18\n');
 return {url:dailyUrl(k,end,start),body,retrievedAt:clock.toISOString()};
}});
function client(docs,status=503){
 return {attempts:0,auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(){
 const parent=this;
 return {select(){return this},eq(){return this},order(){return this},like(_,p){this.p=p;return this},in(){return this},
  limit(){parent.attempts++;return {error:{status},status}},
  range(){const data=this.p==='p15obs%'?docs.map(d=>({...d,user_id:'owner',module:'research_reference',revision:1})):[];
   return {count:data.length,data};}
 }}};
}
const restore=docs=>readReleases(client(docs),()=>true,{now:+clock});
const compare=(rows,facts=[],files=[])=>compareLocalHistory(facts,files,automaticHistory(null,rows,specs,next)).groups;
test('Backfill only an interior Yahoo hole, skip known suffix, do not use Cboe level or bridge the chart',async()=>{
 const {documents}=await get();
 const seen=documents.filter(d=>d.payload.feed!=='yvix'||d.payload.asOf!==date);
 const display=docs=>restore(docs).then(r=>yahooDisplay({id:'vix'},r,+clock));
 assert.deepEqual((await display(seen)).rows.map(r=>r.date),[next]);
 const calls=[],r=await get(seen,['yvix'],calls);
 assert.equal(r.audit[0].backfill,true);
 assert.deepEqual(r.documents.map(d=>[d.payload.asOf,d.payload.value]),[[date,17.11]]);
 const all=seen.concat(r.documents);
 assert.deepEqual((await display(all)).rows.slice(-2).map(r=>r.value),[17.11,18]);
 assert.equal((await get(all,['yvix'],calls)).documents.length,0);
 assert.deepEqual(calls,[['yvix',base,date]]);
});
test('Unknown checkpoint on first gap does not strand an unrecoverable suffix',async()=>{
 const first=await get([],['yvix','vix'],[],true);
 assert.equal(first.audit.find(a=>a.feed==='yvix').firstMissing,date);
 assert.ok(!first.documents.some(d=>d.payload.feed==='yvix'));
 assert.deepEqual((await get(first.documents,['yvix'])).documents.map(d=>d.payload.asOf),[date,next]);
});
test('Only revalidated daily rows compare. Different provider, units, conflicts and forged chunks remain separate',async()=>{
 const rows=await restore((await get()).documents);
 const f={...publishedSpecs.yvix,asOf:date,values:[17.11]};
 const find=(r,t)=>compare(r,t).find(g=>g.key==='account-day-yvix');
 assert.equal(find(rows,[f,f]).counts.same,1);
 assert.equal(find(rows,[f,{...f,values:[18]}]).counts.conflict,1);
 assert.equal(find(rows,[{...f,unit:'USD'}]).counts.basisGap,1);
 assert.equal(compare(rows,[f]).find(g=>g.key==='account-day-vix').counts.basisGap,1);
 assert.equal(find(structuredClone(rows),[f]),undefined);
 assert.equal(compareLocalHistory([f],automaticHistory(null,rows,specs,next).chunks).sourceGroups,0);
});
test('Revision on the NQ boundary holds both an exact older file and the new quote',async()=>{
 const rows=await restore((await get([],['nq'])).documents);
 const s=specs['nq-b160'],asOf='2026-12-24';
 const older=historyChunk('nq-b160','exact-receipt',[{date:asOf,value:12,source:s.source,sourceUrl:s.url}]);
 const groups=compare(rows,[{...s,asOf,values:[12]}],[older]).filter(g=>g.id===s.id);
 assert.equal(groups.length,2);
 for(const g of groups){assert.equal(g.revisions,1);assert.equal(g.numericCompared,false);}
});
test('Base transport outage cannot hide later releases. Access errors and account changes fail closed',async()=>{
 const c=client((await get()).documents);
 const bundle=await readAccountBundle(c,()=>true,{extra:(c,current,opt)=>readReleases(c,current,{...opt,now:+clock})});
 assert.equal(c.attempts,2);assert.ok(bundle.rows.length);assert.deepEqual(bundle.unavailable,['history']);assert.deepEqual(bundle.files,[]);
 for(const status of [401,403]){
  const denied=client([],status);await assert.rejects(readAccountBundle(denied,()=>true));assert.equal(denied.attempts,1);
 }
 const swapped=client([]);let i=0;
 swapped.auth.getUser=async()=>({data:{user:{id:++i>2?'other':'owner'}}});
 await assert.rejects(readAccountBundle(swapped,()=>true,{extra:async()=>[]}));
 await assert.rejects(readAccountBundle(client([]),()=>true,{extra:async()=>{throw Error('offline')}}));
});
test('Series 47 versions have independent RED, annex, factor and clock requirements',()=>{
 const valuation='2026-12-24',zone='America/New_York';
 const a={family:'CDX.NA.HY',series:47,version:2,red:'2I65BRAK0',indexFactor:.99,currency:'USD',valuation,
  maturity:'2031-12-20',tenor:'5Y',source:'fixture',field:'index-close',unit:'price',side:'mid',zone,instant:stamp(valuation,zone),value:100};
 assert.equal(cdxCheck(a,a).equal,true);
 for(const patch of [{red:'2I65BRAI7'},{version:1,red:'2I65BRAI7',indexFactor:1},{indexFactor:1},{currency:'EUR'},{zone:'Europe/London'},{side:'unknown'}]){
  const bad={...a,...patch};assert.equal(cdxCheck(bad,bad).equal,null);
 }
 const v1={...a,red:'2I65BRAI7',version:1,indexFactor:1,valuation:'2026-12-21',instant:stamp('2026-12-21',zone)};
 assert.equal(cdxCheck(v1,v1).equal,true);
});
test('Every B192 failed coordinate is retained exactly once, with two same-edition display checks',()=>{
 const {decisions,work}=auditLedger();
 assert.deepEqual(decisions,{pass:75,blocked:253,fail:26});
 assert.equal(work.length,21);
 assert.deepEqual(work.filter(w=>w.next.startsWith('same-edition')).map(w=>w.itemId),['bank_reserves','tga']);
 assert.equal(work.filter(w=>w.next.startsWith('tracker')).flatMap(w=>w.criteria).length,24);
});
