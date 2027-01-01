import test from 'node:test';
import assert from 'node:assert/strict';
import {contractReader,contractBounds,contractStudy} from '../src/phase25/walk-contracts.mjs';
import {productBands} from '../src/phase25/walk-products.mjs';

const now=new Date('2026-12-30T00:00:00Z');
const group={id:'ssd_nand',label:'NAND 전체',target:'2027-Q1',kind:'forecast-range',
 source:'TrendForce',unit:'% QoQ',axis:'report-edition',dateKind:'발표일',conflicts:[],
 points:[{date:'2026-11-19',values:[-5,0],evidence:[{url:'https://www.trendforce.com/'}]}]};
test('only dated prior releases, quarter rollover, no duplicate or conflicting forecast',()=>{
 const read=contractReader([group],now);
 assert.equal(read('2026-11-19').next.length,0);
 assert.deepEqual(read('2026-12-29').next[0].signs,[-1,0]);
 const next=read('2026-12-30').next;
 assert.deepEqual(next.map(r=>r.signs),[[1],[-1]]);
 assert.deepEqual(read('2027-01-04').current,next);
 assert.equal(read('2027-04-01').current.length,0);
 const conflict=contractReader([{...group,conflicts:['2026-12-29']}],now);
 assert.deepEqual(conflict('2027-01-04').current.map(r=>r.id),['dram_price']);
 assert.equal(contractReader([{...group,label:'기업용 SSD'}],now)('2026-12-28').next.length,0);
});
test('replace paired slots only, retain zero endpoint, do not mix later reports',()=>{
 const rows=[{id:'dram_price',target:'2027-Q1',signs:[1]},{id:'nand_price',target:'2027-Q1',signs:[-1,0]}];
 const before=[['btc',1],['dram_price',1],['nand_price',1]];
 const estimate=v=>{assert.equal(new Set(v.map(([id])=>id)).size,v.length);return v.reduce((n,[,x])=>n+x,100);};
 assert.deepEqual(contractBounds(rows,before,estimate),{low:101,high:102});
 assert.equal(contractBounds(rows.slice(0,1),before,estimate),null);
 assert.equal(contractStudy([],'NDX'),null);
});
test('signed bands retain product and reported/forecast separation; revisions held',()=>{
 const row={product:'SSD',quarter:'2027-Q1',kind:'전망',published:'2026-12-29',lo:-8,hi:-3};
 const result=productBands([row,row,{...row,hi:-2},{...row,kind:'보고'},{...row,product:'DRAM'}]);
 assert.equal(result.length,3);
 assert.equal(result[0].conflict,true);
 assert.equal(result[2].hi,-3);
});

test('서버 DRAM 11월 전망판은 복원된 분기를 덮지 않고 두 인용을 한 번만 표시한다',async()=>{
 const {serverOutlook,serverRange}=await import('../src/phase25/chip-references.mjs');
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const {TF_SERVER_CONTRACT_SECONDARY:tf}=await import('../src/market/phase15-public-gap-followup.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 assert.deepEqual(serverOutlook().map(serverRange),['2027-Q1 +3~8%','2027-Q2 +0~5%']);
 const row={quarter:'2027-Q1',product:'DRAM',lo:0,hi:0,kind:'전망',published:'2026-12-29'};
 const bands=productBands([row,{...row,hi:5},{...row,quarter:'2027-Q2',product:'SSD'}]);
 assert.deepEqual(serverOutlook(bands).map(serverRange),['2027-Q2 +0~5%']);
 const refs=(id,day)=>trackerReference(id,null,null,day).comparisons.filter(r=>[tf.url,tf.corroboration.url].includes(r.url));
 const [first,second]=refs('dram_price','2026-11-30');
 assert.match(first.detail,/전분기 대비 2027-Q1 \+3~8% .*2027-Q2 \+0~5%.*전망\/2차 인용/);
 assert.doesNotMatch(first.detail,/기준일 이후/);
 assert.match(second.detail,/추가 관측 제외.*종전 판본.*\+5~10%.*\+3~8%.*기준일 이후 공개/);
 assert.equal(refs('nand_price','2026-12-29').length,0);
 for(const source of [tf.url,tf.source,tf.corroboration.url,tf.corroboration.source,tf.channelUrl,tf.primaryUrl])
  assert.ok(alternativeInput({id:'dram_price',rows:[{source}]}));
});

test('서버 DRAM 전망 범위 변동은 같은 분기만 계산하고 후속 보도 공개일과 복원 자료를 우선한다',async()=>{
 const {serverOutlook,serverRevisionNote}=await import('../src/phase25/chip-references.mjs');
 const {TF_SERVER_CONTRACT_SECONDARY:tf}=await import('../src/market/phase15-public-gap-followup.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const second=day=>trackerReference('dram_price',null,null,day).comparisons.find(c=>c.url===tf.corroboration.url);
 assert.doesNotMatch(second(tf.corroboration.published).detail,/하한 -2%p/);
 const checked=second('2026-12-02');
 assert.equal(checked.comparisonUrl,tf.url);
 assert.match(checked.detail,/2027-Q1 하한 -2%p · 상한 -2%p .*2027-Q2 하한 -3%p · 상한 -3%p.*실제 가격 변동 아님/);
 const partial=serverOutlook([{quarter:'2027-Q1',product:'DRAM',conflict:true}]);
 assert.doesNotMatch(serverRevisionNote(partial),/Q1/);
 assert.match(serverRevisionNote(partial),/Q2 하한 -3%p/);
 const rows=serverOutlook(),prior=tf.corroboration.prior;
 const edition=list=>({...tf,corroboration:{...tf.corroboration,prior:list}});
 assert.equal(serverRevisionNote(rows,edition([...prior].reverse())),serverRevisionNote(rows));
 assert.equal(serverRevisionNote(rows,edition([...prior,prior[0]])),undefined);
 assert.equal(serverRevisionNote(rows,edition(prior.slice(1))),undefined);
 assert.equal(serverRevisionNote(rows,{...tf,unit:'USD'}),undefined);
 assert.equal(serverRevisionNote(rows,{...tf,product:'SSD'}),undefined);
});
