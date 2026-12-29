// Read-only diagnosis. Takes a directory of phase 1 responses, never writes a decision.
import {readFileSync} from 'node:fs';
import {join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {loadPhase15} from '../src/market/phase15-model.mjs';
import {closeBriefing} from '../src/market/phase15-analytics.mjs';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
const coords=[
 ['phase1-close-date','value_source','sp500 nasdaq100 market_summary us10y wti'],
 ['account-date','value_source','dow nasdaq sox nasdaq100_futures vix hy_spread cnn_fear_greed'],
 ['h41-different-column','value_source','bank_reserves tga'],
 ['different-credit-definition','value_source','cdx_hy'],
 ['forecast-vintage','value_source','sp500_growth_margin nasdaq100_growth_margin'],
 ['unresolved-observation','value_source','usdkrw'],
 ['unresolved-observation','history_reference','us10y wti'],
 ['briefing-context','interpretation','market_summary fed_briefing'],
 ['inventory-quantity','value_source','inventory'],
 ['inventory-quantity','interpretation','inventory'],
 ['glossary-recheck','value_source','glossary'],
 ['glossary-recheck','interpretation','glossary']
];
export function reviewMap(ledger){
 const ids=[...INDICATORS.filter(x=>x.tracker),...SECTIONS].map(x=>x.id);
 const criteria=['presence','value_source','history_reference','interpretation','update','storage'];
 const want=ids.flatMap(id=>criteria.map(k=>id+'/'+k));
 assert.equal(want.length,354);
 assert.deepEqual(ledger.cells.map(x=>x.itemId+'/'+x.criterion).sort(),want.sort());
 const result=coords.flatMap(([reason,criterion,items])=>items.split(' ').map(itemId=>({itemId,criterion,reason})));
 assert.deepEqual(result.map(r=>r.itemId+'/'+r.criterion).sort(),ledger.cells.filter(r=>r.previous==='fail').map(r=>r.itemId+'/'+r.criterion).sort());
 return result;
}
export async function diagnose(dir){
 const ledger=JSON.parse(readFileSync('docs/phase15-b201-offline-evidence-20261229.json'));
 const get=file=>readFileSync(join(dir,file),'utf8');
 const state=await loadPhase15({today:new Date(),origin:'http://127.0.0.1:8765/market-trends.html',fetcher:async url=>{
  const file=basename(new URL(url).pathname);
  const content=file==='fomc-source-samples-20261215.json'?readFileSync('docs/phase2/'+file):get(file);
  return new Response(content,{headers:{'content-type':'application/json'}});
 }});
 assert.equal(Object.keys(state.errors).length,0);
 const {current,baseline,lines}=closeBriefing(state.items);
 assert.ok(current&&baseline&&lines.length>=2);
 const dates=Object.fromEntries(['sp500','nasdaq100','us10y','wti','usdkrw'].map(id=>[id,state.items.get(id).rows.at(-1).date]));
 const trend=JSON.parse(get('market-trends-public-review.json')).observations;
 const fx=JSON.parse(get('recent-usdkrw-history.json')).rows;
 const checks=[['us10y','^TNX','2026-12-21'],['wti','CL=F','2026-12-23'],['usdkrw','USDKRW','2026-12-24']].map(([id,ticker,day])=>{
  const orig=(id==='usdkrw'?fx:trend).filter(r=>r.ticker===ticker&&(r.trading_date||r.date)===day);
  const displayed=state.items.get(id).rows.filter(r=>r.date===day);
  assert.equal(orig.length,1);assert.equal(displayed.length,1);
  if(id==='usdkrw'){
   const primary=JSON.parse(get('portfolio-public-history.json')).rows.filter(r=>r.ticker===ticker&&r.date===day);
   assert.equal(primary.length,1);
   return {id,day,ticker,selectedSource:displayed[0].source,primaryMatches:primary[0].close===displayed[0].value,
    sameDaySourcesDiffer:primary[0].close!==orig[0].close};
  }
  return {id,day,ticker,sourceEqualsModel:Math.abs(Number(orig[0].close_price??orig[0].close)-displayed[0].value)<1e-8};
 });
 return {formalResult:null,prior:ledger.summary.prior,slots:ledger.cells.length,dates,briefing:{current,baseline,included:lines.map(r=>r.id)},checks,review:reviewMap(ledger)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await diagnose(process.argv[2]),null,2));
