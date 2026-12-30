import test from 'node:test';
import assert from 'node:assert/strict';
import {latestSign,priorCTA,vixClose,editionErrors} from '../src/phase25/walk-editions.mjs';
import {extensionErrors} from '../src/phase25/walk-extension.mjs';

test('latest prior range only, no same-day, straddling or conflict fallback',()=>{
 const group={axis:'report-edition',source:'test',conflicts:[],points:[
  {date:'2026-10-01',values:[2,5]},{date:'2026-10-02',values:[-1,5]}]};
 const read=d=>latestSign([group],d,()=>true);
 assert.equal(read('2026-10-02').sign,1);
 assert.equal(read('2026-10-03'),null);
 group.conflicts.push(group.points.pop().date);
 assert.equal(read('2026-10-03'),null);
});
test('conditional CTA includes no same-day or one-sided replacement',()=>{
 const rows=[{date:'2026-12-01',horizon:'1m',votes:[1,0,-1]}];
 assert.equal(priorCTA(rows,'2026-12-01'),null);
 assert.deepEqual(priorCTA(rows,'2026-12-24').votes,[1,0,-1]);
 assert.equal(priorCTA(rows,'2026-12-30'),null);
 rows.push({...rows[0],date:'2026-12-05',votes:[1]});
 assert.equal(priorCTA(rows,'2026-12-11'),null);
});
test('VIX uses exact observation pair and both prior publication dates',()=>{
 const points=[21,22].map(i=>({date:'2026-12-'+i,values:[i],evidence:[{sourceDate:'2026-12-'+(i+1),url:'https://www.nasdaq.com/article'}]}));
 const g={id:'vix',axis:'observation-reference',kind:'reported-close',source:'Zacks Equity Research · Nasdaq 게재',
  label:'Cboe VIX 종가',target:null,unit:'포인트',points,conflicts:[]};
 const read=day=>vixClose([g],points[0].date,points[1].date,day);
 assert.equal(read('2026-12-24').sign,-1);
 assert.equal(read('2026-12-23'),null);
 g.conflicts.push(points[1].date);
 assert.equal(read('2026-12-24'),null);
});
test('partial horizons use only realized sessions and duplicate IDs fail closed',()=>{
 const w={votes:[],extension:{market:Array.from({length:8},(_,i)=>[String(i),1])}};
 assert.equal(extensionErrors(w,()=>[100,200],[100]).market,0);
 const base=Array.from({length:21},(_,i)=>[String(i),1]);
 assert.equal(editionErrors(base,{votes:[['0',1]]},()=>0),null);
});

test('1.5 CTA flat reports validate matching owner horizons without adding observations',async()=>{
 const {ctaEditions}=await import('../src/phase25/cta-history.mjs');
 const {CTA_PUBLIC_REFERENCE:ref}=await import('../src/market/phase15-use-followup.mjs');
 const now=new Date('2026-12-31T00:00:00Z');
 assert.deepEqual(ctaEditions({},now),[]);
 const view=key=>({status:'ready',rows:ref.points.filter(p=>p.date!=='2026-11-03').map(p=>({
  publishedOn:p.date,url:p.url,scenarios:['flat','up','down'].map((scenario,i)=>({scenario,valueUsdBillion:[p[key],1,-1][i]}))
 }))});
 const weekly=view('weekly'),monthly=view('monthly');
 const read=()=>ctaEditions({weekly,monthly},now);
 assert.equal(read().length,6);
 assert.deepEqual(priorCTA(read(),'2026-12-02').votes,[1,1,-1]);
 monthly.rows.at(-1).scenarios[0].valueUsdBillion=weekly.rows.at(-1).scenarios[0].valueUsdBillion;
 assert.equal(priorCTA(read(),'2026-12-02'),null);
 assert.deepEqual(priorCTA(read(),'2026-11-18').votes,[1,1,-1]);
 assert.equal(read().filter(e=>e.horizon==='1w'&&e.votes.length===3).length,3);
 assert.deepEqual(read().filter(e=>!e.votes.length).map(e=>[e.horizon,e.date]),[['1m','2026-12-01']]);
});
