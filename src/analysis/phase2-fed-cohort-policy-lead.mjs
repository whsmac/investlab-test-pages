// Private, exploratory cohort review of declared member statements.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {reviewFedMemberHistory} from './phase2-fed-member-history.mjs';
import {reviewFedMemberPolicyLead} from './phase2-fed-member-policy-lead.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const DAY=86400000;
const score=h=>h.stance==='hawkish'?h.strength:h.stance==='dovish'?-h.strength:0;
const sign=(n,t)=>n>=t?'tightening':n<=-t?'easing':'unchanged';
function memberReview(memberId,history,start,d){
 const recent=history.filter(h=>instant(h.publishedAt)>=start-d.lookbackDays*DAY).slice(-3);
 const base={memberId,status:'insufficient-or-ambiguous-history',direction:null,changeAt:null,persistenceDays:null,scoreChange:null,evidenceIds:recent.flatMap(h=>h.evidenceIds)};
 if(recent.length!==3||recent.some(h=>h.status!=='declared'))return base;
 const [a,b,c]=recent,first=score(b)-score(a),last=score(c)-score(a);
 const initial=sign(first,d.minScoreChange),confirmed=sign(last,d.minScoreChange);
 const elapsed=(instant(c.publishedAt)-instant(b.publishedAt))/DAY;
 if(initial==='unchanged'&&confirmed==='unchanged'&&sign(score(c)-score(b),d.minScoreChange)==='unchanged')return {...base,status:'stable',direction:'unchanged',scoreChange:last};
 const persistent=initial!=='unchanged'&&initial===confirmed&&elapsed>=d.minPersistenceDays;
 return {...base,status:persistent?'persistent-change':'unconfirmed-change',direction:confirmed,changeAt:b.publishedAt,persistenceDays:elapsed,scoreChange:last};
}
function cluster(rows,direction,maxDays){
 const a=rows.filter(r=>r.status==='persistent-change'&&r.direction===direction).sort((x,y)=>instant(x.changeAt)-instant(y.changeAt)||x.memberId.localeCompare(y.memberId));
 let best=[],left=0;
 for(let right=0;right<a.length;right++){
  while(instant(a[right].changeAt)-instant(a[left].changeAt)>maxDays*DAY)left++;
  if(right-left+1>best.length)best=a.slice(left,right+1);
 }
 return {persistentCount:a.length,synchronizedCount:best.length,memberIds:best.map(x=>x.memberId),spanDays:best.length?(instant(best.at(-1).changeAt)-instant(best[0].changeAt))/DAY:null};
}
export function reviewFedCohortPolicyLead(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','memberEvidence','design','decisions'])&&p.format==='INVESTLAB_FED_COHORT_POLICY_LEAD_LOCAL_V1','local schema/consent');
 const d=p.design;
 req(exact(d,['memberIds','lookbackDays','minScoreChange','minPersistenceDays','maxSyncDays','minMembers','minCoveragePct','windows'])&&Array.isArray(d.memberIds)&&d.memberIds.length>=2&&d.memberIds.length<=30&&d.memberIds.every(token)&&new Set(d.memberIds).size===d.memberIds.length&&integer(d.lookbackDays,1,365)&&integer(d.minScoreChange,1,6)&&integer(d.minPersistenceDays,1,d.lookbackDays)&&integer(d.maxSyncDays,0,d.lookbackDays)&&integer(d.minMembers,2,d.memberIds.length)&&integer(d.minCoveragePct,1,100)&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300,'declared cohort design');
 req(Array.isArray(p.memberEvidence?.records)&&p.memberEvidence.records.length*d.windows.length<=600000,'bounded local workload');
 const initial=reviewFedMemberHistory(p.memberEvidence,{consent:true,asOf});
 req(d.memberIds.every(id=>p.memberEvidence.records.some(r=>r.memberId===id)),'declared cohort member absent');
 // Reuse the exact single-member decision/window validation. Its signal is not
 // the cohort signal; only the common decision and its eligibility are reused.
 const single=reviewFedMemberPolicyLead({format:'INVESTLAB_FED_MEMBER_POLICY_LEAD_LOCAL_V1',memberEvidence:p.memberEvidence,design:{memberId:d.memberIds[0],lookbackDays:d.lookbackDays,minScoreChange:d.minScoreChange,windows:d.windows},decisions:p.decisions},{consent:true,asOf});
 const audit=single.audit.map((w,i)=>{
  const start=instant(w.anchorAt),end=instant(w.endAt);
  const row={anchorAt:w.anchorAt,endAt:w.endAt,status:'pending',memberCount:d.memberIds.length,assessableCount:0,coveragePct:null,members:[],clusters:null,signal:null,decisionId:null,actualDirection:null,leadDays:null};
  if(start>cutoff)return row;
  const hs=new Map(reviewFedMemberHistory(p.memberEvidence,{consent:true,asOf:new Date(start).toISOString()}).members.map(m=>[m.memberId,m.stanceHistory]));
  row.members=d.memberIds.map(id=>memberReview(id,hs.get(id)??[],start,d));
  row.assessableCount=row.members.filter(m=>m.status!=='insufficient-or-ambiguous-history').length;
  row.coveragePct=100*row.assessableCount/row.memberCount;
  row.clusters={easing:cluster(row.members,'easing',d.maxSyncDays),tightening:cluster(row.members,'tightening',d.maxSyncDays)};
  let issue=null;
  const qualified=['easing','tightening'].filter(k=>row.clusters[k].synchronizedCount>=d.minMembers);
  if(row.coveragePct<d.minCoveragePct||row.assessableCount<d.minMembers)issue='insufficient-cohort-coverage';
  else if(qualified.length===2)issue='opposing-cohort-changes';
  else if(qualified.length===1)row.signal=qualified[0];
  else if(row.members.every(m=>m.status==='stable'))row.signal='unchanged';
  else issue='unconfirmed-or-unsynchronized-change';
  if(end>cutoff)return row;
  if(['multiple-decisions','no-declared-decision','decision-unavailable','mixed-policy-range'].includes(w.status)){row.status=w.status;return row;}
  row.decisionId=w.decisionId;row.actualDirection=w.actualDirection;
  if(issue){row.status=issue;return row;}
  req(row.decisionId!==null&&row.actualDirection!==null&&row.signal!==null,'eligible decision invariant');
  row.status='included';const decision=p.decisions.find(v=>v.id===w.decisionId);row.leadDays=(instant(decision.publishedAt)-start)/DAY;
  return row;
 });
 const included=audit.filter(r=>r.status==='included'),metrics={},coverage={};
 for(const r of audit)coverage[r.status]=(coverage[r.status]??0)+1;
 for(const target of ['easing','tightening']){
  let tp=0,fp=0,fn=0,tn=0;
  for(const r of included){const predicted=r.signal===target,actual=r.actualDirection===target;if(predicted&&actual)tp++;else if(predicted)fp++;else if(actual)fn++;else tn++;}
  metrics[target]={tp,fp,fn,tn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,falsePositiveRate:fp+tn?fp/(fp+tn):null};
 }
 return {format:'INVESTLAB_FED_COHORT_POLICY_LEAD_REVIEW_V1',classification:initial.classification,visibility:'private-local-only',asOf,design:{...d,memberIds:[...d.memberIds],windows:d.windows.map(w=>({...w}))},plannedCount:audit.length,includedCount:included.length,coverage,audit,metrics,decisionHistoryCompleteVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,votingRosterVerified:false,stanceClassificationVerified:false,independentSampleVerified:false,actualPolicyLeadVerified:false,causalEffectVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}
