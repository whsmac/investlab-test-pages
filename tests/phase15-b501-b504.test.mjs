import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {beginReviewStateStore,inspectLaneRetryCheckpoint} from '../scripts/phase15-review-state-store.mjs';
import {sharedResponseLoader} from '../scripts/phase15-shared-response.mjs';
import {guardedLoader,scheduledSourceGate} from '../scripts/phase15-source-gate.mjs';
import {reviewMemorySpot} from '../scripts/phase15-memory-spot-review.mjs';
import {reviewFinra} from '../scripts/phase15-finra-review.mjs';
import {reviewHbm} from '../scripts/phase15-account-collect.mjs';
import {MEMORY_SPOT} from '../src/market/phase15-memory-spot-reference.mjs';
import {FINRA_URL,FINRA_REFERENCE} from '../src/market/phase15-finra-reference.mjs';
import {hbmReport} from '../src/market/phase15-hbm-freshness.mjs';
const now=new Date('2026-12-29T19:05:00.000Z'),at='2026-12-29T19:00:00.000Z';
const hbm=hbmReport('2026-12-29');
const board=MEMORY_SPOT.groups.map(g=>'<h2>'+g.board+' Last Update: Dec.'+g.asOf.slice(8,10)+' 2026 '+g.asOf.slice(11,16)+' (GMT+8)</h2><table><tr><th>Session Average</th></tr>'+g.rows.map(([sku,p,c])=>'<tr><td>'+sku.replace(/ wafer$/,'')+'</td><td>'+[p+1,p-1,p+1,p-1,p].join('</td><td>')+'</td><td>'+c+' %</td></tr>').join('')+'</table>').join('');
const names=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const finra='<div>FINRA Statistics (shown in $ millions)</div><table><tr>'+["Month/Year","Debit Balances in Customers' Securities Margin Accounts","Free Credit Balances in Customers' Cash Accounts","Free Credit Balances in Customers' Securities Margin Accounts"].map(v=>'<th>'+v+'</th>').join('')+'</tr>'+FINRA_REFERENCE.rows.map(([m,v])=>'<tr><td>'+names[Number(m.slice(5))-1]+'-'+m.slice(2,4)+'</td><td>'+v+'</td><td>1</td><td>1</td></tr>').join('')+'</table>';
const page='<link rel="canonical" href="'+hbm+'">SEMIX-MR-20261229-1<table><tr><td>HBM3E Chip</td><td>100</td><td>No Record</td></tr></table>';
const bodies=new Map([[MEMORY_SPOT.url,board],[FINRA_URL,finra],[hbm,page]]);
const response=url=>({url,body:Buffer.from(bodies.get(url)),retrievedAt:at});
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-review-lanes-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
const cases=[
 ['finra',FINRA_URL,load=>reviewFinra({now,load}),r=>[r.audit]],
 ['memory-spot',MEMORY_SPOT.url,load=>reviewMemorySpot({now,load}),r=>r.audit],
 ['hbm',hbm,load=>reviewHbm({now,load}),r=>[r]]
];
test('three independent review lanes retain only parsed responses and replay through the actual parsers',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});let requests=0,first=[];
 try{
  const s=await a.openLaneRetry(),read=guardedLoader(scheduledSourceGate(undefined,{now,mode:'tracker'}),async url=>{requests++;return response(url)});
  for(const [lane,url,review,rows] of cases){
   const finish=read.beginCapture(),r=await review(read);first.push(r);
   assert.deepEqual(finish(),[url]);assert.equal((await s.save(lane,rows(r),[url],read.peek,{now})).status,'retained-for-retry');
  }
 }finally{await a.release();}
 assert.equal(requests,3);
 assert.deepEqual(await inspectLaneRetryCheckpoint(p,{now}),{status:'ready',count:3,lanes:3,stored:false});
 const b=await beginReviewStateStore(p,{now});
 try{
  const s=await b.openLaneRetry();let second=[];
  const shared=sharedResponseLoader(s.input,async url=>{requests++;return response(url);},now,{internalRetry:true,clock:()=>now});
  const read=guardedLoader(scheduledSourceGate(undefined,{now,mode:'tracker'}),shared.load);
  for(const [,,review] of cases)second.push(await review(read));
  assert.deepEqual(second,first);assert.equal(requests,3);
 }finally{await b.release();}
});
test('partial board, conflicting/revision rows, HBM SKU check and wrong review URL do not retain responses',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});
 try{
  const s=await a.openLaneRetry(),spot=await reviewMemorySpot({now,load:async url=>response(url)}),f=await reviewFinra({now,load:async url=>response(url)});
  const save=(lane,rows,url)=>s.save(lane,rows,[url],async()=>response(url),{now});
  assert.equal((await save('memory-spot',spot.audit.slice(0,2),MEMORY_SPOT.url)).status,'not-eligible');
  assert.equal((await save('memory-spot',spot.audit.map((x,i)=>i===0?{...x,status:'revision-review'}:x),MEMORY_SPOT.url)).status,'not-eligible');
  assert.equal((await save('finra',[{...f.audit,status:'candidate-review',revisions:1}],FINRA_URL)).status,'not-eligible');
  assert.equal((await save('finra',[f.audit],MEMORY_SPOT.url)).status,'not-eligible');
  assert.equal((await save('hbm',[{feed:'hbm',status:'check-sku'}],hbm)).status,'not-eligible');
  assert.equal((await save('hbm',[{feed:'hbm',status:'no-new-quote'}],FINRA_URL)).status,'not-eligible');
 }finally{await a.release();}
});
