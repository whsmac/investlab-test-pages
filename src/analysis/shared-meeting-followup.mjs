// Lightweight meeting follow-up journal, current tab only. No actual approval or publication.
import {readSharedReport} from './shared-report-demo.mjs';
import {prepareSharedText,demoLineage} from './shared-knowledge-demo.mjs';
import {readSharedDemoPacket,SHARED_DEMO_FORMAT} from './shared-knowledge-lookup.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
const note=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
export function createMeetingFollowup(){
 const meetings=new Map(),tasks=new Map();
 function record(report,{id,summary,recordedAt,consent=false}={}){
  const r=readSharedReport(report,{consent});
  req(uuid(id)&&!meetings.has(id)&&meetings.size<100&&note(summary,4000)&&instant(recordedAt)!==null&&instant(recordedAt)>=instant(r.asOf),'회의결과 등록 조건 오류');
  const m={id,reportId:r.id,reportVersion:r.version,reportAsOf:r.asOf,period:r.start+' ~ '+r.end,summary:summary.trim(),recordedAt,sourceIds:[...r.selectedIds]};
  meetings.set(id,m);return structuredClone(m);
 }
 function addTask(meetingId,{id,title,plan,sourceIds,recordedAt,consent=false}={}){
  const m=meetings.get(meetingId);
  req(consent===true&&m&&uuid(id)&&!tasks.has(id)&&tasks.size<100&&note(title,160)&&note(plan,4000)&&instant(recordedAt)!==null&&instant(recordedAt)>=instant(m.recordedAt),'연구과제 등록 조건 오류');
  req(Array.isArray(sourceIds)&&sourceIds.length<=10&&new Set(sourceIds).size===sourceIds.length&&sourceIds.every(x=>m.sourceIds.includes(x)),'회의 선택 원본 확인 필요');
  const t={id,meetingId,title:title.trim(),plan:plan.trim(),sourceIds:[...sourceIds].sort(),recordedAt,history:[{version:1,status:'open',note:'연구과제 등록',recordedAt,evidenceId:null}],modelEligible:false};
  tasks.set(id,t);return structuredClone(t);
 }
 function progress(id,{status,note:message,evidenceId=null,recordedAt,records=[],consent=false}={}){
  const t=tasks.get(id),prior=t?.history.at(-1);
  req(consent===true&&t&&t.history.length<50&&['open','in-progress','review-requested'].includes(status)&&note(message,2000)&&instant(recordedAt)!==null&&instant(recordedAt)>=instant(prior.recordedAt),'진행 기록 조건 오류');
  if(evidenceId!==null||status==='review-requested'){
   const clean=readSharedDemoPacket({format:SHARED_DEMO_FORMAT,records},{consent:true}),e=clean.find(r=>r.id===evidenceId);
   req(e&&instant(e.created_at)>=instant(t.recordedAt)&&instant(e.created_at)<=instant(recordedAt),'과제 등록 이후 공동 연구자료 필요');
   const ancestors=new Set();function visit(r){for(const p of r.parent_ids){if(!ancestors.has(p)){ancestors.add(p);visit(clean.find(x=>x.id===p));}}}visit(e);
   req(t.sourceIds.every(x=>ancestors.has(x))&&e.body.includes('연구과제 ID: '+t.id),'과제와 원본 계보가 연결된 자료 필요');
  }
  t.history.push({version:prior.version+1,status,note:message.trim(),recordedAt,evidenceId});return structuredClone(t);
 }
 function draft(id,{requestId,consent=false}={}){
  const t=tasks.get(id);req(consent===true&&t,'연구과제 선택 필요');
  return prepareSharedText({request_id:requestId,entry_kind:t.sourceIds.length?'derived':'research',title:t.title,body:'연구과제 ID: '+t.id+'\n연구계획: '+t.plan+'\n후속 연구결과를 작성해 주세요.\n미검증 · 모델 반영 금지',topic:'other',ticker:null,source_module:'13',published_date:null,parent_ids:t.sourceIds},{consent:true});
 }
 return {record,addTask,progress,draft,list:()=>structuredClone({meetings:[...meetings.values()],tasks:[...tasks.values()]}),reset(){meetings.clear();tasks.clear();}};
}
