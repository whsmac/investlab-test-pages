import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {auditIndexStudyReadiness} from '../scripts/audit-index-history.mjs';
const c={format:'INVESTLAB_INDEX_CALENDAR_CANDIDATE_V1',timezone:'America/New_York',calendar:'XNYS_PROXY',sourceRef:'synthetic fixture',calendarVerified:false};
const opts={localResearchConfirmed:true};
const file=(ticker,csv)=>({csv,metadata:{ticker,priceBasis:'index_close',currency:'USD',sourceUrl:'https://example.invalid/history',sourceName:'synthetic fixture',acquiredDate:'2026-12-10',rightsScope:'LOCAL_RESEARCH_DECLARED',rightsEvidenceRef:'synthetic only',fileSha256:createHash('sha256').update(csv).digest('hex')}});
test('905 disjoint capacity does not count overlapping windows as independent',()=>{
 const sessions=Array.from({length:12},(_,i)=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10)).filter(d=>![0,6].includes(new Date(d).getUTCDay()));
 const calendar={...c,start:sessions[0],end:sessions.at(-1),sessions};
 const csv=missing=>'date,close\n'+sessions.map((d,i)=>d+','+(missing.includes(i)?'.':'100')).join('\n');
 const studies=[{id:'disjoint',start:calendar.start,end:calendar.end,lookback:2,horizon:1}];
 const r=auditIndexStudyReadiness(calendar,{NDX:file('NDX',csv([])),SPX:file('SPX',csv([4]))},{...opts,studies}).studies[0];
 assert.equal(r.lanes.NDX.potentialOverlappingWindows,8);assert.equal(r.lanes.NDX.potentialDisjointWindows,3);
 assert.equal(r.lanes.SPX.potentialOverlappingWindows,5);assert.equal(r.lanes.common.potentialDisjointWindows,2);
 assert.equal(r.independentSampleCount,null);assert.equal(r.backtestEligible,false);
 const x=auditIndexStudyReadiness(calendar,{NDX:file('NDX',csv([])),SPX:file('SPX',csv([4]))},{...opts,studies:[{...studies[0],start:'2023-12-29'}]}).studies[0];assert.equal(x.lanes.common.potentialDisjointWindows,null);
});
