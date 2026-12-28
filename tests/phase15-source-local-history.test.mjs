import test from 'node:test';
import assert from 'node:assert/strict';
import {parseNasdaqTrader,auditNasdaqOverlap,createNasdaqLocalReader} from '../src/market/phase15-nasdaq-local-history.mjs';
import {FRED_LOCAL_SOURCES,parseFredHistory,createFredLocalReader} from '../src/market/phase15-fred-local-history.mjs';
import {renderNasdaqLocalHistory} from '../src/ui/phase15-nasdaq-local-history-ui.mjs';
import {renderFredLocalHistory} from '../src/ui/phase15-fred-local-history-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';

const now=()=>new Date('2026-12-28T14:00:00Z'),day='2026-12-28';
const header='"Date","N100","Financial100","Composite","Composite_Hi","Composite_Low","N100_Hi","N100_Low","Industrial","Bank","Insurance","Financial","Transportation","Telecom","Biotech","Computer","NasdaqTrades","Volume","DolVol","MktVal","Advances","Declines","Unchanged"';
const line=(date,v)=>[date+' 0:00:00',999,888,v,v+1,v-1,...Array(17).fill(1)].join(',');
const txt=[header,line('12/21/2026',100),line('12/22/2026',102)].join('\r\n')+'\r\n';
const csv=(symbol,rows)=>'observation_date,'+symbol+'\n'+rows.map(r=>r.join(',')).join('\n')+'\n';
const pair=csv('NASDAQCOM',[['2026-12-21',100],['2026-12-22',102],['2026-12-23',103]]);
const file=s=>{const bytes=new TextEncoder().encode(s);return {size:bytes.length,arrayBuffer:async()=>bytes.buffer};};

test('Nasdaq Trader Composite is not N100, invalid header/date/price rejected; exact common closes and FRED-only latest',()=>{
 const a=parseNasdaqTrader(txt,day),b=parseFredHistory(pair,'nasdaq',day);
 assert.deepEqual(a.map(r=>r.value),[100,102]);
 assert.deepEqual(auditNasdaqOverlap(a,b.rows),{matched:2,different:0,traderOnly:0,fredInteriorOnly:0,fredLater:1,first:'2026-12-21',last:'2026-12-22'});
 for(const bad of [txt.replace('"Composite",','"NDX",'),txt.replace('12/22/2026','12/21/2026'),txt.replace('12/22/2026','12/29/2026'),txt.replace('102,103,101','104,103,101')])assert.throws(()=>parseNasdaqTrader(bad,day));
 assert.throws(()=>parseFredHistory(pair,'sox',day));
});
test('all local FRED headers strict; HY allows actual source-reported weekend without replacing percent with bp',()=>{
 const spread=csv('BAMLH0A0HYM2',[['2026-12-18',3],['2026-12-19',3.2],['2026-12-21','.'],['2026-12-22',3.4]]);
 const a=parseFredHistory(spread,'hy_spread',day);assert.equal(a.weekend,1);assert.equal(a.missing,1);assert.deepEqual(a.rows.map(r=>r.value),[3,3.2,3.4]);
 assert.throws(()=>parseFredHistory(csv('DJIA',[['2026-12-18',1],['2026-12-19',2]]),'dow',day));
 assert.throws(()=>parseFredHistory(csv('NASDAQSOX',[['2026-12-18',1],['2026-12-29',2]]),'sox',day));
 assert.equal(FRED_LOCAL_SOURCES.sox.symbol,'NASDAQSOX');
});
test('new Nasdaq single unverified file refused, pair match and mismatch, cancel releases pending read and chart',async()=>{
 const r=createNasdaqLocalReader({now});
 await r.open(file(txt),null);assert.equal(r.view('1d').status,'error');
 await r.open(file(txt),file(pair));const v=r.view('1d');assert.equal(v.status,'ready');assert.equal(v.summary.verified,false);assert.equal(v.summary.crosscheck.matched,2);assert.equal(v.view.latest.date,'2026-12-23');assert.match(v.view.latest.source,/원천 미대조/);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{let root=renderNasdaqLocalHistory(r,'1d');assert.match(root.textContent,/교차 확인 2거래일/);assert.ok(descendants(root).some(n=>n.tag==='svg'));r.clear();root=renderNasdaqLocalHistory(r,'1d');assert.ok(!descendants(root).some(n=>n.tag==='svg'));}finally{globalThis.document=old;}
 await r.open(file(txt),file(pair.replace('2026-12-22,102','2026-12-22,999')));assert.equal(r.view('1d').status,'error');
 let resolve;const pending=r.open({size:100,arrayBuffer:()=>new Promise(x=>resolve=x)},null);r.clear();resolve(new ArrayBuffer(100));await pending;assert.equal(r.view('1d').status,'idle');
});
test('FRED device reader labels newer unverified file, no chart after clear, recognizes series independently',async()=>{
 const r=createFredLocalReader('hy_spread',{now});
 const f=file(csv('BAMLH0A0HYM2',[['2026-12-21',3],['2026-12-22',3.25]]));await r.open(f);
 const v=r.view('1d');assert.equal(v.status,'ready');assert.equal(v.summary.verified,false);assert.equal(v.view.change.unit,'bp');assert.equal(v.view.change.value,25);assert.match(v.view.latest.source,/원천 미대조/);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{let root=renderFredLocalHistory('hy_spread',r,'1d');assert.match(root.textContent,/B146 동일 판본\/원천 인증 미확인/);assert.ok(descendants(root).some(n=>n.tag==='svg'));r.clear();root=renderFredLocalHistory('hy_spread',r,'1d');assert.ok(!descendants(root).some(n=>n.tag==='svg'));}finally{globalThis.document=old;}
 await r.open(file(pair));assert.equal(r.view('1d').status,'error');
});
