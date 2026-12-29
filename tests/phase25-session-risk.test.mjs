import test from 'node:test';
import assert from 'node:assert/strict';
import {riskSignals,sensitivity} from '../src/phase25/session-risk.mjs';
import {LOCAL_HISTORY_SPECS} from '../src/market/phase15-local-history-compare.mjs';
const dates=['2026-12-23','2026-12-24','2026-12-28'];
function sample(){
 return [['fred-hy_spread-b194','2023-12-29',784],['btc-b147','2024-01-11',758]].map(([key,start,count])=>{
  const {source,url}=LOCAL_HISTORY_SPECS[key];
  const rows=Array.from({length:count},(_,i)=>({source,sourceUrl:url,value:count-i,
   date:i<count-2?new Date(Date.parse(start)+86400000*i).toISOString().slice(0,10):dates[i-count+2]}));
  return {key,proof:'exact-receipt',rows};
 });
}
const read=files=>riskSignals(files,dates,new Date('2026-12-29T12:00Z'));
test('verified lagged observations are separate from account reports and prices',()=>{
 const signals=read(sample());
 assert.deepEqual(signals.map(s=>[s.id,s.sign]),[['hy_spread',1],['btc_etf',1]]);
 assert.deepEqual(sensitivity(100,[96,100,104],signals),[97,100,104]);
 assert.ok(signals.every(r=>!('value' in r)&&r.date===dates[1]));
});
test('no roll forward, missing, uncertain, duplicate or unverified editions',()=>{
 for(const edit of [c=>c.pop(),c=>c.push(c[0]),c=>c[1].proof='direct-api',c=>c[1].rows.at(-1).value=0,
  c=>c[0].rows.at(-1).modelEligible=false,c=>c[1].rows.at(-1).provisional=true,
  c=>c[0].rows.at(-1).source='different',c=>c[0].rows.shift()]){
  const files=sample();edit(files);assert.equal(read(files),null);
 }
 assert.equal(riskSignals(sample(),dates,new Date('2026-12-28')),null);
 assert.equal(riskSignals(sample(),[...dates,'2026-12-29'],new Date('2026-12-30')),null);
});
