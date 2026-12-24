import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditCompletionLedger,auditApprovedSupersessions,buildRequirementCorrespondenceIndex,requirementCorrespondence,parseQuotedCsv,auditApprovedConflictRegister,auditCboeProjectScope} from '../scripts/audit-phase2-requirements.mjs';
const read=name=>readFileSync(new URL('../docs/phase2/'+name,import.meta.url),'utf8');
const trace=read('requirements-traceability.csv'),triage=read('completion-first-initial-triage-20261215.csv'),ledger=JSON.parse(read('completion-first-verified-local-20261215.json'));
const audit=(l=ledger,t=triage)=>auditCompletionLedger(trace,t,l);
test('derive all completion routes from the frozen baseline and successful local evidence',()=>{
 const a=audit();assert.deepEqual(a.issues,[]);assert.equal(a.canonical.total,587);assert.equal(a.canonical.partial,535);assert.equal(Object.values(a.adjustedTriage).reduce((x,y)=>x+y,0),535);assert.equal(a.adjustedTriage.A+a.verifiedFromUnconfirmed,ledger.verified.length);assert.equal(a.operationalAcceptanceVerified,0);assert.equal(a.actualCompletionVerified,false);assert.equal(a.recordedEvidenceMetadataOnly,true);
});
test('reject a wrong initial route and wrong aggregate despite unchanged A and total',()=>{
 const l=structuredClone(ledger);l.verified.find(e=>e.id==='08').previousRoute='B';l.counts.adjustedTriage.B--;l.counts.adjustedTriage.C++;const r=audit(l);assert.ok(r.issues.some(s=>s.includes('previous route mismatch 08')));assert.ok(r.issues.some(s=>s.includes('adjusted triage mismatch B')));assert.ok(r.issues.some(s=>s.includes('adjusted triage mismatch C')));
});
test('reject missing and duplicate triage IDs and duplicated verified IDs',()=>{
 const lines=triage.trimEnd().split('\n');const first=lines[1].match(/^"([^"]+)"/)[1];assert.ok(audit(ledger,[lines[0],...lines.slice(2)].join('\n')+'\n').issues.includes('missing triage '+first));assert.ok(audit(ledger,triage.trimEnd()+'\n'+lines[1]+'\n').issues.includes('invalid or duplicate triage '+first));const l=structuredClone(ledger);l.verified.push(l.verified[0]);assert.ok(audit(l).issues.some(s=>s.includes('duplicate verified ID')));
});
test('reject unverified local evidence, unknown partial-evidence scope, and operational promotion',()=>{
 const l=structuredClone(ledger);l.verified[0].ci.result='failure';l.verified[0].operationalAcceptance='accepted';l.verifiedSubcriteria[0].ids=['99-999'];l.counts.operationalAcceptanceVerified=1;const r=audit(l);assert.ok(r.issues.some(s=>s.includes('invalid local verification evidence')));assert.ok(r.issues.some(s=>s.includes('invalid partial evidence')));assert.ok(r.issues.some(s=>s.includes('operational acceptance outside local-only scope')));
});
test('unconfirmed promotion requires exact approved source and criterion, verified evidence, and separate tally',()=>{
 const e=ledger.verified.find(e=>e.id==='22-21');assert.ok(e);assert.equal(e.previousRoute,'unconfirmed');
 const r=audit();assert.equal(r.verifiedFromUnconfirmed,3);assert.equal(r.canonical.unconfirmed,51);
 for(const mutate of [e=>{delete e.sourceConfirmation;},e=>{e.sourceConfirmation.criterion+=' changed';},e=>{e.original+=' changed';},e=>{e.sourceConfirmation.path='unrelated.md';},e=>{e.sourceConfirmation.readOnly=false;},e=>{e.previousRoute='B';}]){
  const l=structuredClone(ledger);mutate(l.verified.find(e=>e.id==='22-21'));assert.ok(audit(l).issues.some(s=>s.includes('unknown or duplicate verified ID 22-21')));
 }
 const structural=ledger.verified.find(e=>e.id==='23-67');assert.ok(structural);assert.equal(structural.previousRoute,'unconfirmed');
 for(const invalid of ['docs/phase2/research/candidate-bundle-20261225-structural-auto-discovery.md','docs/phase2/requirements/source-unrelated.md']){
  const l=structuredClone(ledger);l.verified.find(e=>e.id==='23-67').sourceConfirmation.path=invalid;assert.ok(audit(l).issues.some(s=>s.includes('unknown or duplicate verified ID 23-67')));
 }
 const cycle=ledger.verified.find(e=>e.id==='22-29');assert.ok(cycle);assert.equal(cycle.previousRoute,'unconfirmed');assert.equal(cycle.sourceConfirmation.path,'docs/phase2/requirements/source-22-21-32-response.md');
 const l=structuredClone(ledger);l.counts.verifiedFromUnconfirmed=0;assert.ok(audit(l).issues.includes('verified-from-unconfirmed count mismatch'));
});
test('partial evidence cannot inflate development count',()=>{
 const l=structuredClone(ledger);l.counts.developmentCompletionVerified++;assert.ok(audit(l).issues.includes('development completion count mismatch'));
});

const mapping=read('integrated-execution-mapping.csv'),index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger),lookup=id=>index.get(id);
test('23-186 exact original, stage, implementation, CI and route can be retrieved for each ID',()=>{
 const r=lookup('23-137');assert.deepEqual(requirementCorrespondence(trace,mapping,triage,ledger,'23-137'),r);assert.equal(r.approvedRequirement,'기본 이벤트 목록 최근 1개월 설정');assert.equal(r.assignedStage,'D4');assert.equal(r.canonicalStatus,'부분 구현');assert.equal(r.initialRoute,'B');assert.equal(r.currentRoute,'A');assert.equal(r.developmentCompletion,'verified-local');assert.equal(r.operationalAcceptance,'pending');assert.ok(r.canonicalImplementationPaths.length);assert.ok(r.verifiedLocalEvidence.paths.some(e=>e.path==='tests/market-inflection.browser.test.mjs'));assert.equal(r.verifiedLocalEvidence.ci.runId,49688246646);assert.equal(r.actualAcceptanceInferred,false);
 const all=index.ids.map(lookup);assert.equal(all.length,587);assert.equal(new Set(all.map(x=>x.id)).size,587);assert.equal(all.filter(x=>x.developmentCompletion==='verified-local').length,ledger.verified.length);
});
test('23-186 unverified and partial evidence remain distinct from actual completed records',()=>{
 const replaced=lookup('23-107');assert.equal(replaced.developmentCompletion,'superseded');assert.equal(replaced.currentRoute,null);assert.equal(replaced.verifiedLocalEvidence,null);
 const pending=lookup(parseQuotedCsv(trace).slice(1).find(r=>r[7]==='미확인'&&!ledger.verified.some(e=>e.id===r[0]))[0]);assert.equal(pending.verifiedLocalEvidence,null);assert.notEqual(pending.developmentCompletion,'verified-local');
 const anyPartial=ledger.verifiedSubcriteria.flatMap(e=>e.ids).find(id=>!ledger.verified.some(e=>e.id===id)&&id!=='23-107');const partial=lookup(anyPartial);assert.equal(partial.developmentCompletion,'partial-evidence-only');assert.equal(partial.verifiedLocalEvidence,null);assert.ok(partial.partialEvidence.length);assert.throws(()=>lookup('99-999'),/unknown or ambiguous/);
});
test('23-185 replacement history 23-107 -> 23-136 is preserved and status contradictions fail closed',()=>{
 assert.deepEqual(auditApprovedSupersessions(trace,ledger).issues,[]);const rows=parseQuotedCsv(trace);const csv=rs=>rs.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\n')+'\n';
 for(const mutation of [rs=>{rs.find(r=>r[0]==='23-107')[7]='부분 구현';},rs=>{rs.find(r=>r[0]==='23-136')[11]='history removed';},rs=>{rs.find(r=>r[0]==='23-137')[7]='대체됨';}]){const bad=structuredClone(rows);mutation(bad);assert.ok(auditApprovedSupersessions(csv(bad),ledger).issues.length);}
 const l=structuredClone(ledger);l.verified.push({id:'23-107'});assert.ok(auditApprovedSupersessions(trace,l).issues.includes('superseded ID promoted 23-107'));
});

const conflictRegister=JSON.parse(read('approved-requirement-conflict-register-20261216.json')),cboe=JSON.parse(read('cboe-source-rights-review-20261215.json'));
test('23-185 all eight archived approved conflict resolutions are linked to canonical IDs and scope only',()=>{
 const r=auditApprovedConflictRegister(trace,ledger,conflictRegister);assert.deepEqual(r.issues,[]);assert.equal(r.topics,8);assert.equal(r.actualCompletionVerified,false);assert.equal(r.automaticConflictResolution,false);assert.ok(r.rows.every(e=>e.underlyingAcceptanceInferred===false));
});
test('reject missing/duplicate conflict, incorrect requirement link and changed approved control',()=>{
 for(const mutate of [x=>x.decisions.pop(),x=>x.decisions.push(x.decisions[0]),x=>x.decisions[0].requirementIds[0]='23-137',x=>x.decisions[0].control.chartDefaultMonths=36,x=>x.decisions.find(d=>d.key==='research-storage').control.actualDbAuthorized=true,x=>x.decisions.find(d=>d.key==='institution-thresholds').control.actualAlertOrModelAuthorized=true]){const bad=structuredClone(conflictRegister);mutate(bad);assert.ok(auditApprovedConflictRegister(trace,ledger,bad).issues.length);}
});
test('Cboe project-only personal offline learning scope retains all held permissions and historical restriction',()=>{
 const r=auditCboeProjectScope(cboe);assert.deepEqual(r.issues,[]);assert.equal(r.providerConsentEstablished,false);assert.equal(r.actualResearchOrOperationalAcceptanceInferred,false);
});
test('Cboe guard rejects sharing, trading, derivative product, cross-source validation, automatic use, FRED mix and approval-gate removal',()=>{
 for(const k of Object.keys(cboe.currentProjectScope.blocked)){const b=structuredClone(cboe);b.currentProjectScope.blocked[k]=false;assert.ok(auditCboeProjectScope(b).issues.length,k);}
 for(const mutate of [b=>b.licenseObtained=true,b=>b.currentProjectScope.providerConsentObtained=true,b=>b.currentProjectScope.fredVixclsAuthorized=true,b=>b.currentProjectScope.existingFilesOnly.push('VIXCLS.csv'),b=>b.currentProjectScope.heldGates.pop(),b=>b.currentProjectScope.escalateBeforeAnyExpandedUse=false,b=>b.historicalDecisions.personalResearch='authorized']){const b=structuredClone(cboe);mutate(b);assert.ok(auditCboeProjectScope(b).issues.length);}
});

test('private A-01 Cboe execution metadata has no source or derived financial values and cannot imply acceptance',()=>{
 const m=JSON.parse(read('a01-cboe-private-offline-review-671-20261216.json'));
 assert.deepEqual(Object.keys(m).sort(),['asOf','execution','existingSourceNames','format','limitations','method','notes','previousHold','requestedResearchWindow','reviewCode','scopeReference'].sort());
 assert.equal(m.format,'INVESTLAB_A01_CBOE_PRIVATE_REVIEW_METADATA_V1');assert.deepEqual(m.existingSourceNames,['VIX_History.csv','VXN_History.csv']);assert.deepEqual(m.requestedResearchWindow,{from:'2023-12-16',to:'2026-12-16'});
 for(const key of ['localOnly','existingFilesOnly','eachSourceIndependently','reviewExecuted','readOnly'])assert.equal(m.execution[key],true);
 for(const key of ['sourceValuesPublished','derivedValuesPublished','resultFileCreated','rawDataUploaded','derivedDataUploaded','otherSourceUsed','downloadedNewData','automaticCollection','actualModelOrTradingUse'])assert.equal(m.execution[key],false);
 assert.equal(Object.keys(m.execution).length,14);assert.ok(Object.values(m.limitations).every(v=>v===false));assert.equal(m.scopeReference.path,'docs/phase2/cboe-source-rights-review-20261215.json');
});

test('23-185 approved decision text and both supersession directions are available at lookup',()=>{
 const reg=structuredClone(conflictRegister);reg.decisions.reverse();
 const x=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,reg);
 for(const id of ['23-107','23-136']){
  const row=x.get(id);assert.equal(row.resolutions[0].key,'graph-default');
  assert.match(row.resolutions[0].resolution,/3개월/);
  assert.deepEqual(row.supersessions,[{oldId:'23-107',newId:'23-136'}]);
 }
 assert.equal(index.get('23-107').resolutions,null);
 for(const field of ['prior','resolution']){
  const changed=structuredClone(reg);changed.decisions[0][field]+=' changed';
  assert.throws(()=>buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,changed),/invalid approved/);
 }
});
test('23-186 the 2131–2141 evidence batch links implementation and tests without promotion',()=>{
 const r=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const ids=new Set();
 for(const id of r.ids){
  const row=r.get(id);
  for(const e of row.partialEvidence.filter(e=>/^# 21(3[1-9]|4[01])차/.test(e.scope))){
   ids.add(e.ci.jobId);
   assert.ok(e.paths.some(x=>x.path.startsWith('tests/')));
   assert.ok(e.paths.some(x=>x.path.startsWith('src/')));
   assert.equal(e.ci.result,'success');assert.equal(row.actualAcceptanceInferred,false);
  }
 }
 assert.equal(ids.size,11);
 for(const id of ['23-183','23-184']){
  const row=r.get(id);assert.ok(row.partialEvidence.some(e=>e.ci.jobId===157970803992));
  assert.equal(row.operationalAcceptance,'pending');
 }
});
test('23-192 source group links exact monthly jobs without inheriting sibling evidence',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const row=index.get('23-192');
 const group=row.sourceGroups.find(g=>g.path==='docs/phase2/requirements/source-23-187-192-response.md');
 assert.deepEqual(group.requirements.map(r=>r.id),[187,188,189,190,191,192].map(n=>'23-'+n));
 for(const [n,job] of [[187,157974348072],[189,157974348072],[190,157975654451],[191,157977221366]]){
  const id='23-'+n;
  assert.ok(group.requirements.find(r=>r.id===id).partialJobIds.includes(job));
  const e=index.get(id).partialEvidence.find(e=>e.ci.jobId===job);
  assert.ok(e.paths.some(f=>f.path.startsWith('src/')));
  assert.ok(e.paths.some(f=>f.path.startsWith('tests/')));
  assert.ok(!row.partialEvidence.some(e=>e.ci.jobId===job));
 }
 assert.ok(!index.get('23-188').partialEvidence.some(e=>e.ci.jobId===157974348072));
});
test('23-193 through 202 local research evidence retains the tested versions by requirement',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const batches=[[193,194],[195,196,197],[198],[199,200],[201,202]];
 const jobs=new Set();
 for(const [i,batch] of batches.entries()){
  const entries=ledger.verifiedSubcriteria.filter(x=>x.scope.startsWith('# '+(2147+i)+'차'));
  assert.equal(entries.length,1);
  const [e]=entries;
  assert.deepEqual(e.ids,batch.map(n=>'23-'+n));
  assert.match(e.ci.test,/^Exact candidate [a-f0-9]{40} · 단위/);
  assert.ok(e.evidence.some(f=>f.path.endsWith('.browser.test.mjs')));
  assert.ok(e.evidence.some(f=>f.path.startsWith('src/analysis/')));
  assert.ok(e.evidence.some(f=>f.path.startsWith('src/ui/')));
  jobs.add(e.ci.jobId);
  for(const id of e.ids){
   const record=index.get(id);
   assert.ok(record.partialEvidence.some(p=>p.ci.jobId===e.ci.jobId));
   assert.equal(record.actualAcceptanceInferred,false);
  }
 }
 assert.equal(jobs.size,5);
});
test('23-203 through 218 keep both SEP studies and only the matching research jobs',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const batches=[[203],[203],[204],[205],[206,207],[208,209],[210,211],[212,213],[214,215],[216],[217,218]];
 const jobs=[157988405843,157989562216,157991045271,157993948516,157995240404,157996525406,157997873141,157999257568,158000639900,158001761902,158003823924];
 assert.equal(new Set(jobs).size,batches.length);
 for(let id=203;id<=218;id++){
  const record=index.get('23-'+id);
  assert.deepEqual(record.partialEvidence.map(p=>p.ci.jobId).filter(j=>jobs.includes(j)).sort(),
   jobs.filter((j,i)=>batches[i].includes(id)).sort());
  assert.equal(record.actualAcceptanceInferred,false);
 }
 for(const job of jobs){
  const evidence=ledger.verifiedSubcriteria.filter(e=>e.ci?.jobId===job);
  assert.equal(evidence.length,1);
  assert.equal(evidence[0].developmentCompletion,'partial-evidence-only');
  assert.match(evidence[0].ci.test,/^Exact candidate [a-f0-9]{40} · 단위/);
 }
});
test('policy research 219-226 keeps validated work separate from 220 and operational acceptance',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const batches=[[219],[221],[222,223],[224],[225],[226]];
 const jobs=[158005695359,158008228791,158009651715,158010717082,158012127536,158013468750];
 assert.equal(new Set(jobs).size,batches.length);
 for(let id=219;id<=226;id++){
  const record=index.get('23-'+id);
  assert.deepEqual(record.partialEvidence.map(p=>p.ci.jobId).filter(j=>jobs.includes(j)).sort(),
   jobs.filter((j,i)=>batches[i].includes(id)).sort());
  assert.equal(record.actualAcceptanceInferred,false);
 }
 for(const job of jobs){
  const evidence=ledger.verifiedSubcriteria.filter(e=>e.ci?.jobId===job);
  assert.equal(evidence.length,1);
  assert.equal(evidence[0].stage,['D4','D4','D4','D5','D5','D7'][jobs.indexOf(job)]);
  assert.equal(evidence[0].developmentCompletion,'partial-evidence-only');
  assert.match(evidence[0].ci.test,/^Exact candidate [a-f0-9]{40} · 단위/);
 }
});
test('peak and warning evidence retains 231 and 232 without extending to unconfirmed 236',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const batches=[[230],[233],[234],[235]];
 const jobs=[158015168110,158016201251,158017138059,158018077996];
 assert.equal(new Set(jobs).size,batches.length);
 for(let id=230;id<=235;id++){
  const record=index.get('23-'+id);
  assert.deepEqual(record.partialEvidence.map(p=>p.ci.jobId).filter(j=>jobs.includes(j)).sort(),
   jobs.filter((j,i)=>batches[i].includes(id)).sort());
  assert.equal(record.actualAcceptanceInferred,false);
 }
 assert.ok(!ledger.verifiedSubcriteria.some(x=>jobs.includes(x.ci?.jobId)&&x.ids.includes('23-236')));
 for(const job of jobs){
  const evidence=ledger.verifiedSubcriteria.filter(e=>e.ci?.jobId===job);
  assert.equal(evidence.length,1);
  assert.equal(evidence[0].stage,['D4','D4','D8','D7'][jobs.indexOf(job)]);
  assert.equal(evidence[0].developmentCompletion,'partial-evidence-only');
  assert.match(evidence[0].ci.test,/^Exact candidate [a-f0-9]{40} · 단위/);
 }
});
test('existing outlook catalog and submission evidence covers only 237..239, never unconfirmed 240',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const jobs=[158027655474,158028876598,158030292325];
 for(let id=237;id<=239;id++){
  const record=index.get('23-'+id);
  assert.deepEqual(record.partialEvidence.map(p=>p.ci.jobId).filter(j=>jobs.includes(j)).sort(),
   id===237?[jobs[0],jobs[2]]:[jobs[id===239?1:0]]);
  assert.equal(record.actualAcceptanceInferred,false);
 }
 assert.ok(!ledger.verifiedSubcriteria.some(x=>jobs.includes(x.ci?.jobId)&&x.ids.includes('23-240')));
});
test('event change and fixed forecast versions retain distinct D7 evidence',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const jobs=[158034590307,158035455539];
 for(const id of [16,19,20,21]){
  const record=index.get('24-'+id);
  assert.deepEqual(record.partialEvidence.map(p=>p.ci.jobId).filter(j=>jobs.includes(j)),
   id===21?[jobs[0]]:id===19?[jobs[1]]:[]);
  assert.equal(record.actualAcceptanceInferred,false);
 }
});
test('prior signal and notebook hypothesis audits do not promote neighbouring requests',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const jobs=[158040068577,158041322462];
 for(const id of [21,22,23,24,25]){
  const record=index.get('24-'+id);
  assert.deepEqual(record.partialEvidence.map(p=>p.ci.jobId).filter(j=>jobs.includes(j)),
   id===22?[jobs[0]]:id===24?jobs:[]);
  assert.equal(record.actualAcceptanceInferred,false);
 }
});
test('fixed alert horizons and rule research remain separate from operational notification requests',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const jobs=[158044675096,158045920912];
 for(const id of [66,67,68,69,70]){
  const record=index.get('25-'+id);
  assert.deepEqual(record.partialEvidence.map(p=>p.ci.jobId).filter(j=>jobs.includes(j)),
   id===67||id===68?[jobs[0]]:id===69?[jobs[1]]:[]);
  assert.equal(record.actualAcceptanceInferred,false);
 }
});
test('risk transition, easing and directional preview retain only their own D2 evidence',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const jobs=[158062001576,158063094980,158064025511,158065190413,158066240633];
 const groups=[[51,52],[57],[53,54,59],[56],[55]];
 for(let id=51;id<=59;id++){
  const record=index.get('25-'+id);
  assert.deepEqual(record.partialEvidence.map(p=>p.ci.jobId).filter(j=>jobs.includes(j)),
   jobs.filter((j,i)=>groups[i].includes(id)));
  assert.equal(record.actualAcceptanceInferred,false);
 }
});
test('daily research and institutional conversions are restricted to their declared requirements',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const jobs=[158070009837,158072143266,158073989738];
 for(const id of ['25-47','26-2','27','26-3']){
  const record=index.get(id);
  assert.deepEqual(record.partialEvidence.map(p=>p.ci.jobId).filter(j=>jobs.includes(j)),
   id==='26-3'?[]:id==='27'?jobs.slice(1):[jobs[0]]);
  assert.equal(record.actualAcceptanceInferred,false);
 }
});
test('model comparison and closed session event checks stay separate from alert delivery',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 const jobs=[158078492123,158077197750,158080671470];
 for(const id of ['25-59','25-60','25-61','27']){
  const record=index.get(id);
  assert.deepEqual(record.partialEvidence.map(p=>p.ci.jobId).filter(j=>jobs.includes(j)),
   id==='25-60'?[jobs[0],jobs[2]]:id==='27'?[jobs[1]]:[]);
  assert.equal(record.actualAcceptanceInferred,false);
 }
});
test('2207 scheduled moves and MA confirmations retain their approved labels and independent acceptance',()=>{
 const index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,conflictRegister);
 for(const [id,job] of [['23-39',158085587647],['23-51',157200093760],['23-59',157200093760]]){
  const r=index.get(id),entry=ledger.verified.find(x=>x.id===id);
  assert.equal(r.developmentCompletion,'verified-local');
  assert.equal(entry.original,r.approvedRequirement);
  assert.equal(entry.ci.jobId,job);
  assert.equal(entry.operationalAcceptance,'pending');
  assert.equal(r.actualAcceptanceInferred,false);
 }
});
