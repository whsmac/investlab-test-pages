// Exploratory, single-member, fixed-window comparison; never an operational signal.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {reviewFedMemberHistory} from './phase2-fed-member-history.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const DAY=86400000;
const score=r=>r.stance==='hawkish'?r.strength:r.stance==='dovish'?-r.strength:0;
const range=x=>Array.isArray(x)&&x.length===2&&x.every(v=>Number.isInteger(v)&&v>=0&&v<=3000)&&x[0]<=x[1];
const direction=(a,b)=>b>a?'tightening':b<a?'easing':'unchanged';
function policyDirection(a,b){const x=direction(a[0],b[0]),y=direction(a[1],b[1]);return x===y?x:x==='unchanged'?y:y==='unchanged'?x:'mixed';}
export function reviewFedMemberPolicyLead(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','memberEvidence','design','decisions'])&&p.format==='INVESTLAB_FED_MEMBER_POLICY_LEAD_LOCAL_V1','local schema/consent');
 const initial=reviewFedMemberHistory(p.memberEvidence,{consent:true,asOf});
 const d=p.design;
 req(exact(d,['memberId','lookbackDays','minScoreChange','windows'])&&token(d.memberId)&&Number.isInteger(d.lookbackDays)&&d.lookbackDays>=1&&d.lookbackDays<=365&&Number.isInteger(d.minScoreChange)&&d.minScoreChange>=1&&d.minScoreChange<=6&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300,'declared design');
 req(p.memberEvidence.records.some(r=>r.memberId===d.memberId),'declared member absent');
 req(Array.isArray(p.decisions)&&p.decisions.length<=1000,'decision count');
 const ids=new Set(),times=new Set();const decisions=p.decisions.map(r=>{
  req(exact(r,['id','publishedAt','availableAt','priorRangeBp','newRangeBp','sourceUrl','sourceVersion'])&&token(r.id)&&!ids.has(r.id)&&token(r.sourceVersion)&&range(r.priorRangeBp)&&range(r.newRangeBp),'decision identity/range');
  const t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);req(t!==null&&t>=Date.parse('1990-01-01T00:00:00Z')&&!times.has(t)&&(r.availableAt===null||a!==null&&a>=t),'decision chronology');
  let u;try{u=new URL(r.sourceUrl)}catch{}req(u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&(initial.classification==='synthetic'?u.hostname==='example.org':u.hostname==='www.federalreserve.gov'&&u.pathname.startsWith('/newsevents/pressreleases/monetary')),'decision source declaration');
  ids.add(r.id);times.add(t);return {...r,t,a};
 }).sort((a,b)=>a.t-b.t);
 let last=null;const audit=[];
 for(const w of d.windows){
  req(exact(w,['anchorAt','endAt'])&&instant(w.anchorAt)!==null&&instant(w.endAt)!==null,'window schema');
  const start=instant(w.anchorAt),end=instant(w.endAt);
  req(start>=Date.parse('1990-01-01T00:00:00Z')&&end>start&&end-start<=120*DAY&&(last===null||start>=last),'ordered disjoint windows');last=end;
  const row={anchorAt:w.anchorAt,endAt:w.endAt,status:'pending',signal:null,scoreChange:null,evidenceIds:[],decisionId:null,actualDirection:null,leadDays:null};audit.push(row);
  if(start>cutoff)continue;
  const history=reviewFedMemberHistory(p.memberEvidence,{consent:true,asOf:new Date(start).toISOString()}).members.find(m=>m.memberId===d.memberId)?.stanceHistory??[];
  const recent=history.filter(h=>instant(h.publishedAt)>=start-d.lookbackDays*DAY).slice(-2);
  if(recent.length===2&&recent.every(h=>h.status==='declared')){
   const delta=score(recent[1])-score(recent[0]);row.scoreChange=delta;row.signal=Math.abs(delta)<d.minScoreChange?'unchanged':direction(0,delta);row.evidenceIds=recent.flatMap(h=>h.evidenceIds);
  }
  // Use only completely elapsed declared windows. Missing decision coverage
  // is not a no-change outcome. Multiple decisions are an ambiguous window.
  if(end>cutoff)continue;
  const candidates=decisions.filter(v=>v.t>start&&v.t<=end);
  if(candidates.length!==1){row.status=candidates.length?'multiple-decisions':'no-declared-decision';continue;}
  const v=candidates[0];if(v.a===null||v.a>cutoff){row.status='decision-unavailable';continue;}
  row.decisionId=v.id;row.actualDirection=policyDirection(v.priorRangeBp,v.newRangeBp);
  if(row.actualDirection==='mixed'){row.status='mixed-policy-range';continue;}
  if(row.signal===null){row.status='insufficient-statement-history';continue;}
  row.status='included';row.leadDays=(v.t-start)/DAY;
 }
 const included=audit.filter(r=>r.status==='included'),metrics={};
 for(const target of ['easing','tightening']){
  let tp=0,fp=0,fn=0,tn=0;
  for(const r of included){const predicted=r.signal===target,actual=r.actualDirection===target;if(predicted&&actual)tp++;else if(predicted)fp++;else if(actual)fn++;else tn++;}
  metrics[target]={tp,fp,fn,tn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,falsePositiveRate:fp+tn?fp/(fp+tn):null};
 }
 const coverage={};for(const r of audit)coverage[r.status]=(coverage[r.status]??0)+1;
 return {format:'INVESTLAB_FED_MEMBER_POLICY_LEAD_REVIEW_V1',classification:initial.classification,visibility:'private-local-only',asOf,memberId:d.memberId,lookbackDays:d.lookbackDays,minScoreChange:d.minScoreChange,plannedCount:audit.length,includedCount:included.length,coverage,audit,metrics,decisionHistoryCompleteVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,stanceClassificationVerified:false,independentSampleVerified:false,actualPolicyLeadVerified:false,causalEffectVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}
