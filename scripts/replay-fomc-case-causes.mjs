// Offline only. Feed research/history.json via stdin. Emit aggregate counts only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
import {compareMarketCases,CASE_COMPARE_FORMAT} from '../src/analysis/phase2-market-case-compare.mjs';
import {compareCauseNotes,priorReturnVolatility} from '../src/analysis/phase2-case-causes.mjs';
const {records}=JSON.parse(readFileSync(new URL('../docs/phase2/fomc-source-samples-20261215.json',import.meta.url)));
const date=r=>new Date(r.publishedAt).toISOString().slice(0,10);
const base=records.find(r=>date(r)==='2023-07-26');
assert.equal(base.action,'hike');
const sample=records.filter(r=>date(r)<=date(base));
const anchors=sample.filter(r=>date(r)<date(base)).map(r=>({id:'FOMC-'+date(r),date:date(r)}));
const notes=sample.filter(r=>['hike','cut'].includes(r.action)).map(r=>({
 date:date(r),domain:'R02',hypothesis:'정책금리 인상에 따른 긴축 압력',
 stance:r.action==='hike'?'support':'counter',source:r.statementUrl,availableDate:date(r)
}));
// Release dates in the sample are useful for retrospective comparison only.
// Do not generate a point-in-time vintage or infer historical availability.
const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I06',sourceId:'FOMC',unit:'percent',maxAgeDays:90}],records:[]};
const opts={asOf:'2026-12-23T00:00:00Z',consent:true};
for(const ticker of ['NDX','SPX']){
 const packet={format:CASE_COMPARE_FORMAT,ticker,comparisonDate:date(base),anchors,horizon:20,thresholdPct:5,rules:[{indicatorId:'I06',direction:'increasing'}],risk};
 const input={series:{[ticker]:{status:'ok',rows:data.series[ticker].rows}}};
 const result=compareMarketCases(packet,input,opts);
 const review=compareCauseNotes(result,notes,opts);
 for(const [i,c] of result.cases.entries()){
  const item=review.cases[i];
  const action=sample.find(r=>date(r)===c.date).action;
  assert.equal(item.id,c.id);
  assert.equal(item.prior.comparable,false);
  assert.equal(item.all.pairs[0]?.relation??null,({hike:'support',cut:'mixed',hold:null})[action]);
  assert.equal(c.pathComparison.unknownChecks,6);
  assert.ok(c.pricePathComparison.every(p=>p.status==='complete'&&!p.overlap));
  for(const p of c.pricePathComparison){
   for(const [path,day] of [[p.historical,c.date],[p.current,result.comparisonDate]]){
    const rows=data.series[ticker].rows.filter(r=>r.date<day).slice(-p.window);
    const changes=rows.slice(1).map((r,j)=>100*(r.close-rows[j].close)/rows[j].close);
    const mean=changes.reduce((a,b)=>a+b,0)/changes.length;
    const sd=Math.sqrt(changes.reduce((a,b)=>a+(b-mean)**2,0)/(changes.length-1));
    assert.ok(Math.abs(priorReturnVolatility(path)-sd)<1e-9);
   }
  }
  console.log(ticker,c.date,action,...c.pricePathComparison.map(p=>[p.sameSteps,p.totalSteps,p.meanAbsoluteGapPct.toFixed(2),p.maSideRelation,priorReturnVolatility(p.historical).toFixed(2),priorReturnVolatility(p.current).toFixed(2)].join('/')),item.all.pairs[0]?.relation??'unknown');
 }
 assert.equal(result.modelEligible,false);
 assert.equal(review.causalityVerified,false);
}
