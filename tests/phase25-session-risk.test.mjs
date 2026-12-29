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
import {ctaDirection,futuresDirection} from '../src/phase25/session-conditions.mjs';
import {MUSE_PUBLIC_SOURCES} from '../src/market/phase15-muse-public-reference.mjs';
const now=new Date('2026-12-29T13:00Z');
test('CTA needs matching one-month directions and article, excludes separate flat context',()=>{
 const rows=['down','up','flat-context'].map(scenario=>({scenario,value:scenario==='flat-context'?-10:1,
  id:'algo_buying',edition:'same',horizon:'1m',target:'미국 주식',unit:'USD billion',
  url:MUSE_PUBLIC_SOURCES.algo_buying[1],publishedOn:'2026-12-22',memoDate:null,
  classification:'reported-conditional-model-forecast'}));
 const read=patch=>ctaDirection({status:'ready',rows:[{...rows[0],...patch},...rows.slice(1)]},now);
 assert.equal(read({}).sign,1);
 for(const bad of [{scenario:'up'},{horizon:'1w'},{value:-2},{value:0},{edition:'other'},{url:'elsewhere'}])assert.equal(read(bad),null);
});
test('NQ secondary files are one signal only with a common prior, direction and reviewed discrepancy',()=>{
 const files=[['nq-b151',15,'2026-12-04'],['nq-b160',2010,'2019-01-02']].map(([key,n,start])=>{
  const {source,url}=LOCAL_HISTORY_SPECS[key];
  const rows=Array.from({length:n},(_,i)=>({source,sourceUrl:url,value:100,
   date:i<n-2?new Date(Date.parse(start)+86400000*i).toISOString().slice(0,10):dates[i-n+2]}));
  return {key,proof:'exact-receipt',rows};
 });
 const read=()=>futuresDirection(files,dates,now);
 files[0].rows.at(-1).value=130;files[1].rows.at(-1).value=104;
 assert.equal(read().sign,1);
 files[0].rows.at(-1).value=120;files[1].rows.at(-1).value=94;
 assert.equal(read(),null);
 files[0].rows.at(-1).value=130;files[1].rows.at(-1).value=104;
 files[1].rows.at(-2).value=99;
 assert.equal(read(),null);
});

test('v34 pairs lagged windows without the final day, private rows, gaps or unconfirmed flows',async()=>{
 const {laggedWindow,windowScore,laggedReaders}=await import('../src/phase25/lagged-history.mjs');
 const days=Array.from({length:20},(_,i)=>new Date(Date.parse('2026-01-01')+86400000*i).toISOString().slice(0,10));
 const credit=new Map(days.map((d,i)=>[d,{value:100-i}]));
 const flow=new Map(days.map(d=>[d,{value:1}]));
 const read=()=>laggedWindow(days,19,credit,flow);
 const initial=read();
 assert.deepEqual(windowScore(initial,initial),{paired:18,factor:1.5});
 credit.delete(days.at(-1));flow.delete(days.at(-1));
 assert.deepEqual(read(),initial);
 credit.get(days[2]).private=true;
 flow.get(days[4]).value=0;
 flow.get(days[5]).provisional=true;
 flow.get(days[6]).modelEligible=false;
 flow.delete(days[7]);
 assert.equal(windowScore(initial,read()).paired,12);
 flow.delete(days[8]);
 assert.equal(windowScore(initial,read()),null);
 assert.equal(laggedReaders(sample(),dates,new Map([['btc_etf',{rows:[{}]}]]),new Date('2026-12-29T12:00Z')),null);
 const disputed=days.map(d=>d.replace('2026-01','2026-08'));
 const f=new Map(disputed.map(d=>[d,{value:1}]));
 assert.ok(laggedWindow(disputed,19,f,f).every(d=>d.flow===null));
});

test('v50 excludes the latest vote from its own confirmation, missing pairs keep their share',async()=>{
 const {flowConfirmation}=await import('../src/phase25/lagged-history.mjs');
 const sample=Array.from({length:18},(_,i)=>({spread:1,flow:i===17?-1:1}));
 assert.deepEqual(flowConfirmation(sample),{pairs:17,hy_spread:1,btc_etf:0});
 for(let i=0;i<5;i++)sample[i].flow=null;
 assert.equal(flowConfirmation(sample).hy_spread,12/17);
 sample[5].spread=null;
 assert.equal(flowConfirmation(sample),null);
});

test('v51 uses UTC prior day and drops missing, zero and broken observations',async()=>{
 const {bitcoinContext}=await import('../src/phase25/lagged-history.mjs');
 const dates=Array.from({length:20},(_,i)=>new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10));
 const item={archiveCoverage:{complete:true},estimated:false,rows:dates.map((date,i)=>({date,value:10000+i,source:'Coin Metrics'}))};
 const chunk={key:'btc-b147',proof:'exact-receipt',rows:dates.map(date=>({date,value:1}))};
 const read=()=>bitcoinContext(item,chunk,dates);
 assert.equal(read().inflow.up,18);
 chunk.rows[2].value=0;item.rows[4].breakBefore=true;item.rows.splice(6,1);
 assert.equal(read().inflow.up,14);
 assert.doesNotMatch(JSON.stringify(read()),/1000/);
 item.archiveCoverage.complete=false;
 assert.equal(read(),null);
});
