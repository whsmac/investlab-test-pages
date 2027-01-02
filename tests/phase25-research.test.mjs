import test from 'node:test';
import assert from 'node:assert/strict';
import {research,movingAverage} from '../src/phase25/09.mjs';
test('09 limits trading windows, keeps completed outcomes and base 100',()=>{
 const rows=Array.from({length:1250},(_,i)=>({date:new Date(86400000*i).toISOString().slice(0,10),close:100+i/100}));
 assert.throws(()=>research(rows,4));
 for(const n of [1,3,6]){
  const cases=research(rows,n);
  assert.ok(cases.length);
  assert.equal(cases[0].historyPathPct.length,n*20);
  for(const m of cases){
   assert.equal(m.historyPathPct.at(-1),0);
   assert.ok(m.outcomeEnd<rows.at(-m.historyPathPct.length).date);
  }
 }
});
import {reached} from '../src/phase25/trade-alerts.mjs';
import {leveraged,simulate} from '../src/phase25/10.mjs';
test('10 daily leverage and fee, FX and remaining cash',()=>{
 assert.ok(Math.abs(leveraged([100,110,99],100,3,0).at(-1)-91)<1e-8);
 assert.ok(leveraged([100,110],100,2,.01)[1]<120);
 const v=simulate([100,120],101,0,.01,1000,1100,[{day:0,buy:true,pct:100}]);
 assert.equal(v.active,31000);assert.equal(v.hold,10100);
});
test('10 alert boundaries',()=>{
 assert.ok(reached({type:'drop',base:100,limit:10},90));
 assert.ok(reached({type:'index',limit:90,above:true},2,90));
 assert.ok(!reached({type:'price',limit:90},91));
});
import {evidence} from '../src/phase25/11.mjs';
test('11 rising indicator cases measure opposite index outcomes',()=>{
 const history=Array.from({length:1000},(_,i)=>({date:new Date(i*86400000).toISOString().slice(0,10),close:100+i/100}));
 const rows=history.map(r=>({...r,close:300-r.close}));
 const cases=evidence(history,rows,rows.at(-1).date);
 assert.ok(cases.length&&cases.every(c=>c.change<0));
});
import {evaluate} from '../src/phase25/records.mjs';
test('12 excludes already observed sessions and compares direction to issue close',()=>{
 const r={date:'2026-01-05',created:'2026-01-06T21:00:00.000Z',values:[100,102,110]};
 const results=evaluate(r,[100,101,99].map((close,i)=>({date:'2026-01-0'+(5+i),close})));
 assert.equal(results.length,1);assert.equal(results[0].correct,false);
 assert.ok(Math.abs(results[0].error-100/9)<1e-8);
});
import {packet,report} from '../src/phase25/library.mjs';
test('13 sharing is opt-in and reports cover distinct periods',()=>{
 const a={kind:'news',title:'A',body:'personal',source:'local',date:'2026-01-02'};
 const items=[a,{...a,body:'public'}];
 assert.ok(!packet(items,new Set([1])).includes('personal'));
 const market={indices:new Map([['NDX',[{date:'2025-12-31',close:100},{date:'2026-01-09',close:120}]]])};
 assert.ok(report(market,items,true).includes('personal'));
 assert.ok(!report(market,items,false).includes('personal'));
});
import {comparable} from '../src/phase25/14.mjs';
import {decide} from '../src/phase25/alerts.mjs';
test('14 rejects incomparable targets and detects a reversal',()=>{
 const a={index:'NDX',target:'2027-01-01'};
 assert.ok(!comparable(a,{...a,target:'2027-01-02'}));
 assert.ok(!comparable(a,{...a,index:'SPX'}));
 assert.ok(decide({symbol:'NDX',kind:'turn',threshold:2},{indices:new Map([['NDX',[100,105,99].map(close=>({close}))]])},[]).hit);
});
import {drafts} from '../src/phase25/library.mjs';
test('13 drafts both periods without future material in prior period',()=>{
 const rows=['2025-12-29','2026-01-02','2026-01-09'].map((date,i)=>({date,close:100+i}));
 const market={indices:new Map([['NDX',rows]])};
 const [current,previous]=drafts(market,[{date:'2026-01-09',body:'only-current'}],false);
 assert.ok(current.includes('only-current'));
 assert.ok(previous.includes('2026-01-02')&&!previous.includes('only-current'));
 assert.equal(drafts(market,[],true).length,2);
});

import {issueRoles,pairedIssues,matchedInputs} from '../src/phase25/issue-comparison.mjs';
test('v114–117 count a single strength change and compare only common post-issue sessions',()=>{
 const history=[100,101,99].map((close,i)=>({date:'2026-01-0'+(5+i),close}));
 const r={inputSchema:1,model:'a',symbol:'NDX',date:history[0].date,created:'2026-01-05T21:00:00.000Z',
  values:[100,102,99],inputs:['dram_price'],evidence:[{id:'dram_price',source:'source',estimated:false,date:history[0].date,strength:2/7}]};
 const b={...r,model:'b',created:'2026-01-06T21:00:00.000Z',values:[100,102,107],evidence:[{...r.evidence[0],strength:5/7}]};
 assert.equal(issueRoles(r).length,47);
 const pair=pairedIssues(r,b,history);
 assert.deepEqual(pair.changes.map(c=>c.id),['dram_price']);
 assert.deepEqual(pair.scores.map(v=>v.i),[2]);
 assert.ok(pair.scores[0].delta<0);
 const select=(rows,n)=>matchedInputs(rows,'NDX','a','b',n).length;
 assert.equal(select([r,b],1),2);
 assert.equal(select([r,b],0),0);
 assert.equal(select([r,b,b],1),0);
 assert.equal(select([r,{...b,inputSchema:undefined}],1),0);
 assert.equal(select([r,{...b,evidence:r.evidence}],0),2);
 history[1].breakBefore=true;
 assert.deepEqual(pairedIssues(r,b,history).scores,[]);
});

test('13 never turns gaps into daily moves, drawdowns or relative performance',()=>{
 const rows=[{date:'2026-01-02',close:100},{date:'2026-01-05',close:95},{date:'2026-01-06',close:91}];
 const market={indices:new Map([['NDX',rows],['SPX',[...rows.slice(0,2),{...rows[2],breakBefore:true}]]])};
 const text=report(market,[],false);
 assert.match(text,/SPX 2026-01-06 91.00 · 관측 공백/);
 assert.equal(text.match(/가장 크게 하락한 날/g)?.length,1);
 assert.doesNotMatch(text,/수익률 차이/);
});

test('09 moving averages resume only after a complete post-gap window',()=>{
 const rows=Array.from({length:6},(_,i)=>({date:'2026-12-0'+(i+1),close:100+i,breakBefore:i===1}));
 assert.equal(movingAverage(rows,4,5),null);
 assert.equal(movingAverage(rows,5,5),103);
});

test('14 checks drops with two closes and does not cross missing sessions',()=>{
 const rows=[{date:'2026-12-28',close:100},{date:'2026-12-29',close:90}];
 const check=kind=>decide({symbol:'NDX',kind,threshold:10},{indices:new Map([['NDX',rows]])},[]).hit;
 assert.ok(check('drop'));
 rows[1].close=90.0001;
 assert.ok(!check('drop'));
 rows[1].close=90;
 rows.unshift({date:'2026-12-15',close:80});
 assert.ok(!check('turn'));
 rows.at(-1).breakBefore=true;
 assert.ok(!check('drop'));
});
test('11 rejects a shifted index horizon and incomplete comparison windows',()=>{
 const rows=Array.from({length:1000},(_,i)=>({date:new Date(i*86400000).toISOString().slice(0,10),close:100+i/100}));
 const day=rows.at(-1).date;
 const [sample]=evidence(rows,rows,day);
 const next=rows.findIndex(r=>r.date===sample.date)+1;
 for(const history of [rows.filter((_,i)=>i!==next),rows.map((r,i)=>i===next?{...r,breakBefore:true}:r)])
  assert.ok(!evidence(rows,history,day).some(m=>m.date===sample.date));
 assert.deepEqual(evidence(rows,rows.slice(0,2),day),[]);
});

test('supplier estimates stay on the report day with a separate observation period',async()=>{
 const {publishedNews}=await import('../src/phase25/news.mjs');
 const entry=publishedNews.find(r=>r.url.endsWith('idxno=153590'));
 assert.equal(entry.date,'2026-12-17');
 assert.equal(entry.marketDay,undefined);
 assert.match(entry.classification,/추정.*대상 2026-Q4.*관측일 미확인/);
 const read=day=>report({indices:new Map([['NDX',[{date:day,close:100}]]])},[],true);
 assert.ok(!read('2026-12-16').includes(entry.url));
 assert.match(read('2026-12-17'),/보도 2026-12-17.*추정.*대상 2026-Q4.*관측일 미확인.*메모리 공급사 3사/);
});
