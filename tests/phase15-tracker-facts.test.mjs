import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {TRACKER_FACT_SPECS,TRACKER_FACT_FORMAT,TRACKER_FACT_APPROVAL} from '../src/market/phase15-tracker-fact-policy.mjs';
import {TRACKER_FACT_RECEIPTS} from '../src/market/phase15-tracker-fact-receipts.mjs';
import {projectTrackerFact,isVerifiedTrackerFact} from '../src/market/phase15-tracker-facts.mjs';
import {prepareIndicatorDisplay} from '../src/market/phase15-presentation.mjs';
import {periodView} from '../src/market/phase15-model.mjs';
import {limitedSourceLabel} from '../src/market/phase15-limited-source.mjs';
import {projectUpdateLedger,collectionSummary} from '../src/market/phase15-update-ledger.mjs';
import {readOfficialReceiptArchive} from '../src/market/phase15-private-archive.mjs';
const collectedAt='2026-12-27T23:00:00.000Z',retrievedOn='2026-12-28',today=new Date('2026-12-28T00:00:00Z');
function fixture(id){
 const s=TRACKER_FACT_SPECS[id],fields=s.fields.map((f,i)=>[f.key,id==='nasdaq100_growth_margin'&&f.key==='margin'?null:String(i+7)]),version=createHash('sha256').update(JSON.stringify([id,s.asOf,s.publishedOn,s.kind,fields])).digest('hex'),key='phase15_tracker_fact_'+id+'_20261228_'+version.slice(0,16);
 const receipt={id,key,count:1,first:s.asOf,last:s.asOf,url:s.sourceUrl,publishedOn:s.publishedOn,collectedAt,retrievedOn,rowsSha:version,curatedReport:true,trackerFact:true,recurring:false};
 const payload={format:TRACKER_FACT_FORMAT,approval:TRACKER_FACT_APPROVAL,scope:'private-descriptive-only',itemId:id,sourceProvider:s.source,sourceUrl:s.sourceUrl,comparisonUrl:s.comparisonUrl||null,sourcePublishedOn:s.publishedOn,asOf:s.asOf,target:s.target||null,evidenceKind:s.kind,note:s.note,estimated:s.kind!=='reported-close',modelEligible:false,historicalPointInTimeEligible:false,collectedAt,retrievedOn,version,fields};
 return {receipt,doc:{user_id:'owner',module:'research_reference',document_key:key,revision:1,payload}};
}
test('7 individually stored packet identities, typed private projection, no fabricated date or period change',async()=>{
 assert.equal(TRACKER_FACT_RECEIPTS.length,7);
 for(const id of Object.keys(TRACKER_FACT_SPECS)){
  const {receipt,doc}=fixture(id);const item=await projectTrackerFact(id,[doc],{ownerId:'owner',today,manifest:[receipt]});
  assert.ok(isVerifiedTrackerFact(item));assert.equal(item.lastAsOf,TRACKER_FACT_SPECS[id].asOf);assert.equal(item.reportedFields.length,TRACKER_FACT_SPECS[id].fields.length);
  const shown=prepareIndicatorDisplay(item,'1m');assert.ok(isVerifiedTrackerFact(shown));assert.equal(shown.rows.length,TRACKER_FACT_SPECS[id].scalar?1:0);
  assert.equal(periodView(shown,shown.rows,'1m').change,null);
  const r=projectUpdateLedger(new Map([[id,shown]]),{knownAt:today.toISOString()}).find(r=>r.id===id);
  assert.match(r.collectionStatus,/보도 사실 보관/);
  assert.ok(limitedSourceLabel(shown));assert.equal(r.lastSuccessAt,null);assert.equal(r.lastPreservationAt,collectedAt);
  assert.match(collectionSummary(r),/정기 수집 성공 미확인.*마지막 사실\/보도 보관/);
  assert.equal(limitedSourceLabel({...shown}),null);
  const prior=projectUpdateLedger(new Map([[id,shown]]),{knownAt:'2026-12-27T22:00:00Z'}).find(x=>x.id===id);
  assert.equal(prior.lastPreservationAt,null);assert.equal(prior.asOf,null);assert.equal(prior.version,null);
  if(id==='algo_buying'||id.endsWith('growth_margin'))assert.match(limitedSourceLabel(shown),/전망/);

  if(id==='vix')assert.deepEqual(shown.references.map(x=>x.value),[20,30]);
  if(id==='nasdaq100_growth_margin'){assert.equal(shown.lastAsOf,null);assert.equal(shown.reportedFields.at(-1).value,null);}
 }
});
test('receipt hash, owner, forecast target and provenance fail closed; unverified VIX remains hidden',async()=>{
 const {receipt,doc}=fixture('vix');
 for(const mutation of [d=>d.user_id='other',d=>d.payload.fields[0][1]='99',d=>d.payload.sourceUrl='https://example.invalid',d=>d.payload.estimated=true,d=>d.payload.target='2027']){
  const d=structuredClone(doc);mutation(d);await assert.rejects(projectTrackerFact('vix',[d],{ownerId:'owner',today,manifest:[receipt]}));
 }
 const verified=await projectTrackerFact('vix',[doc],{ownerId:'owner',today,manifest:[receipt]});
 const fake=structuredClone(verified);assert.equal(isVerifiedTrackerFact(fake),false);assert.equal(prepareIndicatorDisplay(fake,'1m').rows.length,0);
});
test('same existing private archive exact-key reader restores the new route only under matching owner',async()=>{
 const {receipt,doc}=fixture('algo_buying');let reads=0;
 const client={from(name){assert.equal(name,'investlab_phase2_documents');return {select(){return this},eq(k,v){assert.ok((k==='user_id'&&v==='owner')||(k==='module'&&v==='research_reference'));return this},in(k,keys){assert.deepEqual(keys,[receipt.key]);return this},limit(){reads++;return Promise.resolve({data:[doc],error:null})}}}};
 const item=await readOfficialReceiptArchive(client,'algo_buying',{ownerId:'owner',today,manifest:[receipt]});
 assert.equal(reads,1);assert.ok(isVerifiedTrackerFact(item));assert.equal(item.rows.length,0);assert.equal(item.reportedFields.length,3);
});

test('B137 current-tab normalized comparison covers 15 priority IDs without forged markers, NQ comparison alias or fabricated missing dates',async()=>{
 const {normalizedExistingLimitedFacts,CUMULATIVE_PRIORITY_IDS}=await import('../src/market/phase15-local-cumulative-compare.mjs');
 const {CURATED_REPORTS}=await import('../src/market/phase15-curated-report-policy.mjs');
 const {markCuratedEvidence}=await import('../src/market/phase15-limited-source.mjs');
 const items=new Map();
 for(const id of Object.keys(TRACKER_FACT_SPECS)){const {receipt,doc}=fixture(id);items.set(id,await projectTrackerFact(id,[doc],{ownerId:'owner',today,manifest:[receipt]}));}
 for(const id of CUMULATIVE_PRIORITY_IDS.filter(id=>!items.has(id))){
  const s=CURATED_REPORTS[id];items.set(id,markCuratedEvidence({id,private:true,curatedReport:true,unit:s.unit,rows:[{date:s.observation,source:s.provider,sourceUrl:s.url,sourcePublishedOn:s.published,value:123}]}));
 }
 const facts=normalizedExistingLimitedFacts(items);
 assert.equal(CUMULATIVE_PRIORITY_IDS.length,15);assert.equal(new Set(facts.map(x=>x.id)).size,15);
 assert.equal(facts.length,18);assert.equal(facts.filter(x=>x.id==='nasdaq100_futures').length,1);
 assert.equal(facts.filter(x=>x.id==='algo_buying').length,3);
 assert.equal(facts.find(x=>x.id==='nasdaq100_growth_margin').asOf,null);
 assert.equal(facts.find(x=>x.id==='nasdaq100_growth_margin').sourceDate,null);
 assert.match(facts.find(x=>x.id==='sp500_forward_pe').label,/@EPS:2026-12-18$/);
 const fake=new Map([...items].map(([id,item])=>[id,structuredClone(item)]));
 assert.deepEqual(normalizedExistingLimitedFacts(fake),[]);
});
