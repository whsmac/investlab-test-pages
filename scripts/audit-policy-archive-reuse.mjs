// 23-148: actual previously restored 12+6 study editions, not a replay of market prices.
// No DB access, no new data collection, no model or operational declaration.
import assert from 'node:assert/strict';
import {createAnalysisEdits} from './build-policy-archive-analysis-editions.mjs';
import {ANALYSIS_EDITIONS_RECORDED_AT,EXISTING_RESEARCH_CHECKPOINT,CURRENT_RESEARCH_CHECKPOINT,summarizeStoredResearchCoverage} from '../src/analysis/phase2-event-archive-preservation.mjs';
import {reviewNotebook,notebookSearchPriorArchive,notebookRelatedPriorEvents} from '../src/analysis/phase2-event-notebook.mjs';
import {restoreRevisionRows} from '../src/sync/event-revision-archive-store.mjs';
const a=await createAnalysisEdits(ANALYSIS_EDITIONS_RECORDED_AT),opts={consent:true,asOf:ANALYSIS_EDITIONS_RECORDED_AT};
assert.deepEqual(a.checkpoint,CURRENT_RESEARCH_CHECKPOINT);
const common={...opts,archiveId:'policy-alternatives-20261223',owner:'owner-placeholder'};
const old=(await restoreRevisionRows(a.rows.slice(0,12),{...common,checkpoint:EXISTING_RESEARCH_CHECKPOINT})).packet;
const full=(await restoreRevisionRows(a.rows,{...common,checkpoint:CURRENT_RESEARCH_CHECKPOINT})).packet;
const earlier=reviewNotebook(old,opts).records,current=reviewNotebook(full,opts).records,details=[];
for(const c of current.filter(r=>r.event.date==='2023-07-26')){
 const query='기존 2639차 사후 분석';
 // Explicitly retrospective: these actual notes were recorded in 2026, not available in 2023.
 const before=notebookSearchPriorArchive(earlier,c.event,{consent:true,query}),after=notebookSearchPriorArchive(current,c.event,{consent:true,query});
 assert.equal(before.items.length,0);
 assert.equal(after.items.length,4);
 assert.ok(after.items.every(i=>i.matchedVersions.length===1&&i.matchedVersions[0]===3&&i.event.date<c.event.date));
 assert.equal(after.sameTickerCount,2);assert.equal(after.otherTickerCount,2);
 const related=notebookRelatedPriorEvents(current,c.event,{consent:true});
 assert.equal(related.items.length,2);
 assert.ok(related.items.every(i=>i.event.ticker===c.event.ticker&&i.version===3));
 assert.equal(notebookSearchPriorArchive(current,c.event,{consent:false,query}).items.length,0);
 details.push({index:c.event.ticker,oldMatches:before.items.length,newMatches:after.items.length,matchedVersion:3,sameIndex:after.sameTickerCount,otherIndex:after.otherTickerCount,sameIndexRelated:related.items.length});
}
const coverage=summarizeStoredResearchCoverage(full,['NDX','SPX'].map(ticker=>({ticker,through:'2026-12-23'})),opts);
assert.equal(details.length,2);assert.equal(coverage.historicalCount,6);assert.equal(coverage.revisionCount,18);
assert.deepEqual(full.entries.slice(0,12),old.entries);
console.log(JSON.stringify({historicalCases:coverage.historicalCount,originalEditions:old.entries.length,currentEditions:full.entries.length,laterResearchReuses:details,sourceVerified:false,modelEligible:false,dbWrites:0}));
