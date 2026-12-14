// D9-A3: adapt existing shared-text contract; no second publication form.
import {prepareSharedText} from './shared-knowledge-demo.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const req=(v,m)=>{if(!v)throw Error(m);};
export function prepareLinkedResearch(draft,{parent,additionalParents=[],consent=false}={}){
 req(parent&&uuid(parent.id)&&['research','feedback','derived','ai_answer'].includes(parent.entry_kind),'원본 자료 확인 필요');
 req(draft&&['feedback','derived','ai_answer'].includes(draft.entry_kind),'연결 자료 유형 오류');
 req(Array.isArray(additionalParents)&&additionalParents.every(uuid),'추가 원본 오류');
 const parents=[parent.id,...additionalParents];
 req(parents.length<=10&&new Set(parents).size===parents.length,'중복 또는 과다 원본 연결');
 req(draft.entry_kind!=='feedback'||parents.length===1,'의견은 직접 대상 하나에 연결');
 req(Array.isArray(draft.parent_ids)&&draft.parent_ids.length===0,'공통 입력의 기존 연결을 임의 변경할 수 없음');
 return prepareSharedText({...draft,parent_ids:parents},{consent});
}
// A selected feedback remains an immutable source when promoted to independent derived research.
export function prepareFeedbackPromotion(draft,{feedback,consent=false}={}){
 req(feedback?.entry_kind==='feedback'&&draft?.entry_kind==='derived','의견에서 파생 연구자료로만 전환 가능');
 return prepareLinkedResearch(draft,{parent:feedback,consent});
}
