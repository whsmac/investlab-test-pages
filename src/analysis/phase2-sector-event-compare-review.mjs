// Strict read-only projection of the private, unverified Python comparison output.
export const SECTOR_COMPARE_FORMAT='INVESTLAB_SECTOR_EVENT_COMPARE_LOCAL_V1';
export const MAX_SECTOR_COMPARE_BYTES=1000000;
const fields=['format','visibility','classification','ticker','study','studyInputSha256','sourceManifestSha256','eventFiles','overall','byKind','anchorsInMultipleKinds','declaredSnapshotConsistent','sameStudyInput','sourceIdentityVerified','sourceRightsVerified','calendarVerified','firstAvailableVerified','independentSampleVerified','matchedControlsVerified','actualPerformanceVerified','causalEffectVerified','modelEligible','alertEligible','sharedPublicationAllowed','requests','databaseWrites'];
const falseFlags=['sourceIdentityVerified','sourceRightsVerified','calendarVerified','firstAvailableVerified','independentSampleVerified','matchedControlsVerified','actualPerformanceVerified','causalEffectVerified','modelEligible','alertEligible','sharedPublicationAllowed'];
const countFields=['eventLinks','unmatchedEventLinks','uniqueMatchedAnchors','includedUniqueAnchors','excludedMatchedAnchors','duplicateMatchedLinks','recoveredUniqueAnchors'];
const metricFields=['descriptiveRecoveryPct','medianRelativeReturnPct','medianMaxDrawdownPct'];
const kinds={decline:['decline'],surge:['surge'],weekly:['weekly_below','weekly_above']};
const studies=['dollar-em','yield-homebuilders','oil-consumer','credit-breadth'];
const req=(v,m)=>{if(!v)throw Error(m)};
const obj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const exact=(o,ks)=>obj(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const count=n=>Number.isInteger(n)&&n>=0&&n<=15000;
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const near=(a,b)=>Math.abs(a-b)<=1e-8;
function summary(s){
 req(exact(s,[...countFields,...metricFields])&&countFields.every(k=>count(s[k])),'집계 형식 오류');
 req(s.eventLinks===s.unmatchedEventLinks+s.uniqueMatchedAnchors+s.duplicateMatchedLinks&&s.uniqueMatchedAnchors===s.includedUniqueAnchors+s.excludedMatchedAnchors&&s.recoveredUniqueAnchors<=s.includedUniqueAnchors,'집계 분모 불일치');
 if(!s.includedUniqueAnchors)req(metricFields.every(k=>s[k]===null),'미확인 표본의 수치 금지');
 else req(metricFields.every(k=>Number.isFinite(s[k]))&&s.descriptiveRecoveryPct>=0&&s.descriptiveRecoveryPct<=100&&near(s.descriptiveRecoveryPct,100*s.recoveredUniqueAnchors/s.includedUniqueAnchors)&&s.medianMaxDrawdownPct>=-100&&s.medianMaxDrawdownPct<=0&&Math.abs(s.medianRelativeReturnPct)<=1e12,'집계 수치 오류');
 return Object.fromEntries([...countFields,...metricFields].map(k=>[k,s[k]]));
}
export function readSectorComparison(p,{consent=false}={}){
 req(consent===true&&exact(p,fields)&&p.format===SECTOR_COMPARE_FORMAT&&p.visibility==='private-local-only','개인 로컬 연구 형식 및 이용조건 확인');
 req(['synthetic','user-supplied-unverified'].includes(p.classification)&&['NDX','SPX'].includes(p.ticker)&&studies.includes(p.study),'연구 범위 오류');
 req(falseFlags.every(k=>p[k]===false)&&p.requests===0&&p.databaseWrites===0&&p.sameStudyInput===true&&p.declaredSnapshotConsistent===true,'미검증 전용 자료만 허용');
 req(hash(p.studyInputSha256)&&(p.sourceManifestSha256===null||hash(p.sourceManifestSha256)),'자료 해시 형식 오류');
 req(Array.isArray(p.eventFiles)&&p.eventFiles.length>=1&&p.eventFiles.length<=3&&p.eventFiles.every(f=>exact(f,['mode','sha256'])&&Object.hasOwn(kinds,f.mode)&&hash(f.sha256))&&new Set(p.eventFiles.map(f=>f.mode)).size===p.eventFiles.length,'사건 파일 범위 오류');
 const allowed=new Set(p.eventFiles.flatMap(f=>kinds[f.mode]));
 req(obj(p.byKind)&&Object.keys(p.byKind).every(k=>allowed.has(k))&&count(p.anchorsInMultipleKinds),'사건 종류 오류');
 const overall=summary(p.overall),groups=Object.entries(p.byKind).map(([kind,s])=>({kind,...summary(s)}));
 const total=k=>groups.reduce((n,g)=>n+g[k],0);
 req(total('eventLinks')===overall.eventLinks&&total('unmatchedEventLinks')===overall.unmatchedEventLinks&&total('uniqueMatchedAnchors')>=overall.uniqueMatchedAnchors&&total('includedUniqueAnchors')>=overall.includedUniqueAnchors&&groups.every(g=>g.uniqueMatchedAnchors<=overall.uniqueMatchedAnchors&&g.includedUniqueAnchors<=overall.includedUniqueAnchors&&g.recoveredUniqueAnchors<=overall.recoveredUniqueAnchors)&&p.anchorsInMultipleKinds<=overall.uniqueMatchedAnchors&&p.anchorsInMultipleKinds<=total('uniqueMatchedAnchors')-overall.uniqueMatchedAnchors&&(p.anchorsInMultipleKinds>0||total('uniqueMatchedAnchors')===overall.uniqueMatchedAnchors),'사건별·전체 분모 불일치');
 return {ticker:p.ticker,study:p.study,classification:p.classification,overall,groups,anchorsInMultipleKinds:p.anchorsInMultipleKinds,sourceManifestDeclared:p.sourceManifestSha256!==null,sourceIdentityVerified:false,actualPerformanceVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false};
}
