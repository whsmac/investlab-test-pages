import test from 'node:test';
import assert from 'node:assert/strict';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
import {renderPrimaryPublicReference as render} from '../src/ui/phase15-primary-public-reference.mjs';
import {createFngPublicReader,parseFngCurrent} from '../src/market/phase15-fng-public-reader.mjs';
globalThis.document={createElement:tag=>new Node(tag),createElementNS:(_,tag)=>new Node(tag)};
test('FINRA actual month rows chart and full table; unavailable periods do not fabricate',()=>{
 const item={id:'margin_debt'},panel=render(item,'1y',{expanded:new Set(['finra-primary'])});
 assert.match(panel.textContent,/1,360,714 USD 백만/);assert.match(panel.textContent,/2025-11~2026-11/);
 assert.equal(descendants(panel).filter(n=>n.tag==='tbody')[0].children.length,13);
 assert.ok(descendants(panel).some(n=>n.tag==='svg'));assert.equal(descendants(panel).find(n=>n.tag==='details'&&n.dataset.detailKey==='finra-primary').open,true);assert.equal(descendants(render(item,'1y')).find(n=>n.tag==='details'&&n.dataset.detailKey==='finra-primary').open,false);
 assert.match(render(item,'1d').textContent,/주기상 선택 불가/);
 assert.match(render(item,'3y').textContent,/정확한 기간 시작 기준월 부족/);
});
test('memory board rows and sessions separate correct scope',()=>{
 const dram=render({id:'dram_price'},'1m'),nand=render({id:'nand_price'},'1m');
 assert.equal(descendants(dram).find(n=>n.tag==='tbody').children.length,7);
 assert.deepEqual(descendants(nand).filter(n=>n.tag==='tbody').map(x=>x.children.length),[4,3]);
 assert.match(dram.textContent,/49\.141/);assert.match(nand.textContent,/2026-12-21T14:40:00\+08:00/);assert.match(nand.textContent,/실제 체결가격 또는 계약가격 아님/);
});
const payload=(date,value='14')=>({name:'Fear and Greed Index',metadata:{error:null},data:[{value,timestamp:String(Date.parse(date+'T00:00:00Z')/1000),value_classification:'Extreme Fear'}]});
test('FNG reuse saved date, one new day fetch, no parallel duplicates, preserve existing on error',async()=>{
 let now=Date.parse('2026-12-29T12:00:00Z'),calls=0;
 const reader=createFngPublicReader({clock:()=>now,fetcher:async url=>{calls++;assert.equal(url,'https://api.alternative.me/fng/');return {ok:true,json:async()=>payload('2026-12-30')};}});
 assert.equal((await reader.refresh()).current.value,12);assert.equal(calls,0);
 now+=86400000;assert.equal(reader.status('2026-12-30').canRefresh,false);
 await Promise.all([reader.refresh(),reader.refresh()]);assert.equal(calls,1);assert.equal(reader.status().current.value,14);
 await reader.refresh();assert.equal(calls,1);
 now+=86400000;await reader.refresh();assert.equal(reader.status().current.value,14);
 assert.throws(()=>parseFngCurrent(payload('2026-12-31','101'),now));
 const panel=render({id:'fear_greed',rows:[{date:'2026-12-30',value:11}]},'1m',{fngReader:reader});
 assert.match(panel.textContent,/동일 기준일 계정 수치와 불일치/);assert.match(panel.textContent,/계정 저장\/자동수집 성공 아님/);
});
test('FNG reload uses only validated public browser session cache, no duplicate successful same-day fetch',async()=>{
 const stored=new Map(),cache={getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)};
 const clock=()=>Date.parse('2026-12-30T12:00:00Z');let calls=0;
 const fetcher=async()=>{calls++;return {ok:true,json:async()=>payload('2026-12-30')};};
 const first=createFngPublicReader({clock,fetcher,cache});await first.refresh();
 const next=createFngPublicReader({clock,fetcher,cache});assert.equal(next.status().current.value,14);
 await next.refresh();assert.equal(calls,1);
 for(const k of stored.keys())stored.set(k,'{"checkedAt":9999999999999,"raw":"bad"}');
 assert.equal(createFngPublicReader({clock,fetcher,cache}).status().current.value,12);
});

test('FNG unpublished daily response allows one delayed manual retry across reload, never a duplicate current-day observation',async()=>{
 const stored=new Map(),cache={getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)};
 let now=Date.parse('2026-12-30T00:01:00Z'),calls=0,observed='2026-12-29';
 const opts={clock:()=>now,cache,fetcher:async()=>{calls++;return {ok:true,json:async()=>payload(observed,observed==='2026-12-29'?'12':'14')};}};
 await createFngPublicReader(opts).refresh();assert.equal(calls,1);
 now+=14*60*1000;await createFngPublicReader(opts).refresh();assert.equal(calls,1);
 now+=60*1000;assert.equal(createFngPublicReader(opts).status('2026-12-30').canRefresh,false);
 observed='2026-12-30';const reader=createFngPublicReader(opts);await reader.refresh();
 assert.equal(calls,2);assert.equal(reader.status().current.asOf,observed);
 now+=60*60*1000;await createFngPublicReader(opts).refresh();assert.equal(calls,2);
});
test('FNG two successful stale checks exhaust the UTC daily retry budget',async()=>{
 const stored=new Map(),cache={getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)};
 let now=Date.parse('2026-12-30T00:01:00Z'),calls=0;
 const opts={clock:()=>now,cache,fetcher:async()=>{calls++;return {ok:true,json:async()=>payload('2026-12-29','12')};}};
 await createFngPublicReader(opts).refresh();now+=15*60*1000;
 await createFngPublicReader(opts).refresh();now+=15*60*1000;
 await createFngPublicReader(opts).refresh();assert.equal(calls,2);
 now+=86400000;assert.equal(createFngPublicReader(opts).status().canRefresh,true);
});
