import test from 'node:test';
import assert from 'node:assert/strict';
import {weeklyContext} from '../src/phase25/weekly-context.mjs';

function fixture(){
 const days=Array.from({length:22},(_,i)=>new Date(Date.UTC(2026,11,2+i)).toISOString().slice(0,10));
 const indices=new Map(['NDX','SPX'].map(symbol=>[symbol,days.map((date,i)=>({date,close:100+i}))]));
 const held=['on_rrp','srf','sofr','fed_treasuries','btc','fed_target_range'].map((id,i)=>({
  id,source:i<3?'Federal Reserve Bank of New York':i===4?'Coin Metrics':'Federal Reserve Board',classification:'보고'
 }));
 const items=new Map(held.map(({id,source},i)=>[id,{unit:['USD 백만','USD 백만','%','USD 백만','USD/BTC','%'][i],estimated:false,
  rows:(i===5?days.slice(0,1):days.filter((_,k)=>k%7===0)).map((date,k)=>({date,source,value:i===5?{lower:3,upper:4}:100+k}))}]));
 return {items,indices,run:()=>weeklyContext(items,indices)};
}
test('weekly comparison excludes the reference week and exposes aggregates only',()=>{
 const {run,items}=fixture();
 const study=run();
 assert.equal(study.n,2);
 assert.equal(study.groups[0].matches,6);
 assert.equal(study.groups[0].up,2);
 assert.equal(study.through,study.start);
 assert.ok(!JSON.stringify(study).includes('signs'));
 items.get('sofr').rows.at(-1).value=10;
 assert.equal(run().groups[0].matches,5);
});
test('no forward fill across gaps, duplicate rows or invalid sources',()=>{
 const {run,items,indices}=fixture();
 indices.get('SPX')[4].breakBefore=true;
 assert.equal(run().n,1);
 items.get('btc').rows[1].source='unknown';
 assert.equal(run(),null);
 const other=fixture();
 const rows=other.items.get('srf').rows;
 rows.push(rows[0]);
 assert.equal(other.run(),null);
});
