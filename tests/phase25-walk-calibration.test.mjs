import test from 'node:test';
import assert from 'node:assert/strict';
import {commonMove,rollingCalibration,comparisonStats} from '../src/phase25/walk-calibration.mjs';
import {dailyCases} from '../src/phase25/walk-direction.mjs';

const day=i=>new Date(Date.UTC(2026,9,1+i)).toISOString().slice(0,10);
function sample(n){
 return Array.from({length:n},(_,i)=>({
  origin:day(i),last:day(i+1),
  daily:{hold:{value:100},publicOnly:{value:101},actual:1,settlement:102,
   cases:Array.from({length:3},()=>({dated:{value:101},all:{value:102}}))}
 }));
}
test('coverage disagreement keeps the close and partial CTA cannot impersonate three cases',()=>{
 const r=sample(1)[0].daily;
 assert.equal(commonMove(r),101);
 r.cases[1].all.value=99;
 assert.equal(commonMove(r),100);
 r.cases=r.cases.slice(0,1);
 assert.equal(commonMove(r),null);
});
test('rolling windows can use one pair without a CTA print, fixed comparisons cannot',()=>{
 const w={rolling:true,origin:day(5),last:day(6),start:day(2),end:day(3),votes:[['btc',1]],
  extension:{market:[],edition:{votes:[],optional:[],cta:null}}};
 const used=['us10y','usdkrw','wti','sp500','nasdaq100'].map(id=>({id,date:day(5),previousDate:day(4),source:'fixture'}));
 const read=()=>dailyCases(Array(21).fill(100),101,102,w,used);
 w.rolling=false;
 assert.equal(read(),null);
 w.rolling=true;
 assert.equal(read().withoutCTA,true);
 w.historical=true;
 const r=read();
 assert.equal(r.count,6);
 assert.equal(r.cases.length,1);
 assert.equal(commonMove(r),101);
});
test('settlement cannot change its own forecast or historical band',()=>{
 const s=sample(32);
 const a=rollingCalibration(s).rows;
 assert.equal(a.length,12);
 assert.equal(a[9].low,null);
 assert.equal(a[10].value,101);
 assert.equal(a[10].low,100);
 s[30].daily.settlement=90;s[30].daily.actual=-1;
 const b=rollingCalibration(s).rows;
 assert.equal(b[10].value,a[10].value);
 assert.equal(b[10].low,a[10].low);
 assert.ok(b[11].weight<1);
 assert.equal(comparisonStats(a,'value').covered,2);
 assert.ok(b[11].high<b[11].actual);
 assert.equal(comparisonStats(b,'value').covered,0);
});
test('reject duplicate dates and pending settlement, never score an open interval',()=>{
 const s=sample(21);
 assert.equal(rollingCalibration([...s,s[20]]),null);
 delete s[20].last;
 assert.equal(rollingCalibration(s),null);
 delete s[20].daily.settlement;s[20].daily.actual=null;
 const r=rollingCalibration(s);
 assert.equal(r.rows.length,0);
 assert.equal(r.next.value,101);
});
