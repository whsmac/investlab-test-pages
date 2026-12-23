// Offline only. Feed research/history.json via stdin. Emit aggregate counts only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
import {classifyFuturePriceRegime,PRICE_REGIME_POLICY} from '../src/analysis/phase2-price-regime-review.mjs';

// A crossing is measured from the anchor close, never a running peak/trough.
assert.equal(PRICE_REGIME_POLICY.id,'endpoint-return-5pct-v1');
const threshold=PRICE_REGIME_POLICY.thresholdPct;
const series=['NDX','SPX'].map(ticker=>data.series[ticker].rows.filter(x=>x.date>='2024-01-01'));
assert.deepEqual(series[0].map(x=>x.date),series[1].map(x=>x.date));
function inspect(rows,start,horizon){
 const base=rows[start].close;
 const labels=rows.slice(start+1,start+horizon+1).map(({close})=>{
  const value=classifyFuturePriceRegime(base,close);
  const delta=(close-base)*100;
  assert.equal(value,delta>=threshold*base?'UP':delta<=-threshold*base?'DOWN':'SIDEWAYS');
  return value;
 });
 const first=labels.find(v=>v!=='SIDEWAYS')??null;
 const end=labels.at(-1);
 const result=!first?'inside':end==='SIDEWAYS'?'returned':first===end?'same':'opposite';
 if(!first)assert.equal(end,'SIDEWAYS');
 return {first,end,result};
}
for(const horizon of [5,10,20,60]){
 const counts=series.map(()=>({inside:0,same:0,returned:0,opposite:0}));
 let windows=0,equalEnd=0,differentFirst=0;
 for(let start=0;start+horizon<series[0].length;start+=horizon){
  const pair=series.map((rows,index)=>{
   const r=inspect(rows,start,horizon);
   counts[index][r.result]++;
   return r;
  });
  windows++;
  if(pair[0].end===pair[1].end){
   equalEnd++;
   if(pair[0].first!==pair[1].first)differentFirst++;
  }
 }
 for(const c of counts)assert.equal(Object.values(c).reduce((a,b)=>a+b,0),windows);
 console.log(JSON.stringify({horizon,windows,ndx:counts[0],spx:counts[1],equalEnd,differentFirst}));
}
