import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PUBLIC_FACTS,DEFINITION_NOTES,evidenceLines} from '../src/market/phase15-public-evidence.mjs';
import {renderPublicEvidence} from '../src/ui/phase15-public-evidence-ui.mjs';
import {dailyReviewWorklist,prepareDailyRun,prepareTrackerDailyRun,validateDailyRun} from '../src/market/phase15-daily-review.mjs';
const doc=id=>JSON.parse(readFileSync('docs/phase15-'+id+'-20261229.json','utf8'));
test('B231 read-only facts exactly match archives; ranges, dates, definitions remain separate',()=>{
 assert.deepEqual(PUBLIC_FACTS,doc('b229-public-references').facts);
 assert.deepEqual(DEFINITION_NOTES,doc('b230-public-definition-checks').notes);
 assert.equal(PUBLIC_FACTS.length,9);
 assert.equal(evidenceLines('contracts_table').length,3);
 assert.match(evidenceLines('contracts_table')[2].detail,/정성적 보합 전망 \(수치 없음\)/);
 assert.match(evidenceLines('nasdaq')[0].detail,/25017.48.*25090.63.*-73.15pt/);
 assert.match(evidenceLines('gpu_price')[0].detail,/기준일 미확인.*47799.*45698/);
 assert.equal(evidenceLines('sp500').length,0);
 assert.ok(Object.isFrozen(PUBLIC_FACTS[0]));
});
test('B231 safely renders provenance without modifying the primary data',()=>{
 global.document={createElement:tag=>({tag,dataset:{},children:[],append(...x){this.children.push(...x);}})};
 try{
  assert.equal(renderPublicEvidence('sp500'),null);
  const p=renderPublicEvidence('nasdaq',true);
  assert.equal(p.open,true);assert.equal(p.dataset.detailKey,'b229-b230-public');
  assert.equal(p.children[1].children.filter(x=>x.tag==='a').length,2);
  assert.match(p.children[0].textContent,/기존 관측 별도/);
 }finally{delete global.document;}
 assert.match(readFileSync('src/ui/phase15-market-trends.mjs','utf8'),/renderPublicEvidence\(item.id/);
 assert.match(readFileSync('src/ui/phase15-mobile.mjs','utf8'),/evidenceLines\('contracts_table'\)/);
});
const draft=()=>({checkedOn:'2026-12-30',completedAt:'2026-12-29T22:45:00Z',items:dailyReviewWorklist().map(w=>({id:w.id,outcome:w.mode==='offline'?'offline-only':'not-checked',observedOn:null,sourceUrl:null,receiptKey:null}))});
test('B232 fresh tracker run has all 47 entries, rejects rights-only holds, retains historical reviewed data',()=>{
 const d=draft();assert.equal(d.items.length,47);
 const row=d.items.find(x=>x.id==='vix');Object.assign(row,{outcome:'rights-hold',sourceUrl:'https://finance.yahoo.com/quote/%5EVIX/'});
 assert.throws(()=>prepareTrackerDailyRun(d),/tracker-rights-hold/);
 assert.deepEqual(validateDailyRun(prepareDailyRun(d)),prepareDailyRun(d));
 for(const outcome of ['failed','definition-hold']){row.outcome=outcome;assert.equal(prepareTrackerDailyRun(d).items.find(x=>x.id==='vix').outcome,outcome);}
 assert.equal(prepareTrackerDailyRun(draft()).items.length,47);
 assert.throws(()=>prepareTrackerDailyRun({...d,items:d.items.slice(1)}));
 assert.match(readFileSync('scripts/prepare-phase15-daily-review.mjs','utf8'),/scheduledIntakeMode\(process.env\)==='tracker'\?prepareTrackerDailyRun:prepareDailyRun/);
});
