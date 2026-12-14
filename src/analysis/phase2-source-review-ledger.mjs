// Local declarations only: never an authorization mechanism or an independent source attestation.
import {reviewResearchSourceInventory} from './phase2-research-source-inventory.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {reviewedSourceRights} from './phase2-source-rights-evidence.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const str=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n&&s.trim()===s&&!/[\u0000-\u001f\u007f]/.test(s);
const token=(s,n)=>str(s,n)&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(s);
export const SOURCE_REVIEW_CHECKS=Object.freeze(['source-identity','exact-series-definition','local-research-rights','automated-access-rights','sharing-rights','release-and-vintage','official-calendar-if-applicable','independent-backup','quality-review']);
export const SOURCE_REVIEW_DECISIONS=Object.freeze(['pending','declared-supported','declared-blocked']);
export function sourceReviewTargets(){
 const r=reviewResearchSourceInventory();
 return [...r.recovery.files.map(x=>({id:'file:'+x.name,label:x.name,kind:'file',indicatorIds:x.indicatorIds,expectedSha256:x.audit?.sha256??null,priorByteAudit:!!x.audit,qualityFlags:x.audit?.ohlcFlagged??null})),...r.indicators.map(x=>({id:'indicator:'+x.id,label:x.id+' · '+x.label,kind:'indicator',indicatorIds:[x.id],expectedSha256:null,priorByteAudit:false,qualityFlags:null})),...r.indices.map(x=>({id:'index:'+x.ticker,label:x.ticker,kind:'index',indicatorIds:[],expectedSha256:null,priorByteAudit:false,qualityFlags:null}))];
}
export function emptySourceReview(){return {format:'INVESTLAB_SOURCE_REVIEW_LOCAL_V1',entries:[]};}
export function reviewSourceLedger(packet,{consent=false,asOf}={}){
 const cutoff=parseResearchInstant(asOf),targets=sourceReviewTargets(),targetMap=new Map(targets.map(x=>[x.id,x]));
 req(consent===true&&cutoff!==null,'자료 이용 확인 및 검토시각 필요');
 req(exact(packet,['format','entries'])&&packet.format==='INVESTLAB_SOURCE_REVIEW_LOCAL_V1'&&Array.isArray(packet.entries)&&packet.entries.length<=2000,'검토 기록 형식 오류');
 const latest=new Map(),latestResearch=new Map(),latestSynthetic=new Map();
 for(const e of packet.entries){
  const target=targetMap.get(e?.targetId),at=parseResearchInstant(e?.recordedAt),key=e?.targetId+'|'+e?.check,prev=latest.get(key);
  req(exact(e,['targetId','check','version','recordedAt','decision','evidenceRef','note','boundSha256','classification'])&&target&&SOURCE_REVIEW_CHECKS.includes(e.check)&&SOURCE_REVIEW_DECISIONS.includes(e.decision)&&['synthetic','research-declaration'].includes(e.classification)&&Number.isInteger(e.version)&&e.version===(prev?.version??0)+1&&at!==null&&at<=cutoff&&(!prev||at>=parseResearchInstant(prev.recordedAt)),'검토 대상/버전/시각 오류');
  req(e.boundSha256===target.expectedSha256,'원본 해시 대상 불일치');
  req(e.note===null||str(e.note,500),'검토 메모 오류');
  req(e.evidenceRef===null||token(e.evidenceRef,120),'근거 식별자 오류 · 원문/URL/개인정보 입력 금지');
  req(e.decision==='pending'||e.evidenceRef!==null,'허용/차단 선언에는 근거 식별자 필요');
  latest.set(key,e);(e.classification==='synthetic'?latestSynthetic:latestResearch).set(key,e);
 }
 const rows=targets.map(t=>{
  const checks=SOURCE_REVIEW_CHECKS.map(check=>{const key=t.id+'|'+check,head=latest.get(key),research=latestResearch.get(key),synthetic=latestSynthetic.get(key),e=research??synthetic;return {check,status:research?research.decision:synthetic?'synthetic-only':'not-reviewed',version:head?.version??null,decisionVersion:e?.version??null,syntheticVersion:synthetic?.version??null,recordedAt:e?.recordedAt??null,evidenceRef:e?.evidenceRef??null,note:e?.note??null};});
  const blocked=checks.filter(x=>x.status==='declared-blocked').length,supported=checks.filter(x=>x.status==='declared-supported').length;
  return {...t,checks,blocked,supported,unresolved:checks.length-blocked-supported,publicRightsEvidence:reviewedSourceRights(t.id),independentlyVerified:false,localUseAuthorized:false,automatedAccessAuthorized:false,sharingAuthorized:false,modelEligible:false};
 });
 return {rows,entries:packet.entries.length,targetCount:rows.length,reviewedTargets:rows.filter(t=>t.checks.some(c=>c.version!==null)).length,blockedTargets:rows.filter(t=>t.blocked>0).length,independentlyVerifiedTargets:0,automaticCollectionAllowed:false,sharingAllowed:false,modelEligible:false};
}
export function appendSourceReview(packet,draft,opts){
 const view=reviewSourceLedger(packet,opts),target=view.rows.find(x=>x.id===draft?.targetId),check=target?.checks.find(x=>x.check===draft?.check);
 req(check&&exact(draft,['targetId','check','recordedAt','decision','evidenceRef','note','classification']),'신규 검토 항목 오류');
 const next={format:packet.format,entries:[...packet.entries,{...draft,version:(check.version??0)+1,boundSha256:target.expectedSha256}]};
 reviewSourceLedger(next,opts);return next;
}
