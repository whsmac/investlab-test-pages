import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceBounds,releaseRange,missingRange,conflict,directionalEstimate,dailyCases,dailySummary} from '../src/phase25/walk-direction.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {directionStudy} from '../src/phase25/owner-walk.mjs';

const closes=Array.from({length:21},(_,i)=>100+i%2);
const used=['us10y','usdkrw','wti','sp500','nasdaq100'].map(id=>({id,date:'2026-12-24',previousDate:'2026-12-23',source:'fixture'}));
const votes=trackerDefinitions.filter(d=>!used.some(r=>r.id===d.id)).map(d=>[d.id,1]);

test('fixed slots, bounded direction changes and no double counting',()=>{
 const estimate=list=>directionalEstimate(closes,99.9,list);
 assert.equal(votes.length,42);
 assert.equal(estimate([]),99.9);
 assert.ok(estimate(votes)>100&&estimate(votes)<=100.15);
 assert.ok(estimate(votes.slice(1))<estimate(votes));
 assert.equal(estimate([...votes,votes[0]]),null);
 assert.equal(estimate([['wti',1]]),null);
 assert.equal(directionalEstimate(closes.slice(1),100,[]),null);
});

test('missing editions stay out, next-session estimates never enter scores',()=>{
 const w={rolling:true,origin:'2026-12-24',start:'2026-12-21',end:'2026-12-22',votes:[['btc',1]],
  extension:{market:[],edition:{votes:[],optional:[],cta:{source:'fixture',date:'2026-12-23',votes:[0,1,-1]}}}};
 const r=dailyCases(closes,100,undefined,w,used);
 assert.equal(r.count,7);
 assert.equal(r.datedCount,6);
 assert.equal(r.cases[0].all.error,null);
 assert.equal(dailySummary([r],x=>x.publicOnly),null);
 assert.equal(dailyCases(closes,100,101,w,used),null);
 const scored=dailyCases(closes,100,101,{...w,last:'2026-12-28'},used);
 assert.equal(scored.cases[0].all.value,r.cases[0].all.value);
 assert.equal(dailySummary([scored],x=>x.cases[0].all).hits,1);
});

test('cancelled owner session cannot return a daily comparison',async()=>{
 assert.equal(await directionStudy(null,{dailyWindows:[{}]},()=>false),null);
});

test('scenario disagreements distinguish coverage and CTA conditions',()=>{
 const up={direction:1},down={direction:-1};
 const cases=[0,1,2].map(()=>({dated:up,all:up}));
 const read=()=>conflict({publicOnly:down,cases});
 assert.deepEqual(read(),{differs:true,coverage:false,conditional:false});
 cases[2].all=down;
 assert.deepEqual(read(),{differs:true,coverage:true,conditional:true});
});

test('bounds retain known neutral votes and cover all missing signs and CTA conditions',()=>{
 const other=votes.filter(([id])=>id!=='algo_buying');
 const known=other.slice(1).map(([id])=>[id,0]);
 const missing=other[0][0];
 const r=missingRange(closes,100,known,{votes:[1,0,-1]});
 assert.equal(r.missing,1);
 assert.equal(r.value,100);
 for(const a of [-1,0,1])for(const b of [-1,0,1]){
  const x=directionalEstimate(closes,100,[...known,[missing,a],['algo_buying',b]]);
  assert.ok(x>=r.low&&x<=r.high);
 }
 const full=missingRange(closes,100,other,{votes:[1,1,1]});
 assert.equal(full.low,full.high);
 assert.ok(full.value>100);
 assert.equal(missingRange(closes,100,known,null).missing,2);
});

test('prior reports keep fixed public inputs and leave estimates and late reports open',()=>{
 const w={rolling:true,origin:'2026-12-24',start:'2026-12-21',end:'2026-12-22',
  votes:[['btc',1],['us2y',-1],['cdx_hy',-1]],
  extension:{market:[],published:{btc:'2026-12-23',us2y:'2026-12-24',cdx_hy:'2026-12-23'},
   edition:{votes:[],optional:[],cta:{source:'fixture',date:'2026-12-23',votes:[0,1,-1]}}}};
 const {reported}=dailyCases(closes,100,undefined,w,used);
 assert.equal(reported.count,6);
 assert.equal(reported.bounds.missing,41);
 assert.equal(reported.value,directionalEstimate(closes,100,[['btc',1]]));
 assert.equal(reported.error,null);
 assert.equal(reported.stable,false);
});

test('joint bounds preserve release pairs and replace both contract slots before filling missing signs',()=>{
 const optional=[['cpi_headline',1],['cpi_core',-1],['gpu_price',1]];
 const votes=[...optional,['dram_price',1]];
 const next=['dram_price','nand_price'].map(id=>({id,target:'2027-Q1',signs:[-1,1]}));
 const joint=releaseRange(votes,{optional,contracts:{next}},list=>{
  const values=new Map(list);
  assert.equal(values.size,list.length);
  assert.equal(values.get('cpi_headline')+values.get('cpi_core'),0);
  const total=100+[...values.values()].reduce((a,b)=>a+b,0);
  return {low:total-1,high:total+1};
 });
 assert.deepEqual(joint,{low:97,high:104,combinations:4,next:true});
});

test('B690 excludes only definition gaps, including CTA, without refilling their weights',()=>{
 const inputs=votes.filter(([id])=>id!=='algo_buying');
 const prior=new Set(['btc','cdx_ig']);
 const read=(list,now)=>sourceBounds(closes,100,list,prior,x=>x,Date.parse(now));
 assert.equal(read(inputs,'2026-12-30T01:11:11Z'),null);
 const r=read(inputs,'2026-12-30T01:11:12Z');
 assert.equal(r.count,33);
 assert.equal(r.range.missing,14);
 assert.equal(r.priorCount,6);
 assert.equal(r.dated,directionalEstimate(closes,100,[['btc',1]]));
 assert.deepEqual(read(inputs.filter(([id])=>id!=='cdx_ig'),'2026-12-31'),r);
});

test('source revision veto is local to its date and feed and cannot inject private values',async()=>{
 const {heldEditions,revisionHolds}=await import('../src/phase25/walk-observations.mjs');
 const date='2026-12-24';
 const rows=[{date:'2026-12-23',value:3},{date,value:4}];
 const files=['nq-b151','nq-b160'].map(key=>({key,rows}));
 const untrusted={format:'P15_DAILY_2',scope:'private-descriptive-only',feed:'nq',state:'revision',asOf:date};
 assert.equal(revisionHolds([untrusted]).size,0);
 const [other,target]=heldEditions(files,new Map([['nq',new Set([date])]]));
 assert.equal(other,files[0]);
 assert.equal(target.rows[0],rows[0]);
 assert.deepEqual(target.rows[1],{date,value:4,state:'revision',breakBefore:true});
 assert.equal(rows[1].state,undefined);
});

test('only complete pre-origin receipts extend undated evidence',async()=>{
 const {pairReceipt,priorReceipt}=await import('../src/phase25/walk-receipts.mjs');
 const a={date:'2026-12-21',collectedAt:'2026-12-23T11:30:00.000Z'};
 const b={date:'2026-12-22',collectedAt:'2026-12-23T00:30:00.000Z'};
 assert.equal(pairReceipt(a,b),a.collectedAt);
 for(const patch of [{collectedAt:null},{state:'revision'},{collectedAt:'2026-12-21'},{collectedAt:'2026-12-23T99:00:00.000Z'}])
  assert.equal(pairReceipt(a,{...b,...patch}),null);
 const row={status:'이전 발표일 미확인',received:a.collectedAt};
 assert.ok(priorReceipt(row,'2026-12-24'));
 assert.ok(!priorReceipt(row,'2026-12-23'));
 for(const patch of [{uncertain:true},{published:'2026-12-24'},{received:'2026-12-25'}])
  assert.ok(!priorReceipt({...row,...patch},'2026-12-24'));
});

test('New York midnight and complete policy band receipts gate prior availability',async()=>{
 const {marketDay,policyReceipt}=await import('../src/phase25/walk-receipts.mjs');
 assert.equal(marketDay('2026-12-29T04:59:59.999Z'),'2026-12-28');
 assert.equal(marketDay('2026-12-29T05:00:00.000Z'),'2026-12-29');
 assert.equal(marketDay('2026-07-01T04:00:00.000Z'),'2026-07-01');
 assert.equal(marketDay('2026-12-29'),'2026-12-29');
 const receipts=new Map(Array.from({length:29},(_,i)=>['2026-12-'+String(i+1).padStart(2,'0'),'2026-12-29T13:00:00.000Z']));
 receipts.set('2026-12-13','2026-12-30T05:00:00.000Z');
 assert.equal(policyReceipt({receipts},'2026-12-29'),receipts.get('2026-12-13'));
 receipts.delete('2026-12-01');
 assert.equal(policyReceipt({receipts},'2026-12-29'),null);
});

test('definition comparison uses admitted slots, removes CTA with proxies and does not score twice',async()=>{
 const {definitionCheck}=await import('../src/phase25/walk-direction.mjs');
 const inputs=[['btc',1],['cdx_ig',-1],['us2y',-1]];
 const run=(ids,cta)=>definitionCheck(closes,100,inputs,new Set(ids),cta,x=>x,Date.parse('2026-12-30T02:00:00Z'));
 const a=run(['btc','cdx_ig','algo_buying'],{votes:[-1,0,1]});
 assert.equal(a.removed,2);
 assert.equal(a.without,directionalEstimate(closes,100,[['btc',1]]));
 assert.equal(a.common,100);
 assert.equal(run(['btc','algo_buying'],null),null);
 assert.equal(run(['btc']).common,a.without);
 assert.equal(run(['btc','srf']),null);
});

test('twenty-session comparisons split at missing dates and inconsistent closes',async()=>{
 const {definitionBlocks}=await import('../src/phase25/walk-coverage.mjs');
 const rows=Array.from({length:40},(_,i)=>({origin:i,last:i+1,results:[{symbol:'NDX',daily:{settlement:i+1,hold:{value:i}}}]}));
 assert.equal(definitionBlocks(rows).length,2);
 rows[12].results[0].daily.settlement=0;
 assert.equal(definitionBlocks(rows).length,1);
 rows.splice(25,1);
 assert.equal(definitionBlocks(rows).length,0);
});

test('offset and projected receipts agree, mixed precision cannot backdate a pair or policy window',async()=>{
 const {pairReceipt,marketDay,policyReceipt}=await import('../src/phase25/walk-receipts.mjs');
 const a={date:'2026-12-23',collectedAt:'2026-12-27T00:28:35+00:00'};
 const b={date:'2026-12-24',collectedAt:'2026-12-27T09:28:34+09:00'};
 assert.equal(pairReceipt(a,b),'2026-12-27T00:28:35.000Z');
 assert.equal(marketDay(a.collectedAt),'2026-12-26');
 assert.equal(marketDay('2026-12-27T00:28:35'),null);
 b.collectedAt='2026-12-27';
 assert.equal(pairReceipt(a,b),b.collectedAt);
 const receipts=new Map(Array.from({length:29},(_,i)=>[new Date(Date.UTC(2026,11,24-i)).toISOString().slice(0,10),a.collectedAt]));
 receipts.set(a.date,b.collectedAt);
 assert.equal(policyReceipt({receipts},b.date),b.collectedAt);
});
