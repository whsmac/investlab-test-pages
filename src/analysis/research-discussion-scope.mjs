// Local research discussion scope. Do not change the existing direct server aggregate contract.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const req=(v,m)=>{if(!v)throw Error(m);};
const kinds=['research','feedback','derived','ai_answer'];
export function reviewResearchDiscussion(entries,entryId){
 req(uuid(entryId)&&Array.isArray(entries)&&entries.length<=500,'현재 탭 연구자료 범위 확인');
 const map=new Map(),children=new Map(),degree=new Map();
 for(const e of entries){
  req(e&&uuid(e.id)&&uuid(e.author_id)&&kinds.includes(e.entry_kind)&&Array.isArray(e.parent_ids)&&e.parent_ids.length<=10&&e.parent_ids.every(uuid)&&new Set(e.parent_ids).size===e.parent_ids.length&&!map.has(e.id),'연구 계보 입력 오류');
  const n=e.parent_ids.length;req(e.entry_kind==='research'?n===0:e.entry_kind==='feedback'?n===1:n>=1,'자료 유형별 원본 연결 오류');
  map.set(e.id,e);children.set(e.id,[]);degree.set(e.id,n);
 }
 req(map.has(entryId),'선택 연구자료 미확보');
 for(const e of map.values())for(const p of e.parent_ids){req(map.has(p)&&p!==e.id,'원본 연결 미확보 또는 자기 참조');children.get(p).push(e.id);}
 // Entire declared local snapshot must be acyclic, even outside the selected component.
 const ready=[...degree].filter(([,n])=>n===0).map(([id])=>id);let checked=0;
 for(let i=0;i<ready.length;i++){const id=ready[i];checked++;for(const child of children.get(id)){const n=degree.get(child)-1;degree.set(child,n);if(n===0)ready.push(child);}}
 req(checked===map.size,'연구 계보 순환 참조');
 // Feedback-only reply chain; do not fold discussions on a derived/AI answer into the original thread.
 const thread=[],participants=new Set(),stack=children.get(entryId).filter(id=>map.get(id).entry_kind==='feedback').sort().reverse().map(id=>({id,depth:1,parentId:entryId}));
 while(stack.length){const item=stack.pop(),e=map.get(item.id);thread.push(item);participants.add(e.author_id);
  const next=children.get(e.id).filter(id=>map.get(id).entry_kind==='feedback').sort().reverse();
  for(const id of next)stack.push({id,depth:item.depth+1,parentId:e.id});
 }
 const descendants=new Set(),pending=[...children.get(entryId)];
 for(let i=0;i<pending.length;i++){const id=pending[i];if(descendants.has(id))continue;descendants.add(id);pending.push(...children.get(id));}
 const threadIds=new Set(thread.map(x=>x.id)),direct=thread.filter(x=>x.depth===1),derived=[...descendants].filter(id=>map.get(id).entry_kind==='derived'),directDerived=derived.filter(id=>map.get(id).parent_ids.includes(entryId));
 return {entryId,directFeedbackCount:direct.length,nestedFeedbackCount:thread.length-direct.length,totalFeedbackCount:thread.length,uniqueThreadParticipants:participants.size,thread,
  otherBranchFeedbackCount:[...descendants].filter(id=>map.get(id).entry_kind==='feedback'&&!threadIds.has(id)).length,
  directDerivedCount:directDerived.length,descendantDerivedCount:derived.length,indirectDerivedCount:derived.length-directDerived.length,
  otherBranchAiCount:[...descendants].filter(id=>map.get(id).entry_kind==='ai_answer').length,
  researchImportance:null,independentEvidenceCount:null,modelEligible:false};
}
