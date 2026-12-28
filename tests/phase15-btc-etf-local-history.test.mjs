import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCoinBossBtcHistory,btcEtfObservedWindow,createBtcEtfHistoryReader,BTC_ETF_HISTORY_URL} from '../src/market/phase15-btc-etf-local-history.mjs';
import {renderBtcEtfHistory} from '../src/ui/phase15-btc-etf-local-history-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const now=()=>new Date('2026-12-28T14:22:00Z'),asOf='2026-12-28';
const fixture=()=>({success:true,asset:'BTC',unit:'million_usd',count:3,days:3,latest:{date:'2024-01-16',flow:-3,cum_total:2,aum:123456},
 data:[{date:'2024-01-11',flow:5,cum:5,aum:999},{date:'2024-01-12',flow:0,cum:5,aum:99999},{date:'2024-01-16',flow:-3,cum:2,aum:123456}]});
const file=j=>{const raw=new TextEncoder().encode(JSON.stringify(j));return {size:raw.length,arrayBuffer:async()=>raw.buffer};};
test('BTC ETF source asserts full-history exact asset/unit and dates, only flow field projected, no artificial zeros',()=>{
 const p=parseCoinBossBtcHistory(JSON.stringify(fixture()),asOf);assert.deepEqual(p.rows.map(r=>r.value),[5,0,-3]);assert.equal(p.zeroRows,1);assert.equal(p.weekdayMissing,1);assert.ok(p.rows.every(r=>!('aum' in r)&&!('cum' in r)));
 for(const mutate of [j=>j.asset='ETH',j=>j.unit='usd',j=>j.count=4,j=>j.success=false,j=>j.data[1].date='2024-01-11',j=>j.data[1].date='2024-01-13',j=>j.data[1].flow=null,j=>j.data[1].cum=100,j=>j.latest.flow=5,j=>j.data[0].date='2024-01-10']){
  const j=fixture();mutate(j);assert.throws(()=>parseCoinBossBtcHistory(JSON.stringify(j),asOf));}
 const day=btcEtfObservedWindow(p.rows,'1d');assert.equal(day.observedTotal,-3);assert.equal(day.points.length,1);
 const week=btcEtfObservedWindow(p.rows,'1w');assert.equal(week.coversStart,false);assert.equal(week.observedTotal,null);assert.equal(week.points.length,3);assert.equal(week.flow,null);
});
test('manual public API calls only on request, no credentials, format failure clears data and late read ignored',async()=>{
 let calls=0,signal,done;const reader=createBtcEtfHistoryReader({now,fetcher:async(url,opts)=>{calls++;assert.equal(url,BTC_ETF_HISTORY_URL);assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');signal=opts.signal;return new Response(JSON.stringify(fixture()),{headers:{'content-type':'application/json'}});}});
 assert.equal(calls,0);await reader.load();assert.equal(calls,1);assert.equal(reader.view('1w').status,'ready');assert.equal(reader.view('1w').summary.verified,true);assert.equal(reader.view('1w').summary.mode,'api');
 await reader.open(file(fixture()));assert.equal(reader.view('1w').summary.verified,false);assert.match(reader.view('1w').view.latest.source,/미대조/);
 const bad=fixture();bad.asset='ETH';await reader.open(file(bad));assert.equal(reader.view('1w').status,'error');assert.equal(reader.view('1w').view,null);
 const q=createBtcEtfHistoryReader({now,fetcher:async(_u,opts)=>{signal=opts.signal;return new Promise(resolve=>done=resolve);}});
 const pending=q.load();q.clear();assert.equal(signal.aborted,true);done(new Response(JSON.stringify(fixture()),{headers:{'content-type':'application/json'}}));await pending;assert.equal(q.view('1w').status,'idle');
});
test('device chart observes sign, source caveat, no complete 3y aggregate, clear removes chart',async()=>{
 const reader=createBtcEtfHistoryReader({now});await reader.open(file(fixture()));
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{let ui=renderBtcEtfHistory(reader,'3y');assert.match(ui.textContent,/전체 누적 합계는 다름/);assert.match(ui.textContent,/전체 기간 합계 없음/);assert.match(ui.textContent,/원천\/판본 미대조/);assert.ok(descendants(ui).some(n=>n.tag==='svg'));reader.clear();ui=renderBtcEtfHistory(reader,'3y');assert.ok(!descendants(ui).some(n=>n.tag==='svg'));}
 finally{globalThis.document=old;}
});

test('B174 exact B147 receipt holds all-blank dates, never converts a new edition or modifies raw values',()=>{
 const rows=[{date:'2024-01-11',value:5},{date:'2024-01-15',value:0},{date:'2024-01-16',value:-3}];
 const v=btcEtfObservedWindow(rows,'1w',{exactReceipt:true});
 assert.equal(v.sourceHeld,1);assert.equal(v.sourceRowCount,3);assert.deepEqual(v.points.map(r=>r.date),['2024-01-11','2024-01-16']);
 assert.equal(rows.length,3);assert.equal(rows[1].value,0);
 const unverified=btcEtfObservedWindow(rows,'1w');assert.equal(unverified.points.length,3);assert.equal(unverified.sourceHeld,0);
 const diff=btcEtfObservedWindow([{date:'2026-07-03',value:5},{date:'2026-07-06',value:7},{date:'2026-07-07',value:-3}],'1w',{exactReceipt:true});
 assert.equal(diff.differentProvider,2);assert.equal(diff.points.length,3);
});
test('B186 new edition trailing zero is held, not confirmed zero or generated zero aggregate; later nonzero resumes reported rows',()=>{
 const rows=[{date:'2026-12-24',value:10},{date:'2026-12-28',value:0},{date:'2026-12-29',value:0}];
 const one=btcEtfObservedWindow(rows,'1d');assert.equal(one.latestPending,true);assert.equal(one.observedTotal,null);assert.equal(one.points.length,0);
 const week=btcEtfObservedWindow(rows,'1w');assert.equal(week.sourceHeld,2);assert.deepEqual(week.pendingDates,['2026-12-28','2026-12-29']);assert.deepEqual(week.points.map(r=>r.date),['2026-12-24']);
 assert.equal(rows.length,3);assert.equal(rows[2].value,0);
 const next=btcEtfObservedWindow([...rows,{date:'2026-12-30',value:5}],'1w');assert.equal(next.latestPending,false);assert.equal(next.pendingDates.length,0);assert.equal(next.points.length,4);
});
test('B186 candidate latest 0 is visibly pending, no numeric daily aggregate',async()=>{
 const j=fixture();j.data.push({date:'2026-12-28',flow:0,cum:2});j.count=j.days=4;j.latest={date:'2026-12-28',flow:0,cum_total:2};
 const rd=createBtcEtfHistoryReader({now});await rd.open(file(j));assert.equal(rd.view('1d').view.observedTotal,null);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderBtcEtfHistory(rd,'1d');assert.match(root.textContent,/보고 완료 미확인/);assert.match(root.textContent,/그래프\/합계\/수치 대조 보류/);assert.match(root.textContent,/관측값 없음/);assert.doesNotMatch(root.textContent,/관측행 합계 0 USD/);}finally{globalThis.document=old;}
});
