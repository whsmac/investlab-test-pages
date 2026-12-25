import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewOfficialSepContexts} from '../src/analysis/phase2-official-sep-context.mjs';
const asOf='2026-12-25T00:00:00Z';
const row=(date,ticker='NDX')=>reviewOfficialSepContexts([{ticker,date}],{asOf}).rows[0];
test('official context only contains release from before selected date, not same-day/future info',()=>{
 assert.equal(row('2026-09-16').status,'no-release');
 const a=row('2026-09-17');assert.equal(a.release.date,'2026-09-16');assert.equal(a.targets.length,10);
 assert.equal(row('2026-12-09').release.date,'2026-09-16');
 const b=row('2026-12-10');assert.equal(b.release.date,'2026-12-09');
 assert.equal(b.targets.find(x=>x.metric==='federal_funds'&&x.target==='2026').median,4.1);
 assert.equal(row('2026-12-26').status,'future-context');
 assert.equal(row('2027-01-01').release,null);
 assert.equal(b.targets.find(x=>x.metric==='real_gdp'&&x.target==='2026').median,2.9);
 assert.ok(b.targets.every(t=>['2026','2027'].includes(t.target)));
});
test('index contexts share the same macro release only if cutoff matches; dates stay separate',()=>{
 const a=reviewOfficialSepContexts([{ticker:'SPX',date:'2026-12-10'},{ticker:'NDX',date:'2026-12-10'}],{asOf});
 assert.equal(a.rows.length,1);assert.deepEqual(a.rows[0].tickers,['NDX','SPX']);
 const b=reviewOfficialSepContexts([{ticker:'SPX',date:'2026-12-09'},{ticker:'NDX',date:'2026-12-10'}],{asOf});
 assert.deepEqual(b.rows.map(x=>[x.tickers,x.release.date]),[[['SPX'],'2026-09-16'],[['NDX'],'2026-12-09']]);
 for(const k of ['firstAvailableVerified','actualOutcomeVerified','marketForecast','modelEligible','alertEligible','externalRequest'])assert.equal(a[k],false);
 assert.equal(reviewOfficialSepContexts([],{asOf}).rows.length,0);
 assert.throws(()=>reviewOfficialSepContexts([{ticker:'NDX',date:'2026-02-30'}],{asOf}));
 assert.throws(()=>reviewOfficialSepContexts([{ticker:'QQQ',date:'2026-12-10'}],{asOf}));
 assert.throws(()=>reviewOfficialSepContexts([{ticker:'NDX',date:'2026-12-10'},{ticker:'NDX',date:'2026-12-09'}],{asOf}));
 assert.equal(reviewOfficialSepContexts([{ticker:'NDX',date:'2030-01-01'}],{asOf:'2030-01-02T00:00:00Z'}).rows[0].status,'no-target');
});
test('fixed forecast import evaluation time rejects context after import, not advanced browser clock',()=>{
 const r=reviewOfficialSepContexts([{ticker:'SPX',date:'2026-12-10'}],{asOf:'2026-12-09T22:00:00Z'});
 assert.equal(r.rows[0].status,'future-context');assert.equal(r.rows[0].release,null);
});
