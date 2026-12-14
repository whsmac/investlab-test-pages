// A4 local review history; no durable persistence or real approval.
import {prepareHypothesisPlan,evaluateHypothesisCases} from './shared-hypothesis-verification-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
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
   const snapshot={version:list.length+1,asOf,result:structuredClone(result),packets:structuredClone(packets)};
   list.push(snapshot);runs.set(planId,list);
   return structuredClone(snapshot);
  },
  list(entryId){return [...plans.values()].filter(p=>p.hypothesisId===entryId).map(plan=>({plan:structuredClone(plan),runs:structuredClone(runs.get(plan.planId)||[])}));},
  reset(){plans.clear();runs.clear();}
 };
}
