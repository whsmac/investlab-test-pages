import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionPlan,OFFICIAL_RECURRING,assertRecurringRoute,dueGroups} from '../src/market/phase15-recurring-policy.mjs';
import {INDICATORS} from '../src/market/phase15-registry.mjs';
import {OFFICIAL_GAP_KEYS} from '../src/market/phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {historySQL,prepareRecurring} from '../scripts/prepare-phase15-recurring.mjs';
import {projectOfficialGap} from '../src/market/phase15-official-gap.mjs';
import {createHash} from 'node:crypto';
const today=new Date(),collectedAt=today.toISOString(),retrievedOn=new Date(+today+9*3600000).toISOString().slice(0,10),hash='a'.repeat(64);
const keys=(id,variant)=>[...ARCHIVE_KEYS.filter(x=>x.id===id),...OFFICIAL_GAP_KEYS.filter(x=>x.id===id&&x.variant===variant),...RECURRING_RECEIPTS.filter(x=>x.id===id&&x.variant===variant)].map(k=>[k.key,1,k.series,k.variant||null,hash]);
const input=(id,variant,rows,url,publishedOn=null)=>({id,variant,rows,sourceUrl:url,sourcePublishedOn:publishedOn,releaseId:publishedOn||rows.at(-1)[0],collectedAt,retrievedOn,sourceSha256:hash,sourceHashKind:'original-response-bytes',rightsConfirmed:true,officialReportConfirmed:true,history:{protected:true,owner_token:hash,fingerprint:hash,keys:keys(id,variant),rows:[]}});
test('all 47 tracker indicators classified once: 11 new routes, 6 reuse, 30 blocked; no VIX/FINRA/CFTC substitution',()=>{
 const ids=INDICATORS.filter(i=>i.tracker).map(i=>i.id);
 assert.equal(ids.length,47);assert.equal(ids.filter(id=>collectionPlan(id).state==='recurring').length,11);assert.equal(ids.filter(id=>collectionPlan(id).state==='reuse').length,6);assert.equal(ids.filter(id=>collectionPlan(id).state==='hold').length,30);
 for(const id of ['vix','vxn','margin_debt','hy_spread','ppi_core','institutional_buying','on_rrp'])assert.throws(()=>assertRecurringRoute(id,'h41'));
 for(const [id,s] of Object.entries(OFFICIAL_RECURRING))assert.equal(assertRecurringRoute(id,s.group).route,s.group);
});
test('due groups use ET calendar, not a claim of actual publication; no Saturday Treasury or monthly duplicate',()=>{
 assert.deepEqual(dueGroups({now:'2027-01-14T22:00:00Z',blsCpiDates:['2027-01-13'],blsPpiDates:['2027-01-14'],lastSeen:{cpi:'2027-01-13'},actualFomcNew:false}),['treasury','h41','ppi']);
 assert.deepEqual(dueGroups({now:'2027-01-16T22:00:00Z',blsCpiDates:['2027-01-13'],lastSeen:{cpi:'2027-01-13'}}),[]);
});
test('guarded exact history, unique new row, identical duplicate, CAS and exact readback',()=>{
 const url='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612',p=input('us2y','primary',[['2026-12-24','3.50']],url);
 const q=historySQL('us2y','primary','2026-12-24','2026-12-24');assert.match(q,/2 Yr/);assert.match(q,/has_table_privilege/);assert.match(q,/fingerprint/);
 const plan=prepareRecurring(p);assert.equal(plan.status,'new-content');assert.match(plan.insertSQL,/serializable/);assert.match(plan.insertSQL,/on conflict do nothing/);assert.match(plan.verifySQL,/exact_matches/);assert.equal(plan.receipt.count,1);assert.equal(plan.receipt.recurring,true);assert.ok(!Object.hasOwn(plan.receipt,'rows'));
 p.history.rows=[{document_key:p.history.keys.at(-1)[0],row:['2026-12-24','3.5'],collected_at:null,published_on:null}];assert.equal(prepareRecurring(p).status,'duplicate');
 p.rows[0][1]='3.51';assert.throws(()=>prepareRecurring(p));p.history.protected=false;assert.throws(()=>prepareRecurring(p));assert.throws(()=>historySQL('ppi_core','NSA','2026-12','2026-12'));
});
test('no unrecorded stored key, incomplete old history, or undefined source scope allowed',()=>{
 const p=input('fed_assets','primary',[['2026-12-23','1234']],'https://www.federalreserve.gov/releases/h41/20261224/','2026-12-24');
 assert.equal(prepareRecurring(p).status,'new-content');
 const wrong=structuredClone(p);wrong.history.keys.pop();assert.throws(()=>prepareRecurring(wrong));
 const unseen=structuredClone(p);unseen.history.keys.push(['phase15_rec_fed_assets_primary_unrecorded',1,'H41/H41/RESPPMA_N.WW','primary',hash]);assert.throws(()=>prepareRecurring(unseen));
 assert.throws(()=>prepareRecurring({...p,officialReportConfirmed:false}));assert.throws(()=>prepareRecurring({...p,sourceUrl:'https://example.invalid/'}));
});

test('BEA SA exact table, revision-safe first intake, no same-release replacement',async()=>{
 const p=input('pce_core','SA',[['2022-10','120'],['2022-11','121']],'https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx','2026-12-23');
 const plan=prepareRecurring(p);assert.equal(plan.status,'new-content');assert.equal(plan.receipt.series,'DPCCRG');assert.equal(plan.receipt.count,2);
 assert.ok(historySQL('pce_core','SA','2026-10','2026-11').includes('phase15_rec_pce_core_SA_'));
 assert.throws(()=>prepareRecurring({...p,variant:'NSA'}));
 assert.throws(()=>prepareRecurring({...p,rows:[['2026-12','123']]}));
 const payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
 const ownerId='synthetic-owner';
 const item=await projectOfficialGap('pce_core',[{user_id:ownerId,module:'research_reference',document_key:plan.receipt.key,revision:1,payload}],{ownerId,today,manifest:[plan.receipt]});
 assert.equal(item.lastAsOf,'2022-11');assert.equal(item.valueBasis,'monthly-index-level');assert.equal(item.seasonallyAdjustedRows.length,2);assert.equal(item.rows.at(-1).value,121);
 assert.match(item.analysisNotes[0],/Table 2.8.4/);
});
