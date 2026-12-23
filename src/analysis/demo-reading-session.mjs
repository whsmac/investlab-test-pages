// Synthetic member session only: never real account telemetry or persistent state.
import {DEMO_AUTHORS} from './shared-knowledge-demo.mjs';
import {aggregateResearchActivity} from './research-activity-metrics.mjs';
import {reviewResearchDiscussion} from './research-discussion-scope.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const userId=a=>'11111111-1111-1111-1111-11111111111'+(DEMO_AUTHORS.indexOf(a)+1);
export function createDemoReadingSession(){
 let states=new Map(DEMO_AUTHORS.map(a=>[a,{read:new Set(),saved:new Set()}])),views=[];
 function state(a,id){if(!states.has(a)||!uuid(id))throw Error('합성 사용자 또는 자료 ID 오류');return states.get(a);}
 return {status(a,id){const x=state(a,id);return {read:x.read.has(id),saved:x.saved.has(id)};},
 open(a,id,requestId){const x=state(a,id);if(!uuid(requestId))throw Error('열람 요청 ID 오류');const user_id=userId(a),prior=views.find(v=>v.user_id===user_id&&v.request_id===requestId);if(prior){if(prior.entry_id!==id)throw Error('동일 요청의 다른 자료');return;}if(views.length>=10000)throw Error('체험 열람 한도');views.push({entry_id:id,user_id,request_id:requestId});x.read.add(id);},
 toggleSaved(a,id){const x=state(a,id);if(x.saved.has(id)){x.saved.delete(id);return false;}x.saved.add(id);return true;},
 ids(a,records,filter){if(!states.has(a)||!['all','saved','unread','saved-unread'].includes(filter))throw Error('열람 조건 오류');return new Set(records.filter(r=>{
  const x=state(a,r.id),saved=x.saved.has(r.id),unread=!x.read.has(r.id);
  return filter==='all'||(filter==='saved'?saved:filter==='unread'?unread:saved&&unread);
 }).map(r=>r.id));},
 counts(id,records){const reads=[...states.entries()].flatMap(([a,x])=>[...x.read].map(entry_id=>({entry_id,user_id:userId(a)})));const entries=records.map(r=>({id:r.id,author_id:userId(r.author_id),entry_kind:r.entry_kind,parent_ids:r.parent_ids}));return aggregateResearchActivity({entryId:id,views,reads,entries});},
 discussion(id,records){if(!Array.isArray(records)||records.some(r=>!DEMO_AUTHORS.includes(r.author_id)))throw Error('합성 자료 범위 확인');return reviewResearchDiscussion(records.map(r=>({id:r.id,author_id:userId(r.author_id),entry_kind:r.entry_kind,parent_ids:r.parent_ids})),id);},
 reset(){states=new Map(DEMO_AUTHORS.map(a=>[a,{read:new Set(),saved:new Set()}]));views=[];}};
}
