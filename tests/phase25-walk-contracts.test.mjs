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
