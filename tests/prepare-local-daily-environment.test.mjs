import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareDailyEnvironment,parseDailyMacro,parseTreasuryYield} from '../scripts/prepare-local-daily-environment.mjs';
import {auditShortEnvironmentCoverage} from '../src/analysis/short-environment-matching.mjs';
const sessions=['2024-01-02','2024-01-03','2024-01-04','2024-01-05','2024-01-08'];
const c={format:'INVESTLAB_INDEX_CALENDAR_CANDIDATE_V1',start:sessions[0],end:sessions.at(-1),timezone:'America/New_York',calendar:'XNYS_PROXY',sourceRef:'synthetic fixture',sessions,calendarVerified:false};
const y='observation_date,DGS10\n2024-01-02,4.0\n2024-01-03,\n2024-01-04,4.2\n2024-01-05,4.3\n2024-01-06,4.4\n2024-01-08,4.5\n';
const v='observation_date,VIXCLS\n2024-01-02,15\n2024-01-03,16\n2024-01-04,.\n2024-01-05,18\n2024-01-06,19\n2024-01-08,20\n';
test('daily input joins exact sessions and existing prior-session matcher, no future or missing fill',()=>{
 const d=prepareDailyEnvironment(y,v,c,'2024-01-05',{localResearchConfirmed:true});
 assert.deepEqual(d.map(r=>r.date),['2024-01-02','2024-01-05']);
 const r=auditShortEnvironmentCoverage(sessions,d,[]);
 assert.equal(r.total.dailyAvailable,2);assert.equal(r.total.bothAvailable,0);assert.equal(r.modelEligible,false);
});
test('reject incorrect header, duplicate and invalid values and missing permission',()=>{
 assert.throws(()=>parseDailyMacro(v,'DGS10'));
 assert.throws(()=>parseDailyMacro('observation_date,VIXCLS\n2024-01-02,0','VIXCLS'));
 assert.throws(()=>parseDailyMacro('observation_date,DGS10\n2024-01-02,4\n2024-01-02,5','DGS10'));
 assert.throws(()=>prepareDailyEnvironment(y,v,c,'2024-01-05'));
});

test('direct Treasury yield CSV uses named 10-year column, handles descending dates and missing',()=>{
 const raw='"Date","2 Yr","10 Yr","30 Yr"\n01/05/2024,3.9,4.3,4.6\n01/04/2024,3.8,N/A,4.5\n01/02/2024,3.7,4.0,4.4\n';
 assert.deepEqual([...parseTreasuryYield(raw)],[['2024-01-02',4],['2024-01-04',null],['2024-01-05',4.3]]);
 const d=prepareDailyEnvironment(raw,v,c,'2024-01-05',{localResearchConfirmed:true,yieldSource:'treasury'});
 assert.deepEqual(d.map(x=>[x.date,x.yieldPct]),[['2024-01-02',4],['2024-01-05',4.3]]);
 assert.throws(()=>prepareDailyEnvironment(raw,v,c,'2024-01-05',{localResearchConfirmed:true}));
 assert.throws(()=>parseTreasuryYield('Date,2 Yr\n01/02/2024,4'));
 assert.throws(()=>parseTreasuryYield('Date,10 Yr\n01/02/2024,4\n01/02/2024,5'));
});
