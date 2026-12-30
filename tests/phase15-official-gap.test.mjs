import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectOfficialGap,ALL_PRIVATE_IDS,BLS_NOTICE} from '../src/market/phase15-official-gap.mjs';
import {OFFICIAL_GAP_KEYS,OFFICIAL_GAP_IDS} from '../src/market/phase15-official-gap-keys.mjs';
import {prepareIndicatorDisplay} from '../src/market/phase15-presentation.mjs';
import {periodView} from '../src/market/phase15-model.mjs';
const ownerId='synthetic-owner',today=new Date('2026-12-27T12:00:00Z');
function fixture(id,variant,rows){
 const original=OFFICIAL_GAP_KEYS.find(k=>k.id===id&&k.variant===variant);
 const sha=createHash('sha256').update(JSON.stringify(rows)).digest('hex'),k={...original,key:'synthetic-'+id+'-'+variant,rowsSha:sha,count:rows.length,missing:rows.filter(r=>r[1]===null).length,first:rows[0][0],last:rows.at(-1)[0]};
 const bls=variant!=='primary',policy=id==='fed_target_range',treasury=id==='us2y';
 const payload={format:'INVESTLAB_PHASE15_OFFICIAL_GAP_V1',scope:'private-descriptive-only',approval:'HANSUK_PHASE15_OFFICIAL_20261227_ONCE',itemId:id,seriesId:k.series,variant,sourceProvider:bls?'U.S. Bureau of Labor Statistics':treasury?'U.S. Department of the Treasury':'Federal Reserve Board',sourceUrl:k.url,rightsUrl:bls?'https://www.bls.gov/developers/termsOfService.htm':treasury?'https://www.copyright.gov/title17/92chap1.html':'https://www.federalreserve.gov/disclaimer.htm',unit:bls?'index level':treasury||policy?'percent':'USD millions',frequency:bls?'monthly':policy?'event':treasury?'daily':'weekly',sourceSha256:k.sha,sourceHashKind:k.hashKind,normalizedRowsSha256:sha,version:sha,rowFields:bls?['observationMonth','rawValue','footnotes']:policy?['effectiveDate','lowerPct','upperPct','changeBp']:['observationDate',treasury?'2 Yr':'rawValue'],rows,sourcePublishedOn:k.publishedOn,collectedAt:k.collectedAt,retrievedOn:'2026-12-27',publishedAt:null,verifiedAvailableAt:null,estimated:false,modelEligible:false,historicalPointInTimeEligible:false,...(bls?{sourceNotice:BLS_NOTICE}:policy?{priorSampleEffectiveDate:'2023-07-27',coverageEnd:'2026-12-10',priorSampleRef:'docs/phase2/fomc-source-samples-20261215.json'}:{})};
 return {k,d:{user_id:ownerId,module:'research_reference',document_key:k.key,revision:1,payload}};
}
const run=(id,fs,opts={})=>projectOfficialGap(id,fs.map(f=>f.d),{ownerId,today,manifest:fs.map(f=>f.k),...opts});
test('one-time receipts: 18 docs 940 source rows, 9 ids, 4 explicit nulls, no core PPI or owner data',()=>{
 assert.equal(OFFICIAL_GAP_KEYS.length,18);assert.equal(OFFICIAL_GAP_IDS.length,9);assert.equal(ALL_PRIVATE_IDS.length,42);assert.equal(OFFICIAL_GAP_KEYS.reduce((n,k)=>n+k.count,0),940);assert.equal(OFFICIAL_GAP_KEYS.reduce((n,k)=>n+k.missing,0),4);assert.ok(!OFFICIAL_GAP_IDS.includes('ppi_core'));
});
test('scalar gap fills matching dates without overwrite; explicit old missing values preserved; fails on corruption/owner mismatch',async()=>{
 const a=fixture('us2y','primary',[['2025-12-31','3'],['2026-01-02','4']]);
 const base={rows:[{date:'2025-12-29',value:2},{date:'2026-01-05',value:5,breakBefore:true}],archiveCoverage:{complete:true}};
 const r=await run('us2y',[a],{base});assert.equal(r.rows.length,4);assert.equal(r.rows.at(-1).breakBefore,false);assert.equal(r.rows[0].value,2);
 assert.equal((await run('us2y',[a])).archiveCoverage.complete,false);
 await assert.rejects(run('us2y',[a],{base:{rows:[{date:'2025-12-31',value:8}]}}));
 const changed=structuredClone(a);changed.d.payload.rows[0][1]='9';await assert.rejects(run('us2y',[changed]));
 await assert.rejects(run('us2y',[a],{ownerId:'foreign'}));
 const wrong=structuredClone(a);wrong.d.payload.modelEligible=true;await assert.rejects(run('us2y',[wrong]));
});
test('BLS NSA YoY and SA monthly/annualized are different series; official null stays missing; notice and dates preserved',async()=>{
 const dates=Array.from({length:16},(_,i)=>new Date(Date.UTC(2025,7+i,1)).toISOString().slice(0,7));
 const nsa=fixture('cpi_headline','NSA',dates.map((d,i)=>[d,i===2?null:String(100+i),i===2?[{code:'X',text:'unavailable'}]:[]]));
 const sa=fixture('cpi_headline','SA',dates.map((d,i)=>[d,String(200+i*3),[]]));
 const r=await run('cpi_headline',[nsa,sa]);assert.equal(r.sourceNotice,BLS_NOTICE);assert.equal(r.missing,1);assert.equal(r.lastAsOf,'2026-11');assert.equal(r.rows.find(x=>x.date==='2025-11-01').breakBefore,true);
 const p=prepareIndicatorDisplay(r,'3y');assert.equal(p.rows.length,3);assert.ok(!p.rows.some(x=>x.date==='2026-10-01'));assert.ok(Math.abs(p.rows.at(-1).value-(115/103-1)*100)<1e-9);
 assert.ok(p.analysisNotes.some(n=>n.startsWith('계절조정 전월비')&&n.includes('1.24')));assert.equal(p.sourceNotice,BLS_NOTICE);
 await assert.rejects(run('cpi_headline',[nsa,sa],{manifest:[nsa.k]})); 
});
test('policy effective dates use retained anchor only, range and changes consistent, no coverage after last effective date',async()=>{
 const a=fixture('fed_target_range','primary',[['2024-09-19','4.75','5.00',-50]]);
 const anchor={rows:[{date:'2023-07-26',effectiveDate:'2023-07-27',value:{lower:5.25,upper:5.5}}]};
 const r=await run('fed_target_range',[a],{publicPolicy:anchor});assert.equal(r.rows[0].date,'2023-07-27');assert.equal(r.effectiveCoverage.end,'2024-09-19');assert.equal(r.sourcePublishedOn,null);assert.equal(r.archiveCoverage.complete,true);
 assert.equal((await run('fed_target_range',[a])).effectiveCoverage.complete,false);
 await assert.rejects(run('fed_target_range',[a],{publicPolicy:{rows:[{...anchor.rows[0],value:{lower:1,upper:2}}]}}));
});
test('recurring BLS corrected observation selects later edition but refuses undocumented replacement',async()=>{
 const dates=Array.from({length:14},(_,i)=>new Date(Date.UTC(2025,9+i,1)).toISOString().slice(0,7));
 const original=fixture('cpi_core','NSA',dates.map((d,i)=>[d,String(100+i),[]]));
 const sa=fixture('cpi_core','SA',dates.map((d,i)=>[d,String(200+i),[]]));
 const revised=fixture('cpi_core','NSA',[['2026-11','120',[]]]);
 revised.k.key='synthetic-revised';revised.d.document_key=revised.k.key;revised.k.recurring=true;revised.k.retrievedOn='2026-12-28';revised.k.releaseId='2026-12-28';revised.k.collectedAt='2026-12-28T01:00:00Z';revised.k.publishedOn='2026-12-28';
 Object.assign(revised.d.payload,{approval:'HANSUK_PHASE15_TRACKER_RECURRING_20261227',retrievedOn:revised.k.retrievedOn,releaseId:revised.k.releaseId,collectedAt:revised.k.collectedAt,sourcePublishedOn:revised.k.publishedOn,supersedes:[['2026-11',original.k.key]]});
 const projected=await run('cpi_core',[original,sa,revised],{today:new Date('2026-12-29')});
 assert.equal(projected.rows.at(-1).value,120);assert.equal(projected.rows.length,14);assert.ok(projected.analysisNotes.some(n=>n.includes('정정판 1건')));
 const broken=structuredClone(revised);broken.d.payload.supersedes=[];await assert.rejects(run('cpi_core',[original,sa,broken],{today:new Date('2026-12-29')}));
});

test('before 09:00 KST a verified later edition is visible, but future UTC timestamps and stale/extra supersedes are rejected',async()=>{
 const original=fixture('cpi_core','NSA',[['2026-10','100',[]],['2026-11','103',[]]]);
 const sa=fixture('cpi_core','SA',[['2026-10','200',[]],['2026-11','206',[]]]);
 // Legacy null timestamps are possible in the read/runner contract. The actual initial BLS receipts have collection time.
 original.k.collectedAt=null;original.d.payload.collectedAt=null;
 original.k.publishedOn='2026-12-10';original.d.payload.sourcePublishedOn='2026-12-10';
 const revised=fixture('cpi_core','NSA',[['2026-10','101',[]]]);
 Object.assign(revised.k,{key:'synthetic-revision-early-kst',recurring:true,retrievedOn:'2027-01-14',releaseId:'2027-01-13',collectedAt:'2027-01-13T22:00:00Z',publishedOn:'2027-01-13'});
 revised.d.document_key=revised.k.key;
 Object.assign(revised.d.payload,{approval:'HANSUK_PHASE15_TRACKER_RECURRING_20261227',retrievedOn:revised.k.retrievedOn,releaseId:revised.k.releaseId,collectedAt:revised.k.collectedAt,sourcePublishedOn:revised.k.publishedOn,supersedes:[['2026-10',original.k.key]]});
 const asOf=new Date('2027-01-13T22:30:00Z'); // 2027-01-14 07:30 KST
 const projected=await run('cpi_core',[original,sa,revised],{today:asOf});
 assert.equal(projected.rows[0].value,101);
 assert.equal(projected.lastAsOf,'2026-11');assert.equal(projected.collectedAt,null);
 assert.equal(projected.lastSuccessAt,'2027-01-13T22:00:00.000Z');
 await assert.rejects(run('cpi_core',[original,sa,revised],{today:new Date('2027-01-13T21:59:00Z')}));
 for(const fn of [
   x=>{x.k.publishedOn='2026-12-10';x.d.payload.sourcePublishedOn=x.k.publishedOn;},
   x=>x.d.payload.supersedes.push(['2026-09',original.k.key]),
   x=>x.d.payload.supersedes.push(['2026-10',original.k.key])
 ]){const bad=structuredClone(revised);fn(bad);await assert.rejects(run('cpi_core',[original,sa,bad],{today:asOf}));}
});

test('new official missing month is labeled by the actual month, not the historic October 2025',async()=>{
 const nsa=fixture('ppi_headline','NSA',[['2026-09','100',[]],['2026-10',null,[{code:'X',text:'missing'}]],['2026-11','101',[]]]);
 const sa=fixture('ppi_headline','SA',[['2026-09','120',[]],['2026-10','121',[]],['2026-11','122',[]]]);
 const r=await run('ppi_headline',[nsa,sa]);assert.match(r.analysisNotes.join(' '),/원천 결측 기준월 2026-10/);assert.doesNotMatch(r.analysisNotes.join(' '),/2025-10/);assert.equal(r.missing,1);
});

test('later missing receipt preserves the verified revision prefix; foreign/invalid results never cross the owner boundary',async()=>{
 const {readOfficialReceiptArchive}=await import('../src/market/phase15-private-archive.mjs');
 const original=fixture('cpi_core','NSA',[['2026-10','100',[]],['2026-11','103',[]]]);
 const sa=fixture('cpi_core','SA',[['2026-10','200',[]],['2026-11','206',[]]]);
 function revision(name,v,date,published,previous){
  const x=fixture('cpi_core','NSA',[[date,String(v),[]]]);
  Object.assign(x.k,{key:name,recurring:true,retrievedOn:published,releaseId:published,collectedAt:published+'T01:00:00Z',publishedOn:published});
  x.d.document_key=name;
  Object.assign(x.d.payload,{approval:'HANSUK_PHASE15_TRACKER_RECURRING_20261227',retrievedOn:x.k.retrievedOn,releaseId:x.k.releaseId,collectedAt:x.k.collectedAt,sourcePublishedOn:published,supersedes:[[date,previous.k.key]]});
  return x;
 }
 const first=revision('fixture-first',101,'2026-10','2027-01-13',original);
 const second=revision('fixture-second',102,'2026-10','2027-02-12',first);
 const third=revision('fixture-third',104,'2026-10','2027-03-12',second);
 const fixtures=[third,original,second,sa,first],calls=[];
 let current=true;
 function client({omit,foreign,invalid,fail,cancel}={}){
  return {from(table){assert.equal(table,'investlab_phase2_documents');let requested=[];
   const q={select(){return q;},eq(k,v){assert.equal(v,k==='user_id'?ownerId:'research_reference');return q;},in(k,keys){assert.equal(k,'document_key');requested=keys;calls.push(keys);return q;},
    async limit(n){assert.equal(n,requested.length+1);if(cancel&&requested.includes(first.k.key)){current=false;return {data:[]};}if(fail&&requested.includes(first.k.key))return {error:'mock'};
     return {data:fixtures.filter(x=>requested.includes(x.k.key)&&x.k.key!==omit).map(x=>x.k.key===foreign?{...x.d,user_id:'different-owner'}:x.k.key===invalid?{...x.d,revision:2}:x.d)};}
   };return q;}};
 }
 const opts={ownerId,today:new Date('2027-03-15T00:00:00Z'),manifest:fixtures.map(x=>x.k),isCurrent:()=>current};
 const all=await readOfficialReceiptArchive(client(),'cpi_core',opts);assert.equal(all.rows[0].value,104);
 const partial=await readOfficialReceiptArchive(client({omit:second.k.key}),'cpi_core',opts);
 assert.equal(partial.rows[0].value,101);assert.equal(partial.status,'부분 자료');assert.equal(partial.archiveCoverage.officialRestored,3);assert.match(partial.detail,/최신 확인 아님/);
 const before=calls.length,restored=await readOfficialReceiptArchive(client(),'cpi_core',{...opts,resume:partial});
 assert.equal(restored.rows[0].value,104);assert.deepEqual(calls.slice(before),[[second.k.key,third.k.key]]);
 await assert.rejects(readOfficialReceiptArchive(client(),'cpi_core',{...opts,ownerId:'other',resume:partial}));
 for(const bad of [{invalid:second.k.key},{invalid:second.k.key,omit:third.k.key}]){
  const failed=await readOfficialReceiptArchive(client(bad),'cpi_core',opts);assert.equal(failed.rows[0].value,101);assert.equal(failed.archiveCoverage.officialRestored,3);
  const beforeRetry=calls.length,complete=await readOfficialReceiptArchive(client(),'cpi_core',{...opts,resume:failed});
  assert.equal(complete.rows[0].value,104);assert.deepEqual(calls.slice(beforeRetry),[[second.k.key,third.k.key]]);
 }
 const firstInvalid=await readOfficialReceiptArchive(client({invalid:first.k.key}),'cpi_core',opts);assert.equal(firstInvalid.rows[0].value,100);assert.equal(firstInvalid.archiveCoverage.officialRestored,2);
 
 // Ordinary same-owner read failure keeps the verified prefix. A returned
 // foreign document now follows the established account scope-failure path.
 const old=await readOfficialReceiptArchive(client({fail:true}),'cpi_core',opts);assert.equal(old.rows[0].value,100);assert.equal(old.archiveCoverage.officialRestored,2);
 await assert.rejects(readOfficialReceiptArchive(client({foreign:second.k.key}),'cpi_core',opts),/소유자 또는 모듈/);
 await assert.rejects(readOfficialReceiptArchive(client({cancel:true}),'cpi_core',opts));
 assert.ok(calls.every(keys=>keys.length<=20&&keys.every(k=>fixtures.some(x=>x.k.key===k))));
});

test('verified CDX daily derived history enables segmented charts, not a continuous comparison or official-source parity',async()=>{
 const {CURATED_REPORT_RECEIPTS}=await import('../src/market/phase15-curated-report-receipts.mjs');
 const {curatedReport,CURATED_APPROVAL}=await import('../src/market/phase15-curated-report-policy.mjs');
 const {IRATES_CDX_SOURCE,IRATES_CDX_FIELDS,IRATES_CDX_ARCHIVE_NOTICE,IRATES_CDX_ARCHIVE_BASIS,IRATES_CDX_KEYS}=await import('../src/market/phase15-irates-cdx-policy.mjs');
 const {observationSegments}=await import('../src/market/phase15-model.mjs');
 for(const id of ['cdx_ig','cdx_hy']){
  const report=curatedReport(id),model=IRATES_CDX_KEYS[id].model;
  const historical=[['2025-12-24','10.1','2030-12-20',8,model],['2025-12-25','10.2','2030-12-20',9,model],['2026-12-21','12.1','2031-12-20',10,model],['2026-12-22','12.2','2031-12-20',10,model],['2026-12-23','12.3','2031-12-20',11,model]];
  const latest=[[report.observation,'12']];
  function doc(rows,history){
   const sha=createHash('sha256').update(JSON.stringify(rows)).digest('hex');
   const orig=CURATED_REPORT_RECEIPTS.find(k=>k.id===id&&Boolean(k.cdxHistory)===history);
   const k={...orig,key:'synthetic-'+id+(history?'-history':'-latest'),sha,rowsSha:sha,count:rows.length,first:rows[0][0],last:rows.at(-1)[0],releaseId:rows.at(-1)[0],collectedAt:'2026-12-27T01:00:00Z'};
   const payload={format:'INVESTLAB_PHASE15_OFFICIAL_GAP_V1',approval:CURATED_APPROVAL,scope:'private-descriptive-only',itemId:id,seriesId:report.series,variant:'primary',sourceProvider:report.provider,sourceUrl:k.url,sourceOrigin:history?IRATES_CDX_SOURCE:report.original,rightsUrl:report.rights,sourceNotice:history?IRATES_CDX_ARCHIVE_NOTICE:report.notice,alternativeDefinition:report.alternativeDefinition,unit:'bp',frequency:history?'daily':'irregular',curatedReport:true,...(history?{cdxHistory:true}:{}),estimated:true,modelEligible:false,historicalPointInTimeEligible:false,sourcePublishedOn:report.published,publishedAt:null,verifiedAvailableAt:null,reportReviewMode:report.reviewMode,reportReviewBasis:history?IRATES_CDX_ARCHIVE_BASIS:report.reviewBasis,rightsCheckedOn:report.rightsCheckedOn,retrievedOn:k.retrievedOn,collectedAt:k.collectedAt,releaseId:k.releaseId,sourceHashKind:k.hashKind,version:sha,normalizedRowsSha256:sha,sourceSha256:sha,supersedes:[],rowFields:history?IRATES_CDX_FIELDS:['observationDate','rawValue'],rows};
   return {k,d:{document_key:k.key,user_id:ownerId,module:'research_reference',revision:1,payload}};
  }
  const a=doc(historical,true),b=doc(latest,false);
  const item=await run(id,[a,b]);assert.equal(item.cadence,'일간');assert.equal(item.status,'부분 자료');assert.equal(item.collectionHold.state,'추가 수집 보류');assert.equal(item.archiveCoverage.complete,false);assert.equal(item.modelEligible,false);assert.equal(item.rows.length,6);
  for(const p of ['1y','3y']){
   const prepared=prepareIndicatorDisplay(item,p),v=periodView(prepared,prepared.rows,p);
   assert.ok(v.points.length>=5);assert.equal(v.change,null);assert.ok(v.points.at(-1).breakBefore);assert.ok(v.points.find(r=>r.date==='2026-12-21').breakBefore);assert.ok(observationSegments(v.points).length>=3);
  }
  assert.equal(periodView(item,item.rows,'1d').change,null);
  // A single individually reported rounded observation alone must not imply daily history.
  const single=await run(id,[b]);assert.notEqual(single.cadence,'일간');assert.equal(single.rows.length,1);
  const {limitedSourceLabel}=await import('../src/market/phase15-limited-source.mjs');
  const {projectUpdateLedger}=await import('../src/market/phase15-update-ledger.mjs');
  const displayed=prepareIndicatorDisplay(item,'3y');
  assert.match(limitedSourceLabel(displayed),/대안/);
  const ledger=projectUpdateLedger(new Map([[id,displayed]]),{knownAt:'2026-12-28T00:00:00Z'}).find(r=>r.id===id);
  assert.equal(ledger.lastSuccessAt,null);assert.equal(ledger.lastPreservationAt,b.k.collectedAt);
  const bad=structuredClone(a);bad.d.payload.rows[0][1]='99';await assert.rejects(run(id,[bad,b]));
 }
});


test('B133 all eight limited single-report projections distinguish report/estimate and fact preservation from regular acquisition',async()=>{
 const {CURATED_REPORTS,CURATED_APPROVAL}=await import('../src/market/phase15-curated-report-policy.mjs');
 const {CURATED_REPORT_RECEIPTS}=await import('../src/market/phase15-curated-report-receipts.mjs');
 const {limitedSourceLabel}=await import('../src/market/phase15-limited-source.mjs');
 const {projectUpdateLedger,collectionSummary}=await import('../src/market/phase15-update-ledger.mjs');
 for(const [id,report] of Object.entries(CURATED_REPORTS).filter(([id])=>!id.startsWith('cdx_'))){
  const rows=[[report.observation,'12']],sha=createHash('sha256').update(JSON.stringify(rows)).digest('hex');
  const orig=CURATED_REPORT_RECEIPTS.find(k=>k.id===id),k={...orig,key:'synthetic-'+id,sha,rowsSha:sha};
  const payload={format:'INVESTLAB_PHASE15_OFFICIAL_GAP_V1',approval:CURATED_APPROVAL,scope:'private-descriptive-only',itemId:id,seriesId:report.series,variant:'primary',sourceProvider:report.provider,sourceUrl:k.url,sourceOrigin:report.original,rightsUrl:report.rights,sourceNotice:report.notice,alternativeDefinition:report.alternativeDefinition,unit:report.unit,frequency:'irregular',curatedReport:true,estimated:true,modelEligible:false,historicalPointInTimeEligible:false,sourcePublishedOn:report.published,publishedAt:null,verifiedAvailableAt:null,reportReviewMode:report.reviewMode,reportReviewBasis:report.reviewBasis,rightsCheckedOn:report.rightsCheckedOn,retrievedOn:k.retrievedOn,collectedAt:k.collectedAt,releaseId:k.releaseId,sourceHashKind:k.hashKind,version:sha,normalizedRowsSha256:sha,sourceSha256:sha,supersedes:[],rowFields:['observationDate','rawValue'],rows};
  const item=prepareIndicatorDisplay(await run(id,[{k,d:{document_key:k.key,user_id:ownerId,module:'research_reference',revision:1,payload}}],{today:new Date('2026-12-28')}),'3y');
  const label=limitedSourceLabel(item);assert.ok(label);assert.equal(label.includes('추정'),['hbm_price','gpu_price','sp500_forward_pe'].includes(id));
  assert.equal(item.lastSuccessAt,null);assert.equal(item.lastPreservationAt,k.collectedAt);
  assert.equal(item.sourcePublishedOn,report.published);assert.equal(item.lastAsOf,report.observation);
  const view=projectUpdateLedger(new Map([[id,item]]),{knownAt:'2026-12-28T00:00:00Z'}).find(r=>r.id===id);
  assert.equal(view.lastSuccessAt,null);assert.equal(view.lastPreservationAt,k.collectedAt);
  assert.match(collectionSummary(view),/정기 수집 성공 미확인.*마지막 사실\/보도 보관/);
  const prior=projectUpdateLedger(new Map([[id,item]]),{knownAt:'2026-12-26T00:00:00Z'}).find(r=>r.id===id);
  assert.equal(prior.lastPreservationAt,null);assert.equal(prior.asOf,null);assert.equal(prior.version,null);
  assert.equal(limitedSourceLabel({...item}),null);
  assert.equal(projectUpdateLedger(new Map([[id,{...item}]]),{knownAt:'2026-12-28T00:00:00Z'}).find(r=>r.id===id).lastPreservationAt,null);
 }
});
