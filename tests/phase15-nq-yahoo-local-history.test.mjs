import test from 'node:test';import assert from 'node:assert/strict';
import {NQ_YAHOO_SOURCE,parseNqYahooCsv,nqYahooView,createNqYahooReader} from '../src/market/phase15-nq-yahoo-local-history.mjs';
import {renderNqYahooHistory} from '../src/ui/phase15-nq-yahoo-local-history-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
import {priorityBatch} from '../tools/phase15-priority-batch.mjs';
import {loadCurrentReviewPlan} from '../tools/phase15-review-plan.mjs';
const header='Date,Open,Close,High,Low,Volume,Adj Close\n',a='2026-12-23,100,101.123,102,99,0,101.123',b='2026-12-24,101,102,103,100,34,102',asOf='2026-12-29';
test('B160 strict provider CSV supports non-quarter Close; rejects duplicates, future, weekend, malformed OHLC and empty numbers',()=>{
 const csv=header+a+'\n'+b+'\n',rows=parseNqYahooCsv(csv,asOf);assert.equal(rows[0].value,101.123);assert.equal(rows.length,2);
 for(const bad of [header+a+'\n'+a,header+b+'\n'+a,csv.replace('2026-12-24','2026-12-30'),csv.replace('2026-12-24','2026-12-26'),csv.replace('103,100','101,100'),csv.replace('102,103','NaN,103'),csv.replace('34,102',',102')])assert.throws(()=>parseNqYahooCsv(bad,asOf));
 assert.equal(nqYahooView(rows,'1d').points.length,2);assert.equal(nqYahooView(rows,'3y').change,null);assert.match(nqYahooView(rows,'3y').status,/일부 관측점/);
});
test('B160 unknown valid edition cannot be labelled as Yahoo archive or render data; cancel prevents late file read',async()=>{
 const rd=createNqYahooReader({now:()=>new Date('2026-12-28T17:00:00Z')});const blob=new Blob([header+a+'\n'+b]);await rd.open(blob);assert.equal(rd.view('1m').status,'error');assert.equal(rd.summary(),null);
 let resolve;const pending=rd.open({size:blob.size,arrayBuffer:()=>new Promise(r=>resolve=r)});rd.clear();resolve(await blob.arrayBuffer());await pending;assert.equal(rd.view('1m').status,'idle');
});
test('B160 separate chart renders raw observation points without a return or settlement claim',()=>{
 const rows=parseNqYahooCsv(header+a+'\n'+b,asOf),view=nqYahooView(rows,'1m'),reader={view:()=>({status:'ready',summary:{count:2,first:rows[0].date,last:rows.at(-1).date,readAt:'test'},message:'synthetic',view})};
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderNqYahooHistory(reader,'1m'),nodes=descendants(root);assert.match(root.textContent,/기간 수익률 미산출/);assert.match(root.textContent,/합산하지 않음/);assert.match(root.textContent,/공식 정산가/);assert.equal(nodes.filter(x=>x.tag==='svg').length,1);assert.equal(nodes.filter(x=>x.tag==='polyline').length,0);assert.ok(nodes.filter(x=>x.tag==='circle').length>=2);}finally{globalThis.document=old;}
});
test('B160 source audit increases actual daily evidence, does not change formal counts or source definition',()=>{
 const p=priorityBatch(loadCurrentReviewPlan()),q=p.summary.b160NqDaily;assert.equal(q.actualDailyRows,2010);assert.equal(q.expectedFiles,20);assert.equal(q.priorTemporary,6);
 assert.equal(NQ_YAHOO_SOURCE.audit.b151Equal+NQ_YAHOO_SOURCE.audit.b151Different,15);assert.equal(NQ_YAHOO_SOURCE.audit.merged,false);assert.equal(q.rawRetained,false);assert.equal(q.webConnected,false);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));
});

test('pinned public NQ display reads only if the existing archive is absent and rejects wrong bytes',async()=>{
 const {createPinnedNqDisplayRead}=await import('../src/market/phase15-nq-yahoo-local-history.mjs');
 let count=0;const reader=createPinnedNqDisplayRead({fetcher:async (url,options)=>{
  count++;assert.equal(url,NQ_YAHOO_SOURCE.url);assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(5)};
 }});
 assert.equal(await reader.read([{key:'nq-b160',proof:'exact-receipt',rows:Array(61).fill({})}]),false);assert.equal(count,0);
 assert.equal(await reader.read([]),false);assert.equal(count,1);assert.deepEqual(reader.nativeHistory(),[]);
 assert.equal(await reader.read([]),false);assert.equal(count,1);
});
