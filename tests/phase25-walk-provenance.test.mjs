import test from 'node:test';
import assert from 'node:assert/strict';
import {comparison,filterStudy} from '../src/phase25/walk-provenance.mjs';

const origin='2026-12-24';
const entry={source:'archive',basis:'2026-11',kind:'보고',published:'2026-12-23'};
function study(extra){
 const evidence=new Map(['us10y','usdkrw','wti','sp500','nasdaq100'].map(id=>[id,{...entry,fixed:true}]));
 for(const [id,row] of extra)evidence.set(id,{...entry,...row});
 return filterStudy(origin,evidence,extra.map(([id])=>[id,1]),rows=>rows.length);
}
test('prior releases exclude same day, undated and uncertain editions',()=>{
 const r=study([['vix',{}],['algo_buying',{kind:'추정'}],['btc',{published:origin}],['sofr',{published:null}]]);
 assert.deepEqual([r.publicOnly,r.reported,r.dated,r.observed,r.all],[0,1,2,4,4]);
 assert.equal(r.range,null);
 assert.equal(study([['btc',{}],['btc',{}]]),null);
 assert.equal(study([['sofr',{source:''}]]),null);
});
test('headline and core move together in release combinations',()=>{
 const r=study(['cpi_core','cpi_headline','gpu_price'].map(id=>[id,{uncertain:true}]));
 assert.deepEqual(r.range,{groups:['cpi','gpu'],base:0,min:0,max:3,better:0,worse:3,ties:0});
 assert.equal(r.datedCount,5);
});
test('hold uses every close while direction uses only the last observed horizon',()=>{
 const ctx={actual:[125,100],close:100,apply:list=>[110,list.length?99:105,120]};
 const r=comparison(ctx,[['btc',1]]);
 assert.ok(Math.abs(r.hold-10)<1e-9);
 assert.deepEqual([r.actual,r.publicOnly,r.all],['보합','상승','하락']);
 assert.equal(comparison({...ctx,actual:[0]},[]),null);
});
