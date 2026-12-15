import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseQuotedCsv,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from '../scripts/audit-phase2-requirements.mjs';
const manifest=JSON.parse(readFileSync(new URL('../docs/phase2/real-data-inventory-20261215.json',import.meta.url),'utf8'));
const raw=readFileSync(new URL('../docs/phase2/requirements-traceability.csv',import.meta.url),'utf8');
const rows=parseQuotedCsv(raw);
function validate(m,rs){const problems=[]; const req=(ok,msg)=>{if(!ok)problems.push(msg)};const all=[...m.requirements.data,...m.requirements.operations],known=new Set(rs.slice(1).map(r=>r[0]));req(rs.length===588&&new Set(rs.slice(1).map(r=>r[0])).size===587,"587 unique IDs");req(all.length===52&&new Set(all).size===52&&all.every(x=>known.has(x)),"52 unique checkpoint IDs");req(m.requirements.data.length===42&&m.requirements.operations.length===10,"42/10 lanes");req(m.rawOriginals.length===12&&new Set(m.rawOriginals.flatMap(x=>x.indicators)).size===14&&new Set(m.rawOriginals.map(x=>x.name)).size===12,"12 files/14 IDs");req(m.priorAudit.numeric+m.priorAudit.missing===m.priorAudit.observations&&m.priorAudit.qualityFlagged<=m.priorAudit.numeric&&!m.priorAudit.currentRawReaudit,"audit counts");req(m.rawOriginals.every(x=>!x.modelEligible&&!x.rightsVerified&&!x.firstAvailableVerified&&!x.rawInGit),"original gates");req(m.repositoryDerived.every(x=>!x.original&&!x.modelEligible&&!x.rightsVerified&&!x.firstAvailableVerified&&/^[a-f0-9]{40}$/.test(x.blob)),"derived gates");req(!m.fixturePolicy.actualLabelAllowed&&!m.fixturePolicy.modelEligible,"fixture separation");req(Object.keys(m.authorization).length===8&&Object.values(m.authorization).every(x=>x===false),"approval gates");req(m.groups.length===5&&m.groups.every(x=>x.gap&&x.checks.length>=3),"gap checklist");return problems}
test('inventory separates actual prior audit, derived and synthetic; 52 checkpoint IDs remain present',()=>{assert.deepEqual(validate(manifest,rows),[]);assert.equal(requirementTextFingerprint(raw),APPROVED_BASELINE_SHA256);});
test('rejects promotion or synthetic relabeling without approval',()=>{for(const change of [m=>m.authorization.dbApply=true,m=>m.rawOriginals[0].modelEligible=true,m=>m.fixturePolicy.actualLabelAllowed=true,m=>m.repositoryDerived[0].original=true,m=>m.requirements.data.pop()]){const m=structuredClone(manifest);change(m);assert.ok(validate(m,rows).length>0);}});

import {CORE_INDICATORS} from '../src/analysis/phase2-core-indicators.mjs';
const shocks=JSON.parse(readFileSync(new URL('../docs/phase2/financial-shock-evidence-inventory-20261215.json',import.meta.url),'utf8'));
test('approved 17 shock periods and 40-indicator evidence status stay distinct from empirical readiness',()=>{const ids=CORE_INDICATORS.map(x=>x.id),p=shocks.priorAudit,s=p.seriesMetadata;assert.equal(shocks.cases.length,17);assert.deepEqual(shocks.cases.map(x=>x.id),Array.from({length:17},(_,i)=>'SHOCK-'+String(i+1).padStart(2,'0')));assert.deepEqual(shocks.cases.map(x=>x.name),["닷컴버블 붕괴","엔론 파산","월드컴 사태","글로벌 금융위기","유럽 재정위기","스위스프랑 급등","중국 금융시장 불안","변동성 상품 붕괴","미국 증시 급락","미국 레포시장 불안","코로나19 금융충격","아케고스 사태","인플레이션 및 금리인상","영국 국채시장 위기","암호화폐 금융기관 붕괴","실리콘밸리은행 파산","엔캐리 트레이드 청산"]);assert.equal(s.length,16);assert.equal(new Set(s.map(x=>x.id)).size,14);assert.equal(s.reduce((n,r)=>n+r.observations,0),61078);assert.equal(s.reduce((n,r)=>n+r.missing,0),1042);assert.equal(s.reduce((n,r)=>n+r.qualityFlagged,0),4);for(const c of shocks.cases){assert.deepEqual([...c.priorAuditPeriodIntersectsIds,...c.priorAuditNoPeriodIntersectionIds,...c.noPriorAuditIds].sort(),[...ids].sort());assert.deepEqual(c.priorAuditPeriodIntersectsIds,p.indicatorIds.filter(id=>s.some(r=>r.id===id&&r.first<=c.periodEnd&&r.last>=c.periodStart)));assert.equal(c.eventDate,null);assert.equal(c.eventDateVerified,false);assert.equal(c.verifiedAsOfIndicatorCount,0);assert.equal(c.empiricalReady,false);assert.deepEqual(c.indexEvidence,{NDX:'original-not-located',SPX:'original-not-located'});}assert.equal(shocks.controls.selection,'not-frozen');assert.equal(shocks.currentLookup.currentRawByteAudit,false);assert.equal(shocks.currentLookup.artifact.contentsInspected,false);assert.ok(Object.values(shocks.gates).every(x=>x===false));});

const recovered=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url),'utf8'));
test('recovered 20-year research history is not official data or verified financial shock outcomes',()=>{assert.equal(recovered.archive.crcPassed,true);assert.equal(recovered.archive.rawInGit,false);assert.equal(recovered.archive.persistentBackupVerified,false);assert.match(recovered.archive.sha256,/^[a-f0-9]{64}$/);assert.equal(recovered.audit.commonDates,5032);assert.equal(recovered.audit.commonNumericDates,5032);assert.equal(recovered.audit.dateSymmetricDifference,0);for(const x of Object.values(recovered.audit.series)){assert.equal(x.count,5032);assert.equal(x.numeric,5032);assert.equal(x.missing,0);assert.equal(Object.values(x.annual).reduce((s,n)=>s+n,0),5032);}assert.deepEqual(recovered.cases.map(c=>c.id),shocks.cases.map(c=>c.id));assert.deepEqual(recovered.cases.filter(c=>!c.recoveredIndexPeriodIntersects).map(c=>c.id),['SHOCK-01','SHOCK-02','SHOCK-03']);assert.ok(recovered.cases.every(c=>c.eventDate===null&&!c.eventDateVerified&&!c.empiricalReady));assert.equal(recovered.audit.rightsVerified,false);assert.equal(recovered.audit.calendarVerified,false);assert.equal(recovered.audit.firstAvailableVerified,false);assert.ok(Object.values(recovered.gates).every(x=>x===false));});

const anchorEvidence=JSON.parse(readFileSync(new URL('../docs/phase2/financial-shock-anchor-evidence-20261215.json',import.meta.url),'utf8'));
test('official announcement candidates and sampled exchange notices do not finalize shock D-days',()=>{assert.deepEqual(anchorEvidence.cases.map(c=>c.id),shocks.cases.map(c=>c.id));assert.equal(anchorEvidence.cases.filter(c=>c.anchor!==null).length,6);assert.ok(anchorEvidence.cases.every(c=>c.finalDday===null&&c.marketFirstDeclineDate===null&&!c.empiricalReady));assert.equal(anchorEvidence.proxyCalendar.sessions,5032);assert.equal(anchorEvidence.proxyCalendar.ndxMissing+anchorEvidence.proxyCalendar.spxMissing+anchorEvidence.proxyCalendar.ndxExtra+anchorEvidence.proxyCalendar.spxExtra,0);assert.equal(anchorEvidence.exchangeCheckpoints.length,5);assert.equal(anchorEvidence.exchangeCheckpoints.filter(c=>c.reviewedThisStep).length,3);assert.ok(anchorEvidence.exchangeCheckpoints.every(c=>c.status==='match'));assert.ok(Object.values(anchorEvidence.gates).every(x=>x===false));});

const anchorV2=JSON.parse(readFileSync(new URL('../docs/phase2/financial-shock-anchor-evidence-v2-20261215.json',import.meta.url),'utf8'));
test('all 17 candidates retain distinct event and source publication chronology with no empirical promotion',()=>{assert.deepEqual(anchorV2.cases.map(c=>c.id),anchorEvidence.cases.map(c=>c.id));assert.equal(anchorV2.cases.filter(c=>c.anchor!==null).length,17);assert.equal(anchorV2.cases.filter(c=>c.anchor.kind==='retrospective-event-candidate').length,10);assert.deepEqual(anchorV2.cases.filter(c=>c.anchor.alignmentStatus==='outside-history').map(c=>c.id),['SHOCK-01','SHOCK-02','SHOCK-03']);assert.deepEqual(anchorV2.cases.filter(c=>c.anchor.alignmentStatus==='anchor-not-observed').map(c=>c.id),['SHOCK-05']);assert.equal(anchorV2.cases.filter(c=>c.anchor.alignmentStatus==='candidate-observed').length,13);assert.ok(anchorV2.cases.every(c=>c.finalDday===null&&c.marketFirstDeclineDate===null&&!c.empiricalReady&&!c.anchor.preEventEvidenceEligible));assert.ok(anchorV2.cases.filter(c=>c.anchor.kind==='retrospective-event-candidate').every(c=>!c.anchor.publicationInstantVerified&&(c.anchor.publicationDate===null||c.anchor.publicationDate>=c.anchor.date)));assert.equal(anchorV2.vintageResearch.routes.length,6);assert.equal(anchorV2.vintageResearch.valuesRetrieved,0);assert.ok(anchorV2.vintageResearch.routes.every(r=>r.routeVerified&&!r.rightsVerified&&!r.vintageValuesRetrieved&&!r.firstAvailableVerified&&!r.modelEligible));assert.ok(Object.values(anchorV2.gates).every(x=>x===false));});

import {reviewResearchSourceInventory,PRIOR_SERIES_METADATA,PRIOR_INDEX_AUDIT,PRIOR_GROUPS} from '../src/analysis/phase2-research-source-inventory.mjs';
import {buildEventSourceQueue} from '../src/analysis/phase2-event-source-queue.mjs';
test('unified inventory preserves 40 IDs and 16 risk domains, prior metadata and no actual promotion',()=>{
 const r=reviewResearchSourceInventory();
 assert.equal(r.indicatorCount,40);assert.equal(r.priorCount,14);assert.equal(r.noPriorCount,26);assert.equal(r.actualVerifiedCount,0);assert.equal(r.domains.length,16);assert.equal(r.domains.reduce((n,d)=>n+d.priorAudit,0),14);assert.deepEqual(r.indicators.map(i=>i.id),CORE_INDICATORS.map(i=>i.id));assert.ok(r.indicators.every(i=>!i.actualOriginalVerified&&!i.modelEligible));
 assert.deepEqual(PRIOR_SERIES_METADATA,shocks.priorAudit.seriesMetadata.map(({id,file,series,unit,first,last,observations,missing,qualityFlagged})=>({id,file,series,unit,first,last,observations,missing,qualityFlagged})));
 assert.deepEqual(PRIOR_INDEX_AUDIT,JSON.parse(readFileSync(new URL('../docs/phase2/index-study-readiness-checkpoint-20261215.json',import.meta.url),'utf8')).priorAudit);
 assert.deepEqual(PRIOR_GROUPS,manifest.groups.map(({id,scope,candidates,gap})=>({id,scope,candidates,gap})));
 assert.equal(r.indices[0].recovered.count,5032);assert.equal(r.indices[0].recoveredSpan,'partial-overlap');
 const q=reviewResearchSourceInventory({from:'2024-01-01',to:'2026-12-04'});assert.equal(q.indicators.find(i=>i.id==='I07').period,'outside');assert.equal(q.indices[0].recoveredSpan,'bounds-cover');assert.equal(q.actualVerifiedCount,0);
 assert.throws(()=>reviewResearchSourceInventory({from:'1989-01-01'}));assert.throws(()=>reviewResearchSourceInventory({from:'1999-12-31'}),/2000년 이후/);assert.equal(reviewResearchSourceInventory({from:'2000-01-01'}).from,'2000-01-01');assert.throws(()=>reviewResearchSourceInventory({to:'2027-01-01'}));assert.throws(()=>reviewResearchSourceInventory({from:'2024-02-31'}));
});
test('grouped original observation coverage is aggregate, not first window',()=>{
 const a={baseDate:'2024-01-02',targetDate:'2024-01-12',role:'observation',sourceRef:'fixture',expectedSha256:'a'.repeat(64),classification:'research-original-unverified',rights:'local-use-declared',status:'declared-byte-match',linkStatus:'linked-local',byteMatch:true,filename:'x.txt'};
 const b={...a,baseDate:'2000-01-02',targetDate:'2000-01-12'};
 const r=buildEventSourceQueue([a,b],{signalId:'I10',ticker:'NDX'});assert.equal(r.taskCount,1);assert.equal(r.tasks[0].indexPrior.covers,false);assert.equal(r.tasks[0].indexPrior.intersects,true);assert.equal(r.tasks[0].affectedWindows,2);
});

import {VINTAGE_ROUTE_CANDIDATES,SUPPLEMENTAL_MACRO_HISTORY} from '../src/analysis/phase2-core-acquisition-plan.mjs';
test('40 acquisition plans retain approved cadence, existing route evidence and derived dependencies without enabling transport',()=>{
 const r=reviewResearchSourceInventory(),p=r.acquisition.plans;
 assert.equal(p.length,40);assert.deepEqual(p.map(x=>x.frequency),CORE_INDICATORS.map(x=>x.frequency));assert.deepEqual(p.map(x=>x.sourceDefinition),CORE_INDICATORS.map(x=>x.source));
 assert.equal(r.acquisition.counts.direct,13);assert.equal(r.acquisition.counts.vintage,6);assert.equal(r.acquisition.counts.derived,5);assert.equal(r.acquisition.counts.automaticEnabled,0);
 assert.ok(p.every(x=>!x.rightsVerified&&!x.actualCollected&&!x.automaticTransportEnabled&&!x.modelEligible&&x.definitionCheck&&x.manualFallback));
 assert.deepEqual(p.find(x=>x.indicatorId==='I12').dependencies,['NDX','SPX']);assert.ok(p.find(x=>x.indicatorId==='I22').steps.includes('freeze-calculation'));
 assert.equal(p.find(x=>x.indicatorId==='I27').directPage,null);assert.match(p.find(x=>x.indicatorId==='I27').definitionCheck,/대체 금지/);assert.ok(p.find(x=>x.indicatorId==='I07').steps.includes('recover-existing'));
 const v=JSON.parse(readFileSync(new URL('../docs/phase2/alfred-manual-collection-plan-20261215.json',import.meta.url),'utf8'));
 assert.deepEqual(VINTAGE_ROUTE_CANDIDATES,v.series.map(({indicatorId,seriesId,url})=>({indicatorId,seriesId,url})));
 const m=JSON.parse(readFileSync(new URL('../docs/phase2/macro-edition-study-readiness-checkpoint-20261215.json',import.meta.url),'utf8'));
 assert.deepEqual(SUPPLEMENTAL_MACRO_HISTORY,{treasury:m.priorEvidence.treasury,M2:m.priorEvidence.M2,fedAssets:m.priorEvidence.fedAssets});
 assert.equal(p.find(x=>x.indicatorId==='I07').supplementalPrior.last,'2026-12-08');assert.equal(r.actualVerifiedCount,0);
});

import {RECOVERY_REAUDIT} from '../src/analysis/phase2-source-recovery-plan.mjs';
test('recovery checkpoint keeps actual byte re-audit separate from missing search and model gates',()=>{
 const r=reviewResearchSourceInventory(),rec=r.recovery;
 assert.deepEqual(rec.counts,{priorFiles:12,sessionReauditedFiles:2,notLocatedFiles:10,sessionReauditedIndicators:2,additionalIndicators:26,independentlyVerifiedIndicators:0});
 assert.equal(rec.recoveryJobs.length,12);assert.equal(rec.plans.length,40);assert.equal(rec.additionalPlans.length,26);assert.equal(rec.absenceProven,false);assert.equal(rec.automaticCollectionAllowed,false);assert.equal(rec.modelEligible,false);
 const cp=JSON.parse(readFileSync(new URL('../docs/phase2/original-recovery-checkpoint-20261215.json',import.meta.url),'utf8'));assert.deepEqual(RECOVERY_REAUDIT,cp.actualReaudit);
 assert.ok(rec.files.every(x=>!x.sourceVerified&&!x.rightsVerified&&!x.persistentBackupVerified&&!x.modelEligible));assert.ok(rec.files.filter(x=>!x.audit).every(x=>x.state==='not-located-in-search'));
 assert.equal(rec.files.find(x=>x.name==='VIX_History.csv').audit.scope2000.ohlcFlagged,4);assert.equal(rec.files.find(x=>x.name==='VIX_History.csv').audit.ohlcFlagged,47);
 assert.deepEqual(rec.recoveryJobs.find(x=>x.name==='FRB_H41.csv').indicatorIds,['I02','I05']);assert.equal(rec.indexHistory.NDX.count,5032);assert.equal(rec.indexHistory.persistentBackupVerified,false);assert.equal(r.actualVerifiedCount,0);
});

import {emptySourceReview,appendSourceReview,reviewSourceLedger,sourceReviewTargets,SOURCE_REVIEW_CHECKS} from '../src/analysis/phase2-source-review-ledger.mjs';
test('source review ledger separates file/indicator/index and declared permissions from authorization',()=>{
 const opts={consent:true,asOf:'2026-12-15T12:00:00Z'},targetId='file:VIX_History.csv',draft={targetId,check:'local-research-rights',recordedAt:'2026-12-15T01:00:00Z',decision:'declared-supported',evidenceRef:'terms-v1',note:null,classification:'research-declaration'};
 assert.equal(sourceReviewTargets().length,54);assert.equal(SOURCE_REVIEW_CHECKS.length,9);
 let p=appendSourceReview(emptySourceReview(),draft,opts);assert.equal(p.entries[0].boundSha256,RECOVERY_REAUDIT[0].sha256);
 let r=reviewSourceLedger(p,opts),v=r.rows.find(x=>x.id===targetId);assert.equal(v.supported,1);assert.equal(v.localUseAuthorized,false);assert.equal(r.rows.find(x=>x.id==='indicator:I10').supported,0);assert.equal(r.independentlyVerifiedTargets,0);
 p=appendSourceReview(p,{...draft,decision:'declared-blocked',recordedAt:'2026-12-15T02:00:00Z'},opts);r=reviewSourceLedger(p,opts);assert.equal(r.blockedTargets,1);assert.equal(p.entries[1].version,2);
 p=appendSourceReview(p,{...draft,check:'sharing-rights',classification:'synthetic'},opts);r=reviewSourceLedger(p,opts);assert.equal(r.rows.find(x=>x.id===targetId).checks.find(x=>x.check==='sharing-rights').status,'synthetic-only');assert.equal(r.sharingAllowed,false);
 for(const change of [x=>x.entries[0].boundSha256='f'.repeat(64),x=>x.entries[0].evidenceRef=null,x=>x.entries[1].version=3,x=>x.entries[1].recordedAt='2026-12-16T00:00:00Z',x=>x.entries[0].localUseAuthorized=true]){const z=structuredClone(p);change(z);assert.throws(()=>reviewSourceLedger(z,opts));}
 assert.throws(()=>reviewSourceLedger(p,{...opts,consent:false}));
});

import {reviewedSourceRights,CBOE_RIGHTS_EVIDENCE} from '../src/analysis/phase2-source-rights-evidence.mjs';
test('official source rights review remains blocked and synthetic updates cannot supersede research declarations',()=>{
 const cp=JSON.parse(readFileSync(new URL('../docs/phase2/cboe-source-rights-review-20261215.json',import.meta.url),'utf8'));
 assert.deepEqual(CBOE_RIGHTS_EVIDENCE,cp.sources);
 const opts={consent:true,asOf:'2026-12-15T12:00:00Z'},targetId='file:VIX_History.csv',base={targetId,check:'sharing-rights',recordedAt:'2026-12-15T01:00:00Z',decision:'declared-blocked',evidenceRef:'terms',note:null,classification:'research-declaration'};
 let p=appendSourceReview(emptySourceReview(),base,opts);
 p=appendSourceReview(p,{...base,recordedAt:'2026-12-15T02:00:00Z',decision:'declared-supported',classification:'synthetic'},opts);
 let r=reviewSourceLedger(p,opts),row=r.rows.find(x=>x.id===targetId),check=row.checks.find(x=>x.check==='sharing-rights');
 assert.equal(check.status,'declared-blocked');assert.equal(check.version,2);assert.equal(check.decisionVersion,1);assert.equal(check.syntheticVersion,2);assert.equal(r.blockedTargets,1);
 p=appendSourceReview(p,{...base,recordedAt:'2026-12-15T03:00:00Z',decision:'pending'},opts);assert.equal(p.entries[2].version,3);r=reviewSourceLedger(p,opts);assert.equal(r.rows.find(x=>x.id===targetId).checks.find(x=>x.check==='sharing-rights').status,'pending');
 for(const id of cp.targetIds){const x=reviewedSourceRights(id);assert.equal(x.personalResearch,'scope-review-required');assert.equal(x.sharedService,'not-authorized');assert.equal(x.empiricalModelUse,'not-authorized');assert.equal(x.licenseObtained,false);assert.equal(x.modelEligible,false);}
 assert.equal(reviewedSourceRights('indicator:I01').provider,'Federal Reserve Board');assert.equal(reviewedSourceRights('indicator:I27'),null);assert.equal(r.modelEligible,false);assert.equal(r.automaticCollectionAllowed,false);
});

import {officialMacroRights,OFFICIAL_MACRO_RIGHTS_GROUPS} from '../src/analysis/phase2-source-rights-evidence.mjs';
test('official publisher rights candidates are scoped and never authorize third-party routes or actual collection',()=>{
 const cp=JSON.parse(readFileSync(new URL('../docs/phase2/official-macro-rights-review-20261215.json',import.meta.url),'utf8'));
 assert.deepEqual(OFFICIAL_MACRO_RIGHTS_GROUPS,cp.groups);
 const r=reviewResearchSourceInventory();assert.equal(r.acquisition.counts.officialRightsCandidates,14);
 assert.equal(officialMacroRights('indicator:I18').provider,'BLS');assert.equal(officialMacroRights('indicator:I09').basis,'government-work-candidate');
 for(const id of ['indicator:I10','indicator:I11','indicator:I19','indicator:I34','indicator:I27','index:NDX'])assert.equal(officialMacroRights(id),null);
 assert.equal(officialMacroRights('file:FRB_H10.zip').provider,'Federal Reserve Board');
 for(const p of r.acquisition.plans){assert.equal(p.automaticTransportEnabled,false);assert.equal(p.rightsVerified,false);assert.equal(p.modelEligible,false);}
 const x=officialMacroRights('indicator:I01');assert.match(x.scope,/Not FRED/);assert.equal(x.sharedService,'not-authorized');assert.equal(x.sourceIdentityVerified,false);
});

import {EXTRACT_CHECKPOINT,extractInventory,openPinnedOfficialExtract,parseExtractForReview} from '../src/analysis/phase2-official-extract-view.mjs';
test('118 extracted metadata is distinct from original audit and verified point-in-time coverage',async()=>{
 const cp=JSON.parse(readFileSync(new URL('../docs/phase2/official-extract-preflight-20261215.json',import.meta.url),'utf8'));assert.deepEqual(EXTRACT_CHECKPOINT.series,cp.series);assert.deepEqual(EXTRACT_CHECKPOINT.nominalOverlap,cp.nominalOverlap);
 const r=reviewResearchSourceInventory();assert.equal(r.officialExtract.totalRows,127);assert.equal(r.officialExtract.numeric,126);assert.equal(r.officialExtract.missing,1);assert.equal(r.officialExtract.indicatorCount,4);assert.equal(r.priorCount,14);assert.equal(r.actualVerifiedCount,0);
 assert.equal(extractInventory('2024-01-01','2024-12-31').rows.find(x=>x.indicatorId==='I07').span,'outside');assert.equal(extractInventory('2025-10-05','2025-10-05').rows.find(x=>x.indicatorId==='I18').span,'bounds-intersect-only');
 await assert.rejects(()=>openPinnedOfficialExtract(new Uint8Array(12075),{consent:true}),/해시 불일치/);await assert.rejects(()=>openPinnedOfficialExtract(new Uint8Array(12075)),/이용 확인/);
});
test('unverified parse retains missing month and computes paired spread without promotion',()=>{
 const B='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?';
 const p={format:'INVESTLAB_OFFICIAL_WEB_TABLE_EXTRACT_V1',classification:'actual-official-public-table-transcription-not-raw-download',reviewDate:'2026-12-15',sourceRawBytesAcquired:false,firstAvailableVerified:false,calendarVerified:false,modelEligible:false,bls:{indicatorId:'I18',seriesId:'LNS14000000',unit:'percent seasonally adjusted',sources:['https://data.bls.gov/timeseries/LNS14000000?years_option=all_years','https://www.bls.gov/charts/employment-situation/civilian-unemployment-rate.htm'],rows:[{period:'2025-10',valuePct:null,flag:'official-missing-appropriations-lapse'},{period:'2025-11',valuePct:'3.123',flag:null}]},treasuryReal:{indicatorId:'I09',unit:'percent',sources:[B+'field_tdr_date_value=2024&type=daily_treasury_real_yield_curve',B+'field_tdr_date_value=2025&type=daily_treasury_real_yield_curve',B+'type=daily_treasury_real_yield_curve'],rows:[{date:'2024-01-02',real10yPct:'-0.5'}]},treasuryNominal:{indicatorIds:['I07','I08'],unit:'percent',source:B+'page=5&type=daily_treasury_yield_curve',rows:[{date:'2026-12-09',nominal2yPct:'3.2',nominal10yPct:'3.5',segment:'after-prior-cutoff'}]}};
 const r=parseExtractForReview(p);assert.equal(r.series.I18[0].value,null);assert.equal(r.spread[0].value,'0.3');assert.equal(r.classification,'unverified-local-parse');assert.equal(r.modelEligible,false);
 p.bls.rows[1].period='2025-12';assert.throws(()=>parseExtractForReview(p),/월별 누락/);
});
