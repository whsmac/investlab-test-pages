// A4 local review history; no durable persistence or real approval.
import {prepareHypothesisPlan,evaluateHypothesisCases} from './shared-hypothesis-verification-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
// Same identity as evaluateHypothesisCases. Compare validated scalar fields,
// ignoring JSON property order. A correction needs a distinct case version.
const identity=c=>JSON.stringify([c.ticker,c.mode,c.seriesId,c.version]);
function requireConsistentCases(list,packets){
 const current=new Map(packets.map(({case:c})=>[identity(c),c]));
 for(const run of list){
  for(const {case:previous} of run.packets){
   const next=current.get(identity(previous));
   if(!next)continue;
   req(Object.keys(previous).every(k=>previous[k]===next[k]),
    '평가 보류 · 기존 평가 v'+run.version+'과 같은 사례 버전의 내용이 다릅니다. 원본과 수정 버전을 확인하세요.');
  }
 }
}
export function createHypothesisReviewHistory(){
 const plans=new Map(),runs=new Map();
 return {
  register(entry,plan,{asOf,consent=false}={}){
   req(consent===true&&entry?.entry_kind==='derived'&&entry.id===plan?.hypothesisId&&instant(entry.created_at)!==null&&instant(entry.created_at)<=instant(plan.recordedAt),'파생 연구 연결 및 합성 자료 확인 필요');
   const p=prepareHypothesisPlan(plan,{asOf});
   const previous=plans.get(p.planId);
   if(previous){req(JSON.stringify(previous)===JSON.stringify(p),'동일 계획 ID의 변경 금지');return structuredClone(previous);}
   req(plans.size<100,'계획 보존 한도');
   plans.set(p.planId,structuredClone(p));return structuredClone(p);
  },
  evaluate(planId,packets,{asOf,consent=false}={}){
   req(consent===true&&plans.has(planId),'등록 계획과 합성 사례 확인 필요');
   const result=evaluateHypothesisCases(plans.get(planId),packets,{asOf});
   const list=runs.get(planId)||[];
   req(list.length<20&&(!list.length||instant(asOf)>=instant(list.at(-1).asOf)),'검증 이력 한도 또는 시점 오류');
   requireConsistentCases(list,packets);
   const snapshot={version:list.length+1,asOf,result:structuredClone(result),packets:structuredClone(packets)};
   list.push(snapshot);runs.set(planId,list);
   return structuredClone(snapshot);
  },
  list(entryId){return [...plans.values()].filter(p=>p.hypothesisId===entryId).map(plan=>({plan:structuredClone(plan),runs:structuredClone(runs.get(plan.planId)||[])}));},
  reset(){plans.clear();runs.clear();}
 };
}

// Only compare adjacent runs belonging to a single registered plan.
export function compareHypothesisRuns(before,after){
 req(before?.result?.plan?.planId&&before.result.plan.planId===after?.result?.plan?.planId&&
  after.version===before.version+1,'같은 계획의 연속 평가 필요');
 const byDate=r=>new Map(r.result.cases.map(c=>[c.targetDate,c]));
 const old=byDate(before),next=byDate(after);
 const counts={same:0,added:0,removed:0,revised:0,replaced:0};
 const rows=[];
 for(const date of [...new Set([...old.keys(),...next.keys()])].sort()){
  const a=old.get(date),b=next.get(date);
  const left=a&&JSON.parse(a.caseKey),right=b&&JSON.parse(b.caseKey);
  const kind=!a?'added':!b?'removed':a.caseKey===b.caseKey?'same':
   left.slice(0,3).every((v,i)=>v===right[i])?'revised':'replaced';
  counts[kind]++;
  if(kind==='same')continue;
  const describe=(c,key)=>c?{mode:c.mode,seriesId:key[2],version:key[3],met:c.criterionMet}:null;
  rows.push({date,kind,previous:describe(a,left),current:describe(b,right)});
 }
 return {counts,rows,modelEligible:false};
}
