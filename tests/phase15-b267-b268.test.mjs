import test from 'node:test';
import assert from 'node:assert/strict';
import {intakeRoutePlan,intakeRouteRow} from '../src/market/phase15-intake-route-plan.mjs';
import {coveredPostCloseFile} from '../scripts/phase15-account-collect.mjs';
import {dailyReviewWorklist} from '../src/market/phase15-daily-review.mjs';
test('B267 every historical tracker ID has a distinct current prepared route without altering original daily review IDs',()=>{
 const p=intakeRoutePlan();assert.equal(p.length,47);
 assert.deepEqual(p.map(r=>r.id),dailyReviewWorklist().map(r=>r.id));
 assert.ok(p.every(r=>r.source&&r.execution.includes('미실행')));
 assert.equal(intakeRouteRow('vix').accountFeeds[0],'yvix');
 assert.equal(intakeRouteRow('sp500').reuseRoute,'market-indices');
 assert.equal(intakeRouteRow('fear_greed').recurringRoute,'crypto-fng');
 assert.equal(intakeRouteRow('gold'),null);
 assert.match(intakeRouteRow('nasdaq100_growth_margin').scope,/순이익률 전망 미확보/);
});
test('B268 full-history ETF and sentiment requests skip only fully covered verified dated keys, not gaps or ambiguous keys',()=>{
 const key=(feed,day,letter='a')=>'p15obs_'+feed+'_'+day.replaceAll('-','')+'_'+letter.repeat(24);
 const calendar=new Set(['2026-12-28','2026-12-29','2026-12-30','2026-12-31']);
 const btc=new Set([...calendar].map(d=>key('btc',d)));
 const sentiment=new Set([...calendar].slice(1).map(d=>key('sentiment',d)));
 assert.equal(coveredPostCloseFile('btc','2026-12-31',btc,calendar),true);
 assert.equal(coveredPostCloseFile('sentiment','2026-12-31',sentiment,calendar),true);
 assert.equal(coveredPostCloseFile('btc','2027-01-04',btc,calendar),false);
 assert.equal(coveredPostCloseFile('nq','2026-12-31',btc,calendar),false);
 assert.equal(coveredPostCloseFile('btc','2026-12-31',btc,null),false);
 btc.delete(key('btc','2026-12-29'));assert.equal(coveredPostCloseFile('btc','2026-12-31',btc,calendar),false);
 btc.add(key('btc','2026-12-29'));btc.add(key('btc','2026-12-29','b'));assert.equal(coveredPostCloseFile('btc','2026-12-31',btc,calendar),false);
});
