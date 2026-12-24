import test from 'node:test';import assert from 'node:assert/strict';import {buildOperations,readiness,validateAttempt,validateOperations} from '../src/analysis/index-operations.mjs';import {summarizeIndexForward} from '../scripts/index-forward-protocol.mjs';
const ds=['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-07','2026-12-08','2026-12-09','2026-12-10'],rows=ds.map(date=>({date,close:100})),chart={series:{NDX:{status:'ok',rows},SPX:{status:'ok',rows}}},snapshotAt='2026-12-11T12:00:00.000Z';
const attempt={format:'INVESTLAB_INDEX_OPS_ATTEMPT_V1',runId:123,attempt:1,checkedAt:snapshotAt,jobStatus:'failure',steps:{prices:'success',legacy:'success',pattern:'success',macro:'failure',indexFreeze:'skipped',indexAppend:'skipped'},sources:{NDX:{status:'ok',last:ds.at(-1)},SPX:{status:'ok',last:ds.at(-1)},VIX:{status:'unavailable',last:null},TNX:{status:'unknown',last:null}}};
test('exclude latest not-yet-recorded session; detect interior gaps and due outcomes without inventing data',()=>{const r=buildOperations({records:{[ds[0]]:{},[ds[2]]:{}},outcomes:{},attempts:[attempt],chart,snapshotAt});assert.equal(r.coverage,'VERIFIED');assert.equal(r.missingTotal,5);assert.deepEqual(r.missingDates,[ds[1],...ds.slice(3,-1)]);assert.equal(r.evaluation[5].overdue,2);assert.equal(r.evaluation[10].overdue,0);assert.equal(r.latestAttempt.steps.macro,'failure');assert.equal(r.notificationsEnabled,false);assert.throws(()=>validateOperations({...r,private:'no'}));});
test('missing source or old archive returns unknown, not zero verified gaps',()=>{const x=buildOperations({records:{[ds[0]]:{}},outcomes:{},attempts:[],chart:{},snapshotAt});assert.equal(x.coverage,'SOURCE_UNAVAILABLE');assert.equal(x.evaluation[5].overdue,null);assert.equal(x.latestAttempt,null);assert.throws(()=>validateAttempt({...attempt,log:'secret'}));});
test('readiness never approves alerts and missing observations are not a failure score',()=>{const s=summarizeIndexForward({},{}),r=readiness(s,'NDX',20,20,5,true);assert.equal(r.length,6);assert.equal(r[1].state,'INSUFFICIENT');assert.equal(r[1].precision,null);assert.ok(r.every(x=>x.notificationsEnabled===false));});

import {compareIndexPublications} from '../src/analysis/index-operations.mjs';
function publications(){
 const summary=summarizeIndexForward({},{});
 const operations=buildOperations({records:{},outcomes:{},attempts:[],chart:{},snapshotAt});
 const history={records:[],totalRecords:0};
 return {summary,operations,history};
}
test('15 report dates compare archives, not the latest price session',()=>{
 const p=publications();
 assert.deepEqual(compareIndexPublications(p).differences,[]);
 p.operations.chartSession=ds[4];
 assert.deepEqual(compareIndexPublications(p).differences,[]);
 p.summary.recordCount=1;p.summary.latestSession=ds[0];
 assert.deepEqual(compareIndexPublications(p).differences,['last','count']);
});
test('15 incomplete history does not imply missing outcomes, but index end dates must agree',()=>{
 const p=publications();
 const one={outcomes:{5:{end:ds[6]},10:null,20:null}};
 p.history.records=[{session:ds[1],series:{NDX:one,SPX:structuredClone(one)}}];
 p.history.totalRecords=p.summary.recordCount=2;
 p.operations.archiveFirst=ds[0];p.operations.archiveLast=p.summary.latestSession=ds[1];
 for(const h of [5,10,20])p.operations.evaluation[h].pending=2;
 assert.deepEqual(compareIndexPublications(p).differences,[]);
 p.history.records[0].series.SPX.outcomes[5].end=ds[7];
 assert.deepEqual(compareIndexPublications(p).differences,['end-5']);
 p.history.totalRecords=1;
 assert.deepEqual(compareIndexPublications(p).differences,['first','end-5','count','completed-5']);
 p.operations.evaluation[10].pending=1;
 assert.deepEqual(compareIndexPublications({operations:p.operations}).differences,['operations-totals']);
});
