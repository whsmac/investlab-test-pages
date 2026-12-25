// Structural requirements audit; not a functional or empirical completion gate.
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
// D10-1: immutable approved ID + exact requirement text baseline; status/evidence may evolve.
export const APPROVED_BASELINE_SHA256='d8b4099846e985be05c2296fa97c7e509795ae5fa257d79c4af9e39ec5f94d04';
export const APPROVED_BASELINE_COMMIT='e9a64837146ea4385b7c68bc13b6221446610b2e';
export function requirementTextFingerprint(trace){
 const pairs=parseQuotedCsv(trace).slice(1).map(r=>[r[0],r[2]]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 return createHash('sha256').update(JSON.stringify(pairs),'utf8').digest('hex');
}
export function parseQuotedCsv(s){
 if(typeof s!=='string')throw Error('CSV required');
 const rows=[];let row=[],field='',state='start';
 const finish=()=>{row.push(field);field='';state='start';};
 for(let i=0;i<s.length;i++){const c=s[i];
  if(state==='quoted'){if(c==='"'){if(s[i+1]==='"'){field+='"';i++;}else state='closed';}else field+=c;continue;}
  if(state==='start'&&c==='"'){state='quoted';continue;}
  if(state==='closed'&&c===','){finish();continue;}
  if(state==='closed'&&(c==='\r'||c==='\n')){if(c==='\r'&&s[i+1]==='\n')i++;finish();rows.push(row);row=[];continue;}
  throw Error('Invalid quoted CSV at '+i);
 }
 if(state==='closed'){finish();rows.push(row);}else if(state!=='start'||row.length)throw Error('Incomplete CSV');
 return rows;
}
export function auditRequirements(trace,mapping,{exists=()=>true}={}){
 const t=parseQuotedCsv(trace),m=parseQuotedCsv(mapping),issues=[];
 if(t[0]?.[0]!=='수정번호'||t[0]?.length!==14||m[0]?.[0]!=='수정번호'||m[0]?.length!==6)throw Error('CSV schema');
 const rows=t.slice(1),maps=m.slice(1),ids=new Set(),by=new Map(),status={},stage={};
 for(const r of maps){if(r.length!==6||!r[0]||!/^D(?:[0-9]|10)$/.test(r[1]))issues.push('mapping schema '+r[0]);if(by.has(r[0]))issues.push('mapping duplicate '+r[0]);by.set(r[0],r);}
 const implementation=new Set();
 for(const r of rows){
  if(r.length!==14||!/^\d{2}(?:-\d+)?$/.test(r[0])||!r[2]?.trim()||!r[8]?.trim())issues.push('trace schema '+r[0]);
  if(ids.has(r[0]))issues.push('trace duplicate '+r[0]);ids.add(r[0]);
  if(!by.has(r[0]))issues.push('missing assignment '+r[0]);
  status[r[7]]=(status[r[7]]??0)+1;const key=by.get(r[0])?.[1]??'unassigned';stage[key]??={total:0};stage[key].total++;stage[key][r[7]]=(stage[key][r[7]]??0)+1;
  if(!['미확인','부분 구현','대체됨','구현','구현 완료','검증 완료','완료'].includes(r[7]))issues.push('unknown status '+r[0]);
  if(r[13]==='완료'&&(!r[6]?.trim()||!r[10]?.trim()||!r[9]?.trim()||r[9]==='미검증'||['미확인','부분 구현','대체됨'].includes(r[7])))issues.push('unsupported completion '+r[0]);
  for(const p of (r[6]??'').split(';').map(x=>x.trim()).filter(Boolean)){implementation.add(p);if(!exists(p))issues.push('missing implementation '+r[0]+' '+p);}
 }
 for(const id of by.keys())if(!ids.has(id))issues.push('extra assignment '+id);
 return {rows:rows.length,mappingRows:maps.length,status,stage,implementationPaths:implementation.size,issues,actualCompletionVerified:false};
}

 // Completion overlay: reconcile counts to individual IDs, never infer actual functional acceptance.
// A frozen source reference can include its original numbered-line locator. Match the exact
// path and only the recognized locator syntax; do not permit a different filename or arbitrary suffix.
export function matchesCompletionSourceReference(ref,path){
 if(typeof ref!=='string'||typeof path!=='string')return false;
 if(ref===path||ref==='원문 대조 근거(구현 검증 아님): '+path||ref==='번호별 상세 원문 대조 근거(구현 검증 아님): '+path)return true;
 return ref.startsWith(path+' ')&&/^\(\d+~\d+줄 번호표 및 본문 상세조건\)$/.test(ref.slice(path.length+1));
}
export function auditCompletionLedger(trace,triage,ledger){
 const t=parseQuotedCsv(trace),u=parseQuotedCsv(triage),issues=[],rows=t.slice(1),partial=new Set(rows.filter(r=>r[7]==='부분 구현').map(r=>r[0])),ids=new Set(rows.map(r=>r[0]));
 if(t[0]?.[0]!=='수정번호'||u[0]?.[0]!=='requirement_id'||u[0]?.[2]!=='provisional_route'||ledger?.format!=='INVESTLAB_COMPLETION_FIRST_VERIFIED_LOCAL_V1'||!Array.isArray(ledger.verified)||!Array.isArray(ledger.verifiedSubcriteria))throw Error('completion ledger schema');
 const canonical={total:rows.length,partial:partial.size,unconfirmed:rows.filter(r=>r[7]==='미확인').length,superseded:rows.filter(r=>r[7]==='대체됨').length,accepted:rows.filter(r=>r[13]==='완료').length};
 const routes=new Map(),adjustedTriage={A:0,B:0,C:0,D:0};
 for(const r of u.slice(1)){
  const [id,,route]=r;if(r.length!==14||!partial.has(id)||routes.has(id)||!['A','B','C','D'].includes(route)){issues.push('invalid or duplicate triage '+id);continue;}
  routes.set(id,route);adjustedTriage[route]++;
 }
 for(const id of partial)if(!routes.has(id))issues.push('missing triage '+id);
 const exactEvidence=e=>Array.isArray(e.evidence)&&e.evidence.length>0&&e.evidence.every(x=>typeof x?.path==='string'&&x.path&&!x.path.startsWith('/')&&!x.path.split('/').includes('..')&&typeof x.blob==='string'&&/^[a-f0-9]{40}$/.test(x.blob))&&Number.isSafeInteger(e.ci?.runId)&&e.ci.runId>0&&Number.isSafeInteger(e.ci?.jobId)&&e.ci.jobId>0&&e.ci.result==='success'&&e.ci.allJobsSuccess===true;
 const seen=new Set(),unconfirmed=new Map(rows.filter(r=>r[7]==='미확인').map(r=>[r[0],r]));
 let verifiedFromUnconfirmed=0;
 for(const e of ledger.verified){
  const prior=unconfirmed.get(e.id),c=e.sourceConfirmation;
  // The historical 535-row triage stays frozen. Promote a previously unconfirmed
  // row only with explicit original-source/criterion confirmation and real evidence.
  const fromUnconfirmed=!!prior&&e.previousRoute==='unconfirmed'&&e.original===prior[2]&&
   c?.criterion===prior[8]&&typeof c.path==='string'&&/^docs\/phase2\/requirements\/source-[a-zA-Z0-9-]+\.(?:md|txt)$/.test(c.path)&&
   prior[10].split(';').some(x=>matchesCompletionSourceReference(x.trim(),c.path))&&
   /^[a-f0-9]{40}$/.test(c.commit)&&/^[a-f0-9]{40}$/.test(c.blob)&&
   typeof c.actualEvidence==='string'&&c.actualEvidence.startsWith('docs/phase2/research/')&&
   !c.actualEvidence.split('/').includes('..')&&c.readOnly===true;
  const route=routes.get(e.id)??(fromUnconfirmed?'unconfirmed':null);
  if(!route||seen.has(e.id)){issues.push('unknown or duplicate verified ID '+e.id);continue;}
  seen.add(e.id);
  if(e.previousRoute!==route)issues.push('previous route mismatch '+e.id+' (baseline '+route+', recorded '+e.previousRoute+')');
  if(e.currentRoute!=='A'||e.developmentCompletion!=='verified'||e.operationalAcceptance!=='pending'||!exactEvidence(e))issues.push('invalid local verification evidence '+e.id);
  if(fromUnconfirmed)verifiedFromUnconfirmed++;else{adjustedTriage[route]--;adjustedTriage.A++;}
 }
 for(const e of ledger.verifiedSubcriteria){
  if(!Array.isArray(e.ids)||!e.ids.length||new Set(e.ids).size!==e.ids.length||!e.ids.every(id=>ids.has(id))||e.developmentCompletion!=='partial-evidence-only'||e.operationalAcceptance!=='pending'||!exactEvidence(e))issues.push('invalid partial evidence '+JSON.stringify(e.ids));
 }
 const counts=ledger.counts??{};
 for(const [k,v] of Object.entries(canonical))if(counts.canonical?.[k]!==v)issues.push('canonical count mismatch '+k);
 for(const [k,v] of Object.entries(adjustedTriage))if(counts.adjustedTriage?.[k]!==v)issues.push('adjusted triage mismatch '+k+' (derived '+v+')');
 if((counts.verifiedFromUnconfirmed??0)!==verifiedFromUnconfirmed)issues.push('verified-from-unconfirmed count mismatch');
 if(counts.developmentCompletionVerified!==seen.size)issues.push('development completion count mismatch');
 if(counts.operationalAcceptanceVerified!==canonical.accepted||canonical.accepted!==0)issues.push('operational acceptance outside local-only scope');
 return {canonical,adjustedTriage,verifiedFromUnconfirmed,developmentCompletionVerified:seen.size,partialEvidenceRecords:ledger.verifiedSubcriteria.length,operationalAcceptanceVerified:0,issues,actualCompletionVerified:false,recordedEvidenceMetadataOnly:true};
}


// Known approved replacement relation. Keep both original IDs and require explicit review for new replacements.
export const APPROVED_SUPERSESSIONS=Object.freeze([Object.freeze({oldId:'23-107',newId:'23-136'})]);
export function auditApprovedSupersessions(trace,ledger){
 const rows=parseQuotedCsv(trace).slice(1),by=new Map(rows.map(r=>[r[0],r])),issues=[],oldIds=new Set(APPROVED_SUPERSESSIONS.map(x=>x.oldId));
 for(const {oldId,newId} of APPROVED_SUPERSESSIONS){
  const old=by.get(oldId),next=by.get(newId);
  if(!old||!next||old[7]!=='대체됨'||old[13]!=='대체됨'||next[7]==='대체됨'||!old[11]?.includes(newId)||!next[11]?.includes(oldId))issues.push('approved supersession or history mismatch '+oldId+' -> '+newId);
  if(ledger.verified.some(e=>e.id===oldId))issues.push('superseded ID promoted '+oldId);
 }
 for(const r of rows)if((r[7]==='대체됨'||r[13]==='대체됨')&&!oldIds.has(r[0]))issues.push('unapproved supersession '+r[0]);
 return {relations:APPROVED_SUPERSESSIONS,issues,actualCompletionVerified:false};
}

// 23-185: eight approved resolution topics in archived section 3; not eight completed underlying features.
const APPROVED_CONFLICT_CONTROLS=Object.freeze({
 "graph-default": {
  "ids": [
   "23-107",
   "23-136"
  ],
  "control": {
   "chartDefaultMonths": 3,
   "oldId": "23-107",
   "newId": "23-136"
  }
 },
 "event-list-default": {
  "ids": [
   "23-131",
   "23-135",
   "23-137",
   "23-147"
  ],
  "control": {
   "listDefaultMonths": 1,
   "researchImportanceIndependent": true
  }
 },
 "recent-research-window": {
  "ids": [
   "23-38",
   "23-46",
   "23-134"
  ],
  "control": {
   "researchDefaultMonths": 36,
   "independentDisplayWindows": true
  }
 },
 "historical-knowledge": {
  "ids": [
   "23-3",
   "23-38",
   "23-47",
   "23-135",
   "23-138",
   "23-148"
  ],
  "control": {
   "researchFloor": "2000-01-01",
   "durableArchiveTarget": true,
   "automaticRecallTarget": true,
   "actualArchiveOrCollectionAuthorized": false
  }
 },
 "module11-role": {
  "ids": [
   "23-1",
   "23-2",
   "23-21",
   "23-65",
   "23-66"
  ],
  "control": {
   "historicalValidationOnly": true,
   "duplicateForecastModel": false,
   "actualModelAuthorized": false
  }
 },
 "move-thresholds": {
  "ids": [
   "23-39",
   "23-40",
   "23-41",
   "23-45"
  ],
  "control": {
   "empiricalVerificationRequired": true,
   "provisionalChoicesAreOperationalThresholds": false
  }
 },
 "institution-thresholds": {
  "ids": [
   "23-84",
   "23-149",
   "23-159",
   "23-160",
   "23-162",
   "23-183",
   "23-184"
  ],
  "control": {
   "hypothesisBeforeValidation": true,
   "actualAlertOrModelAuthorized": false
  }
 },
 "research-storage": {
  "ids": [
   "23-36",
   "23-47",
   "23-148",
   "23-179"
  ],
  "control": {
   "browserPermanentStorageAllowed": false,
   "serverDbTarget": true,
   "actualDbAuthorized": false
  }
 }
});
const sameKeys=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>Object.hasOwn(a,k)&&a[k]===b[k]);
export function auditApprovedConflictRegister(trace,ledger,register){
 const issues=[],ids=new Set(parseQuotedCsv(trace).slice(1).map(r=>r[0])),seen=new Set();
 const src=register?.source;
 if(register?.format!=='INVESTLAB_APPROVED_REQUIREMENT_CONFLICT_REGISTER_V1'||src?.commit!==APPROVED_BASELINE_COMMIT||src?.blob!=='723a5ddaf067e0600c11cc5630949367fbcd4623'||src?.path!=='docs/phase2/requirements/source-23-175-186-prior-development-response.md'||src?.section!=='3. 기존 수정의견 간 충돌 및 조정사항'||!Array.isArray(register.decisions))throw Error('approved conflict register schema');
 // Preserve the human-readable decision as well as its machine controls.
 const textPairs=register.decisions.map(d=>[d.key,d.prior,d.resolution]).sort();
 const fingerprint=createHash('sha256').update(JSON.stringify(textPairs)).digest('hex');
 if(fingerprint!=='92c4351c4948fa9afeaf8238a6e0bfb40752bd86fa92bbc11181c0bb2e8f7968')issues.push('approved conflict text changed');
 const verified=new Set(ledger.verified.map(x=>x.id)),rows=[];
 for(const d of register.decisions){
  const expected=APPROVED_CONFLICT_CONTROLS[d.key];
  if(!Object.hasOwn(APPROVED_CONFLICT_CONTROLS,d.key)||seen.has(d.key)){issues.push('unknown or duplicate conflict '+d.key);continue;}
  seen.add(d.key);
  if(typeof d.prior!=='string'||!d.prior.trim()||typeof d.resolution!=='string'||!d.resolution.trim()||!Array.isArray(d.requirementIds)||d.requirementIds.length!==expected.ids.length||new Set(d.requirementIds).size!==expected.ids.length||!d.requirementIds.every(id=>ids.has(id)&&expected.ids.includes(id))||!sameKeys(d.control,expected.control))issues.push('approved conflict resolution mismatch '+d.key);
  rows.push({key:d.key,linkedRequirements:expected.ids.length,locallyVerifiedLinkedRequirements:expected.ids.filter(id=>verified.has(id)).length,underlyingAcceptanceInferred:false});
 }
 for(const key of Object.keys(APPROVED_CONFLICT_CONTROLS))if(!seen.has(key))issues.push('missing approved conflict '+key);
 return {topics:rows.length,rows,issues,automaticConflictResolution:false,actualCompletionVerified:false};
}
// Current user authorization is narrower than a provider license. Fail closed if a blocked action is relaxed.
export function auditCboeProjectScope(review){
 const issues=[],s=review?.currentProjectScope,blocked=['newDownloadOrCollection','automatedAccessOrExtraction','copyOrModifySourceBeyondPermittedPersonalCopy','sourceOrDerivedDataInGitHubOrOtherExternalStorage','distributionOrSharedService','commercialService','tradingPurpose','derivativeIndexProductOrService','crossSourceVerificationOrCorrection','actualModelUse','alertsOrOperationalApplication','permissionRequestWithoutApproval'],allowed={readExistingPersonalCopy:true,privateEducationalOfflineStudy:true,independentInMemoryDescriptiveInspection:true},held=['A-05','A-06','A-07','A-08','A-09','A-10','A-11','A-12','A-13','A-14','A-15'];
 if(review?.provider!=='Cboe'||review?.decisions?.personalResearch!=='user-authorized-private-noncommercial-offline-only'||review?.historicalDecisions?.personalResearch!=='scope-review-required'||s?.asOf!=='2026-12-16'||s?.userAuthorization!=='limited-private-noncommercial-offline-study'||s?.providerConsentObtained!==false||review?.licenseObtained!==false||review?.permissionRequestSent!==false||review?.sourceBytesDownloaded!==false||review?.modelEligible!==false||review?.sourceIdentityVerified!==false||review?.firstAvailableVerified!==false||review?.calendarVerified!==false)issues.push('Cboe scope or claimed provider permission mismatch');
 if(!sameKeys(s?.allowed,allowed)||!sameKeys(s?.blocked,Object.fromEntries(blocked.map(k=>[k,true])))||s?.escalateBeforeAnyExpandedUse!==true||s?.otherSourceRightsUnchanged!==true||s?.fredVixclsAuthorized!==false||JSON.stringify(s?.existingFilesOnly)!==JSON.stringify(['VIX_History.csv','VXN_History.csv'])||JSON.stringify(s?.heldGates)!==JSON.stringify(held)||JSON.stringify(s?.providerTermsReviewed)!==JSON.stringify(['https://www.cboe.com/terms','https://www.cboe.com/use-of-content']))issues.push('Cboe project scope widened or held gate changed');
 for(const k of ['automatedAccess','sharedService','empiricalModelUse'])if(review?.decisions?.[k]!=='not-authorized')issues.push('Cboe operational restriction changed '+k);
 if(s?.historicalHold?.blob!=='84d6949c06d006e576ad22b485192b40976bdf36'||!review?.projectDecisionHistory?.some(x=>x.date==='2026-12-15'&&x.decision==='scope-review-required')||!review?.projectDecisionHistory?.some(x=>x.date==='2026-12-16'&&x.decision==='user-authorized-limited-private-noncommercial-offline-study'))issues.push('Cboe previous hold or user decision history missing');
 return {issues,privateOfflineScopeOnly:true,providerConsentEstablished:false,actualResearchOrOperationalAcceptanceInferred:false};
}

// A read-only correspondence view on the original table and recorded evidence overlay; no duplicate status store.
export function buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,register=null){
 if(register!==null&&auditApprovedConflictRegister(trace,ledger,register).issues.length)throw Error('invalid approved conflict register');
 const keyed=(rows,key)=>{const map=new Map();for(const r of rows){const id=key(r);if(map.has(id))throw Error('ambiguous requirement '+id);map.set(id,r);}return map;};
 const originals=keyed(parseQuotedCsv(trace).slice(1),r=>r[0]),stages=keyed(parseQuotedCsv(mapping).slice(1),r=>r[0]),routes=keyed(parseQuotedCsv(triage).slice(1),r=>r[0]),verified=keyed(ledger.verified,r=>r.id),partialById=new Map();
 for(const e of ledger.verifiedSubcriteria)for(const id of e.ids){if(!partialById.has(id))partialById.set(id,[]);partialById.get(id).push(e);}
 // Join by the exact source document. Related checks never count as direct evidence.
 const documents=new Map(),sources=new Map();
 for(const [id,row] of originals){
  const paths=[...new Set(row[10].match(/docs\/phase2\/requirements\/[A-Za-z0-9._-]+\.(?:md|txt|csv|json)/g)??[])];
  sources.set(id,paths);
  for(const path of paths){
   if(!documents.has(path))documents.set(path,[]);
   documents.get(path).push(id);
  }
 }
 return {ids:[...originals.keys()],get(id){
  const r=originals.get(id),m=stages.get(id);if(!r||!m)throw Error('unknown or ambiguous requirement '+id);
  const route=routes.get(id)?.[2]??null,local=verified.get(id)??null,partial=partialById.get(id)??[];
  const resolutions=register?.decisions.filter(d=>d.requirementIds.includes(id)).map(d=>({
   key:d.key,prior:d.prior,resolution:d.resolution,relatedIds:d.requirementIds.filter(k=>k!==id),
   source:{...register.source}
  }))??null;
  const supersessions=APPROVED_SUPERSESSIONS.filter(x=>x.oldId===id||x.newId===id);
  const sourceGroups=sources.get(id).map(path=>{
   const members=documents.get(path);
   // Large confirmation registers are indexes, not a shared test scope.
   if(path.endsWith("/source-23-1-200-confirmed-response.md"))return {path,memberCount:members.length,requirements:null};
   const requirements=members.map(key=>({
    id:key,verifiedLocal:verified.has(key),
    partialJobIds:[...new Set((partialById.get(key)??[]).map(e=>e.ci.jobId))]
   }));
   return {path,requirements};
  });
  return {id,sourceGroups,changeHistory:r[11],resolutions,supersessions,approvedRequirement:r[2],module:r[4],assignedStage:m[1],relatedStages:m[2],canonicalStatus:r[7],canonicalVerification:r[9],canonicalFinal:r[13],canonicalImplementationPaths:r[6].split(';').map(x=>x.trim()).filter(Boolean),canonicalEvidenceReference:r[10],canonicalRemaining:r[12],initialRoute:route,currentRoute:local?.currentRoute??route,developmentCompletion:local?'verified-local':r[7]==='대체됨'?'superseded':partial.length?'partial-evidence-only':'not-verified',operationalAcceptance:local?.operationalAcceptance??(r[13]==='대체됨'?'superseded':'pending'),verifiedLocalEvidence:local?{scope:local.scope,paths:local.evidence,ci:local.ci,remaining:local.remaining}:null,partialEvidence:partial.map(e=>({scope:e.scope,paths:e.evidence,ci:e.ci,remaining:e.remaining})),actualAcceptanceInferred:false};
 }};
}
export function requirementCorrespondence(trace,mapping,triage,ledger,id,register=null){return buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger,register).get(id);}

// Stable navigation only. Shared source documents never transfer a sibling's verdict.
const repo='https://github.com/whsmac/investlab-test-pages';
const monthlyRef='e940b659a8d0c67088e6c7f2eb23b28ed0d994d9';
const monthlySource='docs/phase2/requirements/source-23-187-192-response.md';
const monthlyColumns={
 '23-187':['up','down'],'23-188':['transient','confirmedMonths'],
 '23-189':['outcomes','checkedPaths'],'23-190':['paired'],'23-191':['contextChecks'],
 '23-192':['confirmedMonths','checkedPaths','contextChecks']
};
export function requirementEvidenceLinks(trace,index,id,{archive,replay}={}){
 const audit=auditRequirementSourceIndex(trace,index);
 if(audit.issues.length||requirementTextFingerprint(trace)!==APPROVED_BASELINE_SHA256)throw Error('원안 대조 필요');
 if(!parseQuotedCsv(trace).slice(1).some(r=>r[0]===id))throw Error('요구사항 ID 확인 필요');
 const documents=index.references.filter(r=>r.requirementIds.includes(id)).map(r=>({
  path:r.path,status:r.status,blob:r.blobSha,url:r.status==='reference-located'?repo+'/blob/'+r.ref+'/'+r.path:null
 }));
 const result={documents,monthly:null,actualAcceptanceInferred:false};
 if(!Object.hasOwn(monthlyColumns,id))return result;
 const source=documents.find(d=>d.path===monthlySource);
 if(source?.blob!=='6a68f7b56851a90a219bb5adb4ecef7d433d1c8b'||source.url!==repo+'/blob/'+APPROVED_BASELINE_COMMIT+'/'+monthlySource)
  throw Error('월봉 원안 판본 불일치');
 if(typeof replay!=='string'||createHash('sha256').update(replay).digest('hex')!=='8388a877bceb2fcfccdc049aee54ee44c9d50bacd1d5c4a6e2bf50a7b4202dad')
  throw Error('월봉 대조 결과 판본 불일치');
 const data=JSON.parse(replay);
 if(archive?.historySha256!==data.historySha256||archive.historyEntry!=='research/history.json'||
  archive.sha256!=='baf385fd4253c26d60c35a82e79cd7c52074c9146a62fdeb05329707a46b099f'||
  archive.runId!==47607409680||archive.id!==15969464563)throw Error('월봉 입력 자료 연결 불일치');
 const base=repo+'/blob/'+monthlyRef+'/';
 result.monthly={source:source.url,proposalBlob:source.blob,
  trace:base+'docs/phase2/requirements-traceability.csv#L'+(361+Number(id.slice(3))-187),
  inventory:base+'docs/phase2/recovered-index-evidence-20261215.json',
  input:{run:repo+'/actions/runs/'+archive.runId,artifactId:archive.id,zipSha256:archive.sha256,
   entry:archive.historyEntry,historySha256:data.historySha256,persistentBackupVerified:false},
  report:base+'docs/phase2/research/residual-2750-monthly-20261224.md',
  script:base+'scripts/replay-monthly-requirements.mjs',output:base+'docs/phase2/research/monthly-replay-20261224.json',
  rows:data.results.map(x=>Object.fromEntries(['ticker','from','through',...monthlyColumns[id]].map(k=>[k,x[k]]))),
  calendarVerified:false,modelEligible:false};
 return result;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
 const read=p=>readFileSync(resolve(root,'docs/phase2',p),'utf8');
 const trace=read('requirements-traceability.csv');
 const r=auditRequirements(trace,read('integrated-execution-mapping.csv'),{exists:p=>!p.startsWith('/')&&!p.split('/').includes('..')&&existsSync(resolve(root,p))});
 r.approvedBaselineCommit=APPROVED_BASELINE_COMMIT;
 r.requirementTextFingerprint=requirementTextFingerprint(trace);
 r.approvedTextPreserved=r.requirementTextFingerprint===APPROVED_BASELINE_SHA256;
 if(!r.approvedTextPreserved)r.issues.push('approved requirement ID/text fingerprint mismatch; review required');
 if(r.rows!==587||r.mappingRows!==587)r.issues.push('approved baseline must contain exactly 587 mapped requirements');
 const triage=read('completion-first-initial-triage-20261215.csv'),ledger=JSON.parse(read('completion-first-verified-local-20261215.json'));
 r.completionOverlay=auditCompletionLedger(trace,triage,ledger);
 r.supersessions=auditApprovedSupersessions(trace,ledger);
 const register=JSON.parse(read('approved-requirement-conflict-register-20261216.json'));
 r.conflictRegister=auditApprovedConflictRegister(trace,ledger,register);
 r.cboeScope=auditCboeProjectScope(JSON.parse(read('cboe-source-rights-review-20261215.json')));
 r.issues.push(...r.completionOverlay.issues,...r.supersessions.issues,...r.conflictRegister.issues,...r.cboeScope.issues);
 // Optional exact requirement correspondence without changing either source table.
 const args=process.argv.slice(2);if(args.length){if(args.length!==2||args[0]!=='--id')throw Error('Usage: node scripts/audit-phase2-requirements.mjs [--id <requirement-id>]');r.correspondence=requirementCorrespondence(trace,read('integrated-execution-mapping.csv'),triage,ledger,args[1],register);
  const monthly=Object.hasOwn(monthlyColumns,args[1])?{
   archive:JSON.parse(read('recovered-index-evidence-20261215.json')).archive,
   replay:read('research/monthly-replay-20261224.json')
  }:{};
  r.correspondence.links=requirementEvidenceLinks(trace,JSON.parse(read('requirement-source-reference-index-20261215.json')),args[1],monthly);
 }
 console.log(JSON.stringify(r,null,2));if(r.issues.length)process.exitCode=1;
}

// Separate archival reference coverage from actual acceptance.
export function auditRequirementSourceIndex(trace,index){
 const expected=new Map(),issues=[];
 for(const r of parseQuotedCsv(trace).slice(1))for(const p of r[10].match(/docs\/phase2\/requirements\/[A-Za-z0-9._-]+\.(?:md|txt|csv|json)/g)??[]){if(!expected.has(p))expected.set(p,new Set());expected.get(p).add(r[0]);}
 if(index?.format!=='INVESTLAB_REQUIREMENT_SOURCE_REFERENCE_INDEX_V1'||index.actualCompletionVerified!==false||!Array.isArray(index.checkedRefs)||!index.checkedRefs.length||index.checkedRefs.some(x=>!/^[0-9a-f]{40}$/.test(x))||!Array.isArray(index.references))throw Error('source reference index schema');
 const seen=new Set(),counts={};
 for(const r of index.references){
  const ids=expected.get(r.path);
  if(!ids||seen.has(r.path)||!Array.isArray(r.requirementIds)||new Set(r.requirementIds).size!==ids?.size||!r.requirementIds.every(x=>ids?.has(x))||r.requirementIds.length!==ids?.size)issues.push('source reference scope '+r.path);
  seen.add(r.path);
  const ok=r.status==='reference-located'?index.checkedRefs.includes(r.ref)&&typeof r.blobSha==='string'&&/^[0-9a-f]{40}$/.test(r.blobSha):['not-checked','lookup-incomplete','not-located-in-checked-refs'].includes(r.status)&&r.ref===null&&r.blobSha===null;
  if(!ok)issues.push('source reference status '+r.path);
  counts[r.status]=(counts[r.status]??0)+1;
 }
 for(const p of expected.keys())if(!seen.has(p))issues.push('missing source reference '+p);
 return {expected:expected.size,counts,issues,actualCompletionVerified:false,sourceContentVerified:false};
}
