// Compare two existing retrospective pattern displays. No issued forecast,
// deployment, actual availability timestamps, or model performance claims.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {marketDateGroups} from '../src/analysis/phase2-statement-dates.mjs';
import {prepareResearchView} from '../src/analysis/pattern-research-view.mjs';
import {forecastDateDetail} from '../src/analysis/phase2-forecast-view.mjs';
import {buildTechnicalFeatures,RESEARCH_MA_PERIODS,REQUESTED_MA_PERIODS} from '../src/analysis/technical-patterns.mjs';
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
for(const ticker of ['NDX','SPX']){
 const {rows}=data.series[ticker];
 const scope={ticker,from:'2024-01-01',to:'2024-12-31',asOf:'2026-12-24T00:00:00Z'};
 const observed=rows.map(r=>({date:r.date,value:r.close}));
 const events=marketDateGroups({...scope,observed}).flat();
 assert.equal(events.length,3);
 let verified=0;
 for(const e of events){
  const pos=rows.findIndex(r=>r.date===e.date);
  assert.ok(pos>40);
  const prefix=rows.slice(0,pos-4),base=prefix.at(-1);
  const features=buildTechnicalFeatures(prefix,{includeVolume:false,maPeriods:RESEARCH_MA_PERIODS});
  const dates=rows.slice(pos-4,pos+6).map(r=>r.date);
  const series=['price','technical'].map(method=>{
   const result=prepareResearchView(data,ticker,{window:40,horizon:10,queryEnd:base.date,asOf:base.date,
    method,features,maPeriods:REQUESTED_MA_PERIODS,searchFrom:'2000-01-01',displayCount:5});
   assert.ok(result.matches.every(m=>m.outcomeEnd<result.queryStart));
   assert.equal(result.modelEligible,false);
   assert.equal(result.future.length,11);
   const visiblePoints=result.future.slice(1).map((p,i)=>({date:dates[i],predicted:base.close*(1+p.median/100)}));
   return {seriesId:method,modelId:method,version:1,visiblePoints};
  });
  const view={dates,observed:observed.slice(pos-4,pos+6),series};
  const detail=forecastDateDetail(view,e.date);
  assert.equal(detail.observed,e.value);
  for(const path of series){
   const point=detail.forecasts.find(x=>x.modelId===path.modelId);
   assert.equal(point.predicted,path.visiblePoints[4].predicted);
   assert.ok(Number.isFinite(point.predicted));
   verified++;
  }
  assert.equal(marketDateGroups({...scope,observed,baseDate:base.date}).flat().some(x=>x.date===e.date),false);
  series[0].visiblePoints.splice(4,1);
  const sparse=forecastDateDetail(view,e.date);
  assert.equal(sparse.forecasts[0].predicted,null);
  assert.equal(sparse.forecasts[1].predicted,detail.forecasts[1].predicted);
 }
 console.log({ticker,releaseDates:events.length,retrospectivePoints:verified,issued:0});
}
