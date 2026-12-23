// Local archive replay. No price rows, case identifiers or account details in output.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {prepareResearchView} from '../src/analysis/pattern-research-view.mjs';
import {buildTechnicalFeatures,REQUESTED_MA_PERIODS,RESEARCH_MA_PERIODS,fixedPatternDistances} from '../src/analysis/technical-patterns.mjs';
import {freezePatternSnapshot,appendPatternCheckpoint,appendFixedPatternObservation,makePatternArchive,validatePatternArchive,fixedCohortChanges} from '../src/analysis/phase2-pattern-tracking.mjs';
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
for(const ticker of ['NDX','SPX']){
 const {rows,priceBasis}=data.series[ticker];
 const config={ticker,priceBasis,window:40,horizon:20,caseCount:5,method:'technical',maProfile:'requested',lookback:40,threshold:10,distanceLimit:8,source:data.source};
 let baseline,checkpoints=[],history=[];
 for(let n=12;n>=0;n--){
  const prefix=rows.slice(0,rows.length-n*20);
  const features=buildTechnicalFeatures(prefix,{includeVolume:false,maPeriods:RESEARCH_MA_PERIODS});
  const asOf=prefix.at(-1).date;
  const result=prepareResearchView(data,ticker,{...config,asOf,queryEnd:asOf,features,maPeriods:REQUESTED_MA_PERIODS,displayCount:config.caseCount,crashThresholdPct:config.threshold});
  assert.ok(result.matches.every(m=>m.outcomeEnd<result.queryStart));
  const snapshot=freezePatternSnapshot(result,config);
  if(!baseline){baseline=snapshot;continue;}
  checkpoints=appendPatternCheckpoint(baseline,checkpoints,snapshot);
  history=appendFixedPatternObservation(baseline,checkpoints,history,fixedPatternDistances(features,result,baseline.cases));
 }
 const changes=fixedCohortChanges(baseline,history);
 const packet=validatePatternArchive(JSON.parse(JSON.stringify(makePatternArchive(baseline,checkpoints,history))));
 assert.deepEqual(fixedCohortChanges(packet.baseline,packet.fixedHistory),changes);
 const totals={};
 for(const {counts:c} of changes){
  assert.equal(c.closer+c.same+c.farther+c.missing,baseline.cases.length);
  for(const [k,v] of Object.entries(c))totals[k]=(totals[k]??0)+v;
 }
 console.log(JSON.stringify({ticker,original:baseline.cases.length,checkpoints:changes.length,totals}));
}
