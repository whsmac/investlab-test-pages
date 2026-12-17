// D9-A4 candidate, deterministic research worksheet, not an AI-generated finding.
import {formatSelectedSourceIdentitySummary} from './shared-source-identity-review.mjs';
import {demoLineage,prepareSharedText,SHARED_KINDS} from './shared-knowledge-demo.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
export const SYNTHESIS_STANCES=Object.freeze({support:'지지',challenge:'반대·반론',mixed:'혼합',unclassified:'미분류'});
export function summarizeSynthesisStances(worksheet){
 req(worksheet?.requiresUserReview===true&&worksheet.modelEligible===false&&Array.isArray(worksheet.sources)&&worksheet.sources.length>=2&&worksheet.sources.length<=10,'종합 연구 검토 필요');
 const counts={support:0,challenge:0,mixed:0,unclassified:0};const seen=new Set();
 for(const a of worksheet.sources){req(a&&uuid(a.id)&&!seen.has(a.id)&&Object.hasOwn(SYNTHESIS_STANCES,a.stance)&&typeof a.note==='string'&&a.note.length<=2000,'자료별 의견 규격 오류');seen.add(a.id);counts[a.stance]++;}
 return {counts,opposedDeclarations:counts.support>0&&counts.challenge>0,needsCounterReview:counts.challenge>0||counts.mixed>0,unclassifiedIsNotAgreement:true,independentEvidenceCount:null,modelEligible:false};
}
const fields=['request_id','entry_kind','title','body','topic','ticker','source_module','published_date','parent_ids'];
export function resolveSynthesisRevisionSelection(records,previousId,additionalIds=[]){
 req(Array.isArray(records)&&records.length<=500&&uuid(previousId)&&Array.isArray(additionalIds)&&additionalIds.every(uuid),'재검토 원본 선택 오류');
 const byId=new Map(records.map(r=>[r.id,r]));req(byId.size===records.length,'연구자료 목록 오류');const previous=byId.get(previousId);
 req(previous?.entry_kind==='derived'&&Array.isArray(previous.parent_ids)&&previous.parent_ids.length>=1,'재검토할 파생 연구를 선택하세요.');
 const ids=[...new Set([previousId,...previous.parent_ids,...additionalIds])];req(ids.length>=2&&ids.length<=10,'이전 연구와 원본·추가 자료 합계는 10개 이하여야 합니다. 자료를 누락하지 않고 별도 종합 연구로 나누어 검토하세요.');
 req(ids.every(id=>byId.has(id)),'재검토 원본 미확보');
 return ids;
}
export function buildSynthesisWorksheet(records,selectedIds,{annotations=[],revisionOf=null}={}){
 req(Array.isArray(records)&&records.length<=500&&Array.isArray(selectedIds)&&selectedIds.length>=2&&selectedIds.length<=10&&selectedIds.every(uuid)&&new Set(selectedIds).size===selectedIds.length,'종합 원본 선택 오류');
 const byId=new Map();
 for(const r of records){
  req(r&&uuid(r.id)&&!byId.has(r.id)&&SHARED_KINDS.includes(r.entry_kind),'연구자료 목록 오류');
  prepareSharedText(Object.fromEntries(fields.map(k=>[k,r[k]])),{consent:true});
  byId.set(r.id,r);
 }
 req(selectedIds.every(id=>byId.has(id)),'선택 원본 누락');
 if(revisionOf!==null)req(resolveSynthesisRevisionSelection(records,revisionOf).every(id=>selectedIds.includes(id)),'이전 연구와 직접 원본을 모두 포함해야 합니다.');
 req(Array.isArray(annotations)&&annotations.length<=10,'연구 의견 규격 오류');
 const notes=new Map();
 for(const a of annotations){
  req(a&&Object.keys(a).length===3&&selectedIds.includes(a.entryId)&&!notes.has(a.entryId)&&Object.hasOwn(SYNTHESIS_STANCES,a.stance)&&typeof a.note==='string'&&a.note.length<=2000,'연구 의견 규격 오류');
  notes.set(a.entryId,{stance:a.stance,note:a.note.trim()});
 }
 const roots=new Map();
 const sources=selectedIds.map(id=>{
  const r=byId.get(id),rootIds=demoLineage(records,id).rootIds;
  for(const root of rootIds){if(!roots.has(root))roots.set(root,[]);roots.get(root).push(id);}
  return {id,title:r.title,body:r.body,kind:r.entry_kind,rootIds,...(notes.get(id)||{stance:'unclassified',note:''}),reviewStatus:'unverified'};
 });
 return {
  sources,revisionOf,rootGroups:[...roots].sort(([a],[b])=>a.localeCompare(b)).map(([rootId,sourceIds])=>({rootId,sourceIds,sharedOrigin:sourceIds.length>1})),
  selectedCount:sources.length,distinctRootCount:roots.size,independentEvidenceCount:null,
  commonPoints:'',differences:'',openIssues:'',hypothesis:'',verificationPlan:'',
  nextTasks:['동일 원본 및 외부 출처의 중복 여부 확인','상반된 주장과 반증 조건 비교','가설의 검증 기간·데이터·판정 기준 설정'],
  reviewStatus:'unverified',modelEligible:false,requiresUserReview:true
 };
}
// Short deterministic review prompts from selected lineage and user-entered text only.
export function suggestSynthesisTasks(worksheet,{differences='',openIssues='',hypothesis=''}={}){
 req(worksheet?.requiresUserReview===true&&worksheet.modelEligible===false&&Array.isArray(worksheet.sources)&&Array.isArray(worksheet.rootGroups),'종합 연구 검토 필요');
 req([differences,openIssues,hypothesis].every(v=>typeof v==='string'),'검토 입력 오류');
 const excerpt=v=>{const s=v.trim().replace(/\s+/g,' ');return s.length>64?s.slice(0,64)+'…':s;};
 const common=worksheet.rootGroups.find(g=>g.sharedOrigin);
 const feedback=worksheet.sources.find(s=>s.kind==='feedback');
 const candidate=worksheet.sources.find(s=>s.kind==='derived');
 const issue=excerpt(openIssues)||excerpt(differences),idea=excerpt(hypothesis);
 return [
  common?'공유 원본에 연결된 '+common.sourceIds.length+'개 자료의 중복 근거 확인':'원본별 외부 출처와 중복 근거 확인',
  issue?'입력 쟁점 「'+issue+'」의 반증 조건 비교':feedback?'선택 의견 「'+(excerpt(feedback.title)||'제목 미지정')+'」의 반증 근거 확인':'상반된 주장과 반증 조건 비교',
  idea?'입력 가설 「'+idea+'」의 검증 기간·데이터·판정 기준 설정':candidate?'파생 연구 「'+(excerpt(candidate.title)||'제목 미지정')+'」의 검증 기간·데이터·판정 기준 설정':'가설의 검증 기간·데이터·판정 기준 설정'
 ];
}
export function prepareSynthesisDraft(worksheet,{requestId,title='',topic='other',ticker=null,commonPoints='',differences='',openIssues='',hypothesis='',verificationPlan='',sourceIdentityReview=null,consent=false}={}){
 req(worksheet?.requiresUserReview===true&&worksheet.modelEligible===false&&Array.isArray(worksheet.sources)&&worksheet.sources.length>=2&&worksheet.sources.length<=10,'종합 연구 검토 필요');
 const sections=[['공통점',commonPoints],[worksheet.revisionOf?'재검토 이유·차이점·반론':'차이점·반론',differences],['미해결 쟁점',openIssues],['연구가설',hypothesis],['검증 계획',verificationPlan]];
 req(sections.every(([,v])=>typeof v==='string'&&v.length<=4000)&&hypothesis.trim()&&verificationPlan.trim(),'가설과 검증 계획 입력 필요');
 const stanceSummary=summarizeSynthesisStances(worksheet);
 const revision=worksheet.revisionOf??null;
 if(revision!==null){req(uuid(revision)&&worksheet.sources.some(s=>s.id===revision&&s.kind==='derived'),'재검토 원본 오류');req(differences.trim(),'재검토 이유·반론 입력 필요');}
 const revisionHeader=revision?['이전 연구기록: '+revision,'이전 기록 유지 · 새 연구기록 (검토자 선언, 결론 승인 아님)']:[];
 const annotations=worksheet.sources.map(s=>s.id+' · '+(s.title||'제목 미지정')+' · '+SYNTHESIS_STANCES[s.stance]+' · 검토자 메모: '+(s.note.trim()||'미작성'));
 const sourceSummary=sourceIdentityReview===null?[]:[formatSelectedSourceIdentitySummary(sourceIdentityReview,worksheet.sources.map(x=>x.id))];
 const stanceHeader='자료별 사용자 선언 (실제 상충·합의·독립성 미검증, 미분류는 합의 또는 반론 없음이 아님)'+(stanceSummary.opposedDeclarations?' · 지지/반대 함께 검토':stanceSummary.needsCounterReview?' · 반론·혼합 검토':'');
 return prepareSharedText({request_id:requestId,entry_kind:'derived',title,body:['미검증 연구가설 · 모델 자동 반영 금지',...revisionHeader,...sourceSummary,...sections.map(([k,v])=>k+': '+(v.trim()||'미작성')),stanceHeader,...annotations].join('\n'),topic,ticker,source_module:'13',published_date:null,parent_ids:worksheet.sources.map(s=>s.id)},{consent});
}

