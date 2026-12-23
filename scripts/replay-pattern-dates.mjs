// Local archive replay. No price rows, case identifiers or account details in output.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {prepareResearchView} from '../src/analysis/pattern-research-view.mjs';
import {buildTechnicalFeatures,REQUESTED_MA_PERIODS,RESEARCH_MA_PERIODS} from '../src/analysis/technical-patterns.mjs';
import {freezePatternSnapshot,makePatternArchive,validatePatternArchive,fixedCohortChanges} from '../src/analysis/phase2-pattern-tracking.mjs';
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
import {advancePatternArchive} from './advance-pattern-archive.mjs';
import {replayPatternDates} from '../src/analysis/phase2-pattern-replay.mjs';
import {patternSearchFrom} from '../src/analysis/phase2-pattern-window.mjs';
for(const ticker of ['NDX','SPX']){
 const {rows,priceBasis}=data.series[ticker];
 const config={ticker,priceBasis,window:40,horizon:20,caseCount:5,method:'technical',maProfile:'requested',lookback:40,threshold:10,distanceLimit:8,source:data.source};
 function snapshot(n){
  const prefix=rows.slice(0,rows.length-n),asOf=prefix.at(-1).date;
  const features=buildTechnicalFeatures(prefix,{includeVolume:false,maPeriods:RESEARCH_MA_PERIODS});
  const result=prepareResearchView(data,ticker,{...config,asOf,queryEnd:asOf,features,maPeriods:REQUESTED_MA_PERIODS,displayCount:config.caseCount,crashThresholdPct:config.threshold,searchFrom:patternSearchFrom(asOf,config.lookback)});
  return freezePatternSnapshot(result,config);
 }
 const baseline=snapshot(30),current=snapshot(0);
 const empty=makePatternArchive(baseline,[],[]);
 const part=await replayPatternDates(data,empty,snapshot(25));
 const restored=validatePatternArchive(JSON.parse(JSON.stringify(part)));
 const prior=structuredClone(data);
 const series=prior.series[ticker];
 series.rows=series.rows.slice(0,-25);
 series.count=series.rows.length;
 series.last=series.rows.at(-1).date;
 const {archive:complete,added}=await advancePatternArchive(restored,prior,data);
 assert.equal(added,25);
 assert.equal((await advancePatternArchive(complete,data,data)).added,0);
 prior.series[ticker].rows[1].close+=1;
 await assert.rejects(advancePatternArchive(restored,prior,data),/시세 변경/);
 assert.deepEqual(complete.baseline,baseline);
 assert.deepEqual(complete.fixedHistory.slice(0,5),part.fixedHistory);
 assert.deepEqual(complete.checkpoints.map(s=>s.queryEnd),rows.slice(-30).map(r=>r.date));
 for(const s of complete.checkpoints)assert.ok(s.cases.every(m=>m.outcomeEnd<s.queryStart));
 assert.deepEqual(complete.checkpoints[14],snapshot(15));
 const altered=structuredClone(data);
 altered.series[ticker].rows.at(-31).close*=1.01;
 await assert.rejects(replayPatternDates(altered,part,current));
 await assert.rejects(replayPatternDates(data,part,current,()=>{throw Error('cancel');}),/cancel/);
 await assert.rejects(replayPatternDates(data,complete,current),/늦은/);
 await assert.rejects(replayPatternDates(data,makePatternArchive(snapshot(31),[],[]),current),/한도/);
 assert.deepEqual(restored,part);
 const changes=fixedCohortChanges(baseline,complete.fixedHistory);
 const totals={};
 for(const {counts} of changes)for(const [k,v] of Object.entries(counts))totals[k]=(totals[k]??0)+v;
 console.log({ticker,original:baseline.cases.length,dates:changes.length,totals});
}
