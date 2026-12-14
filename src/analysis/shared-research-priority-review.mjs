// D9-A5 review-priority candidate. Reviewer-declared inputs are not verified facts.
// Popularity is displayed separately; never a score, probability, risk alert or model weight.
const req=(v,m)=>{if(!v)throw Error(m);};
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const counts=['viewCount','uniqueReaders','feedbackCount','discussionParticipants','derivedCount'];
const levels=['unknown','low','medium','high'];
export const PRIORITY_REVIEW_VERSION='D9-A5-review-v1';
export function assessResearchPriority({entryId,rootIds,activity=null,assessment}={}){
 req(uuid(entryId)&&Array.isArray(rootIds)&&rootIds.length>=1&&rootIds.length<=500&&rootIds.every(uuid)&&new Set(rootIds).size===rootIds.length,'원본 계보 오류');
 const fields=['relevance','urgency','sourceQuality','verification','independence','counterarguments','marketReference','rationale'];
 req(exact(assessment,fields)||exact(assessment,[...fields,'potentialImpact']),'평가 입력 규격 오류');
 req(!Object.hasOwn(assessment,'potentialImpact')||levels.includes(assessment.potentialImpact),'잠재 영향력 평가 오류');
 const a=assessment;
 req([a.relevance,a.urgency,a.sourceQuality].every(v=>levels.includes(v))&&['unknown','unverified','reviewed-candidate'].includes(a.verification)&&['unknown','shared-origin','declared-distinct'].includes(a.independence)&&['unknown','present','none-reported'].includes(a.counterarguments),'평가 기준 오류');
 req((a.marketReference===null||(typeof a.marketReference==='string'&&a.marketReference.trim().length>0&&a.marketReference.length<=200))&&typeof a.rationale==='string'&&a.rationale.trim().length>0&&a.rationale.length<=2000,'판단 근거 필요');
 let popularity=null;
 if(activity!==null){
  req(exact(activity,['entryId',...counts,'researchImportance','modelEligible'])&&activity.entryId===entryId&&counts.every(k=>Number.isSafeInteger(activity[k])&&activity[k]>=0)&&activity.researchImportance===null&&activity.modelEligible===false,'활동 통계 규격 오류');
  popularity=Object.fromEntries(counts.map(k=>[k,activity[k]]));
 }
 const marketLinked=a.marketReference!==null;
 const highImpactUnverified=a.potentialImpact==='high'&&(a.sourceQuality==='low'||a.sourceQuality==='unknown'||a.verification!=='reviewed-candidate');
 let priority='routine-review';
 const reasons=[];
 if(a.relevance==='high'&&a.urgency==='high'&&marketLinked){priority='urgent-review';reasons.push('현재 시장 관련성과 긴급성이 높다고 평가됨');}
 else if(highImpactUnverified){priority='priority-review';reasons.push('잠재 영향력이 높다고 선언된 미확인 자료 · 우선 사실 검토');}
 else if(a.relevance==='high'&&marketLinked&&(a.sourceQuality==='high'||a.verification==='reviewed-candidate')){priority='priority-review';reasons.push('시장 관련성이 높고 출처 또는 검증 검토 근거가 있음');}
 else if(a.relevance==='unknown'||a.urgency==='unknown'||!marketLinked){priority='needs-context';reasons.push('시장 관련성·긴급성 또는 연결 근거 보완 필요');}
 else reasons.push('일반 연구 검토 대상');
 const limitations=['평가는 사용자 선언값이며 독립 검증 결과가 아님','조회수 및 참여 통계는 연구 중요도 판단에 사용하지 않음'];
 if(Object.hasOwn(a,'potentialImpact'))limitations.push('잠재 영향력은 사실일 경우의 조건부 검토자 평가이며 실제 시장 영향이나 긴급성은 아님');
 if(a.sourceQuality==='unknown'||a.sourceQuality==='low')limitations.push('출처 신뢰성 추가 확인 필요');
 if(a.verification!=='reviewed-candidate')limitations.push('연구가설 및 성과 검증 필요');
 limitations.push(a.independence==='declared-distinct'?'별도 출처라는 선언만 있으며 독립성 미검증':'근거 중복 및 독립성 확인 필요');
 if(a.counterarguments!=='none-reported')limitations.push('상반된 의견과 불확실성 검토 필요');
 return {entryId,rootIds:[...rootIds].sort(),version:PRIORITY_REVIEW_VERSION,priority,reasons,limitations,popularity,assessment:{...a,rationale:a.rationale.trim()},independentEvidenceCount:null,reviewStatus:'unverified',modelEligible:false,modelWeight:null,alertEligible:false,requiresApproval:true};
}
// Prioritize low-traffic research equally. Keep omitted IDs visible; a display limit is not evidence exclusion.
export function selectResearchReviewCandidates(items,{limit=20}={}){
 req(Array.isArray(items)&&items.length<=500&&Number.isInteger(limit)&&limit>=1&&limit<=100,'후보 선정 범위 오류');
 const seen=new Set(),rank={'urgent-review':0,'priority-review':1,'needs-context':2,'routine-review':3};
 const evaluated=items.map(x=>{const v=assessResearchPriority(x);req(!seen.has(v.entryId),'자료 중복');seen.add(v.entryId);return v;});
 evaluated.sort((a,b)=>rank[a.priority]-rank[b.priority]||a.entryId.localeCompare(b.entryId));
 const selected=evaluated.slice(0,limit),groups=new Map();
 for(const row of evaluated)for(const id of row.rootIds){if(!groups.has(id))groups.set(id,[]);groups.get(id).push(row.entryId);}
 return {candidates:selected,excludedCount:evaluated.length-selected.length,omitted:evaluated.slice(limit).map(r=>({entryId:r.entryId,priority:r.priority,rootIds:r.rootIds,counterarguments:r.assessment.counterarguments})),rootGroups:[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([rootId,entryIds])=>({rootId,entryIds,sharedOrigin:entryIds.length>1})),independentEvidenceCount:null,modelEligible:false,alertEligible:false,selectionIsReviewOnly:true};
}
