import test from 'node:test';import assert from 'node:assert/strict';
import {reviewCorporateDefaultLead as review} from '../src/analysis/phase2-corporate-default-lead.mjs';
const at=d=>d+'T20:00:00Z';
function packet(){
 const quarters=['2023-Q4','2024-Q1','2024-Q2','2024-Q3','2024-Q4'],dates=['2024-01-05','2024-04-05','2024-07-05','2024-10-05','2025-01-05'];
 const rec=(id,publishedAt)=>({id,publishedAt,availableAt:publishedAt,sourceUrl:'https://example.org/'+id,sourceVersion:'v1'});
 const sessions=dates.slice(1).flatMap(date=>Array.from({length:6},(_,i)=>{const x=new Date(Date.parse(date+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);return {date:x,closeAt:at(x)}}));
 const paths=[[100,97,90,92,95,98],[100,101,102,100,99,101],[100,99,98,95,90,88],[100,101,102,103,104,105]];
 return {format:'INVESTLAB_CORPORATE_DEFAULT_LEAD_LOCAL_V1',classification:'synthetic',definition:{seriesId:'corp',population:'US-corporate',ratingBucket:'HY',instrument:'issuer-all-debt',ratePeriod:'trailing-12-months',denominatorKind:'issuer-count',defaultDefinitionId:'v1',providerId:'fixture'},design:{windows:quarters.slice(1).map((quarter,i)=>({quarter,anchorAt:dates[i+1]+'T10:00:00Z'})),horizonSessions:5,increaseThresholdPp:1,downsideThresholdPct:8,calendarId:'declared-fixture',indexProviders:{NDX:'n',SPX:'s'}},defaults:quarters.map((quarter,i)=>({...rec('d'+i,dates[i]+'T09:00:00Z'),seriesId:'corp',quarter,kind:'observed',defaultCount:[1,3,5,5,5][i],denominatorCount:100,forecastRatePct:null})),sessions,prices:['NDX','SPX'].flatMap(ticker=>sessions.map((s,i)=>({...rec(ticker+i,s.closeAt),ticker,providerId:ticker==='NDX'?'n':'s',date:s.date,basis:'price-index-close',close:paths[Math.floor(i/6)][i%6]})))}
}
const run=(p=packet(),asOf='2025-02-01T00:00:00Z')=>review(p,{consent:true,asOf});
test('common sample confusion matrix, return, drawdown and lead',()=>{const x=run(),s=x.summaries[0];assert.equal(x.commonCount,4);assert.deepEqual([s.tp,s.fp,s.fn,s.tn],[1,1,1,1]);assert.equal(s.hitRatePct,50);assert.equal(s.falseAlarmSharePct,50);assert.equal(s.missRatePct,50);assert.equal(s.meanLeadCalendarDays,2);assert.equal(s.meanLeadSessions,2);assert.equal(x.audit[0].indices[0].maxDrawdownPct,-10);assert.ok(Math.abs(x.audit[0].indices[0].returnPct+2)<1e-9);assert.equal(x.modelEligible,false)});
test('forecasts cannot replace observations; future revisions excluded',()=>{const p=packet(),before=run(p).audit[0];p.defaults.push({...p.defaults[1],id:'forecast',kind:'forecast',defaultCount:null,denominatorCount:null,forecastRatePct:6});p.defaults.push({...p.defaults[1],id:'late',publishedAt:'2024-04-06T09:00:00Z',availableAt:'2024-04-06T09:00:00Z',defaultCount:99});const x=run(p);assert.deepEqual(x.audit[0],before);assert.equal(x.forecastExcludedCount,1)});
test('one missing index excludes both from common metrics; pending never scored',()=>{const p=packet();p.prices.find(x=>x.id==='SPX2').close=null;const x=run(p);assert.equal(x.commonCount,3);assert.equal(x.audit[0].status,'index-input-incomplete');assert.equal(x.summaries[0].tp,0);assert.equal(run(packet(),'2024-04-06T00:00:00Z').audit[0].status,'outcome-pending-or-calendar-incomplete')});
test('ambiguous latest and absent denominator excluded or rejected',()=>{const p=packet();p.defaults.push({...p.defaults[1],id:'dup'});assert.equal(run(p).audit[0].current.status,'ambiguous-latest');const q=packet();q.defaults[1].denominatorCount=0;assert.throws(()=>run(q))});
test('no consent, sovereign substitution, total-return substitution, overlapping windows and invalid thresholds rejected',()=>{for(const mutate of [p=>p.definition.population='sovereign',p=>p.prices[0].basis='total-return',p=>{p.design.horizonSessions=10},p=>p.design.increaseThresholdPp=0]){const p=packet();mutate(p);assert.throws(()=>run(p))}assert.throws(()=>review(packet(),{asOf:'2025-02-01T00:00:00Z'}))});
import {pairedIndexOutcomes} from '../src/analysis/phase2-corporate-default-lead.mjs';
test('single-index drop never counts as a shared lead; incomplete paths remove both',()=>{
 const p=packet();
 for(const r of p.prices.filter(x=>x.ticker==='SPX').slice(0,6))r.close=100;
 const [yes,no]=pairedIndexOutcomes(run(p));
 assert.equal(yes.ndxOnly,1);assert.equal(yes.rows[0].leadGap,null);
 assert.ok(yes.rows[0].drawdownGapPp<0);
 assert.equal(no.rows[0].leadGap,0);
 p.prices.find(x=>x.id==='SPX2').close=null;
 assert.equal(pairedIndexOutcomes(run(p))[0].ndxOnly,0);
});
