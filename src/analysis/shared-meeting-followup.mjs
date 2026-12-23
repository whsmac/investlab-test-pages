import {meetingEvidence} from './shared-report-discussion-summary.mjs';
export const meetingTaskStatus={open:'미해결','in-progress':'연구 중','review-requested':'검토 요청 (미검증)'};
import {researchIndexLabel} from './phase2-research-labels.mjs';
// Lightweight meeting follow-up journal, current tab only. No actual approval or publication.
import {readSharedReport,readReportContributions,REPORT_CONTRIBUTION_LABELS,reportPeriod} from './shared-report-demo.mjs';
import {readReportMarketContext} from './shared-report-market-context.mjs';
import {readContributionReferenceArchive} from './shared-hypothesis-contribution.mjs';
import {prepareSharedText,demoLineage} from './shared-knowledge-demo.mjs';
import {readSharedDemoPacket,SHARED_DEMO_FORMAT} from './shared-knowledge-lookup.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {kstAlertDay} from './phase2-alert-policy.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
const note=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
export const MEETING_ARCHIVE_FORMAT='INVESTLAB_MEETING_FOLLOWUP_LOCAL_V1',MAX_MEETING_ARCHIVE_BYTES=8000000;
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const size=x=>new TextEncoder().encode(JSON.stringify(x)).length;
export function createMeetingFollowup(){
 let meetings=new Map(),tasks=new Map(),meetingOrigins=new Map(),meetingReports=new Map(),evidenceOrigins=new Map();
 const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 function checkOrigins(meetingId,entryId,clean){
  const expected=meetingOrigins.get(meetingId)?.get(entryId),by=new Map(clean.map(x=>[x.id,x]));
  req(expected?.length&&expected.every(x=>by.has(x.id)&&canonical(by.get(x.id))===canonical(x)),'회의 보고서와 현재 가설 원본·계보 불일치');
 }
 function record(report,{id,summary,recordedAt,consent=false}={}){
  const r=readSharedReport(report,{consent});
  req(['weekly','monthly','custom'].includes(r.kind),'일간 자료는 화면 열람 전용 · 회의결과 등록 불가');
  req(uuid(id)&&!meetings.has(id)&&meetings.size<100&&note(summary,4000)&&instant(recordedAt)!==null&&instant(recordedAt)>=instant(r.asOf),'회의결과 등록 조건 오류');
  const refs=r.contributions?readReportContributions(r.contributions,{start:r.start,end:r.end,asOf:r.asOf,consent:true}).items.map(x=>({entryId:x.entryId,title:x.title,status:x.review.status,reviewVersion:x.review.latest.version,reviewAsOf:x.review.latest.asOf,ticker:x.review.latest.ticker,mode:x.review.latest.mode,horizonDays:x.review.latest.horizonDays,n:x.review.latest.n,plannedCount:x.review.latest.plannedCount})):[];
  const m={id,reportId:r.id,reportVersion:r.version,reportAsOf:r.asOf,period:r.start+' ~ '+r.end,summary:summary.trim(),recordedAt,sourceIds:[...r.selectedIds],...(refs.length?{contributionRefs:refs}:{})};
  const origins=new Map();
  for(const raw of r.contributions??[]){
   const a=readContributionReferenceArchive(raw,{asOf:r.asOf,consent:true}),by=new Map(a.records.map(x=>[x.id,x])),needed=new Set();
   function visit(key){if(needed.has(key))return;const row=by.get(key);req(row,'회의 가설 계보 누락');needed.add(key);row.parent_ids.forEach(visit);}
   visit(a.entryId);origins.set(a.entryId,structuredClone(a.records.filter(x=>needed.has(x.id))));
  }
  meetingOrigins.set(id,origins);meetingReports.set(id,structuredClone(r));meetings.set(id,m);return structuredClone(m);
 }
 // Recall through the same report viewer only when the archived report is the exact frozen meeting snapshot.
 function reviewReport(meetingId,{reports,selectedId=null,consent=false}={}){
  const r=meetingReports.get(meetingId);
  req(consent===true&&r&&Array.isArray(reports)&&reports.length<=100,'회의 보고서 열람 확인 필요');
  const matching=reports.filter(x=>x?.id===r.id&&x?.version===r.version);
  req(matching.length===1&&canonical(readSharedReport(matching[0],{consent:true}))===canonical(r),'회의 당시 보고서 원본·버전 불일치 또는 미확보');
  req(selectedId===null||r.selectedIds.includes(selectedId),'회의 보고서에 선택된 원본만 열람 가능');
  return structuredClone(r);
 }
 function meetingText(meetingId,{reports,consent=false,includeResults=false}={}){
  const r=reviewReport(meetingId,{reports,consent});
  req(typeof includeResults==='boolean','회의결과 포함 범위 확인 필요');
  const m=meetings.get(meetingId),review=meetingEvidence(r);
  const labels={support:'지지',counter:'반대',uncertain:'중립·미확인'};
  const lines=['INVESTLAB · '+r.label+' · 합성 회의 요약 (미검증)',
   m.period+' · v'+r.version+' · 보고서 기준 '+r.asOf,'회의 기록 '+m.recordedAt,
   '핵심 토의 안건',r.agenda||'안건 미입력','선택 자료 · 수동 분류',
   review.groups.map(g=>labels[g.stance]+' '+g.rows.length+'건').join(' / '),
   '찬반 공통 최초 원본 '+review.sharedRoots.length+'건 · 독립 근거 수가 아닙니다.'];
  if(review.missing.length)lines.push('미선택 · '+review.missing.map(k=>labels[k]).join(' / '));
  if(includeResults){
   lines.push('회의결과',m.summary,'후속 연구 · 현재 기록');
   const related=[...tasks.values()].filter(t=>t.meetingId===meetingId);
   if(!related.length)lines.push('등록된 과제 없음');
   for(const t of related){
    const h=t.history.at(-1);
    lines.push(t.title+' · '+meetingTaskStatus[h.status]+' · '+h.recordedAt);
   }
  }else lines.push('회의결과 및 후속 연구 제외');
  lines.push('실제 전망 미연결 · 원문 및 댓글 제외 · 자동 발송 없음');
  return lines.join('\n');
 }
 function eventOptions(meetingId,{consent=false}={}){
  const r=meetingReports.get(meetingId);
  req(consent===true&&r,'회의 보고서 선택 필요');
  if(!r.marketContext)return [];
  const {events}=readReportMarketContext(r.marketContext,{start:r.start,end:r.end,asOf:r.asOf,consent:true});
  return events.map(({key,ticker,kind,date,confirmationDate,source,calendar})=>({key,ticker,kind,date,confirmationDate,source,calendar,reportId:r.id,reportVersion:r.version,synthetic:true}));
 }
 function scenarioOptions(meetingId,{consent=false}={}){
  const r=meetingReports.get(meetingId);req(consent===true&&r,'회의 보고서 선택 필요');
  if(!r.marketContext)return [];
  return readReportMarketContext(r.marketContext,{start:r.start,end:r.end,asOf:r.asOf,consent:true}).longScenarios.map(x=>({key:x.key,...x.context,reportId:r.id,reportVersion:r.version,synthetic:true}));
 }
 const scenarioMarker=s=>'중장기 전망 참조: '+s.key+' · '+s.baseDate+' · '+s.months+'개월 · UTC '+s.cutoff+' · 낙관 '+s.indexAssumptions.optimistic.toFixed(2)+'% / 기준 '+s.indexAssumptions.base.toFixed(2)+'% / 비관 '+s.indexAssumptions.pessimistic.toFixed(2)+'% · 보고서 '+s.reportId+' v'+s.reportVersion;
 const eventMarker=e=>'시장 이벤트 참조: '+e.key+' · '+e.kind+' · 관측 '+e.date+' · 확인 '+e.confirmationDate+' · 보고서 '+e.reportId+' v'+e.reportVersion;
 function addTask(meetingId,{id,title,plan,sourceIds,contributionEntryId=null,eventKey=null,scenarioKey=null,recordedAt,records=[],consent=false}={}){
  const m=meetings.get(meetingId);
  req(consent===true&&m&&uuid(id)&&!tasks.has(id)&&tasks.size<100&&note(title,160)&&note(plan,4000)&&instant(recordedAt)!==null&&instant(recordedAt)>=instant(m.recordedAt),'연구과제 등록 조건 오류');
  const ref=contributionEntryId===null?null:m.contributionRefs?.find(x=>x.entryId===contributionEntryId);
  req(contributionEntryId===null||ref,'회의 보고서에 포함된 가설 검토만 연결 가능');
  const eventRef=eventKey===null?null:eventOptions(meetingId,{consent:true}).find(x=>x.key===eventKey);
  req(eventKey===null||eventRef,'해당 회의 보고서의 시장 이벤트만 연결 가능');
  req(!eventRef||!ref||eventRef.ticker===ref.ticker,'이벤트 및 가설 지수 불일치');
  const scenarioRef=scenarioKey===null?null:scenarioOptions(meetingId,{consent:true}).find(x=>x.key===scenarioKey);
  req(scenarioKey===null||scenarioRef,'해당 회의 보고서의 중장기 전망만 연결 가능');
  req(!scenarioRef||(!eventRef||eventRef.ticker===scenarioRef.ticker)&&(!ref||ref.ticker===scenarioRef.ticker),'전망·이벤트·가설 지수 불일치');
  req(!scenarioRef||![...tasks.values()].some(x=>x.meetingId===meetingId&&x.scenarioRef?.key===scenarioRef.key),'동일 회의의 전망 후속 과제 이미 등록');
  req(!eventRef||![...tasks.values()].some(x=>x.meetingId===meetingId&&x.eventRef?.key===eventRef.key),'동일 회의의 이벤트 후속 과제 이미 등록');
  if(ref){
   const clean=readSharedDemoPacket({format:SHARED_DEMO_FORMAT,records},{consent:true});
   req(clean.some(x=>x.id===ref.entryId&&x.entry_kind==='derived'&&instant(x.created_at)<=instant(recordedAt)),'현재 공동 작업공간 가설 원본 필요');
   checkOrigins(meetingId,ref.entryId,clean);
   req(![...tasks.values()].some(x=>x.meetingId===meetingId&&x.contributionRef?.entryId===ref.entryId),'동일 회의의 가설 후속 과제 이미 등록');
  }
  req(Array.isArray(sourceIds)&&sourceIds.length<=10&&new Set(sourceIds).size===sourceIds.length&&sourceIds.every(x=>m.sourceIds.includes(x)||x===ref?.entryId),'회의 선택 원본 확인 필요');
  const linked=[...new Set([...sourceIds,...(ref?[ref.entryId]:[])])];req(linked.length<=10,'연결 원본 한도');
  const t={id,meetingId,title:title.trim(),plan:plan.trim(),sourceIds:linked.sort(),...(ref?{contributionRef:structuredClone(ref)}:{}),...(eventRef?{eventRef:structuredClone(eventRef)}:{}),...(scenarioRef?{scenarioRef:structuredClone(scenarioRef)}:{}),recordedAt,history:[{version:1,status:'open',note:'연구과제 등록',recordedAt,evidenceId:null}],modelEligible:false};
  tasks.set(id,t);return structuredClone(t);
 }
 function checkSelectedOrigins(t,clean){
  const r=meetingReports.get(t.meetingId),by=new Map(clean.map(x=>[x.id,x])),saved=new Map(r.records.map(x=>[x.id,x])),seen=new Set();
  function visit(id){
   if(seen.has(id))return;
   seen.add(id);const row=saved.get(id);
   req(row&&by.has(id)&&canonical(by.get(id))===canonical(row),'회의 선택 원본·계보 내용 불일치');
   row.parent_ids.forEach(visit);
  }
  for(const id of t.sourceIds)if(r.selectedIds.includes(id))visit(id);
 }
 function progress(id,{status,note:message,evidenceId=null,recordedAt,records=[],consent=false}={}){
  const t=tasks.get(id),prior=t?.history.at(-1);
  req(consent===true&&t&&t.history.length<50&&['open','in-progress','review-requested'].includes(status)&&note(message,2000)&&instant(recordedAt)!==null&&instant(recordedAt)>=instant(prior.recordedAt),'진행 기록 조건 오류');
  if(evidenceId!==null||status==='review-requested'){
   const clean=readSharedDemoPacket({format:SHARED_DEMO_FORMAT,records},{consent:true}),e=clean.find(r=>r.id===evidenceId);
   req(e&&instant(e.created_at)>=instant(t.recordedAt)&&instant(e.created_at)<=instant(recordedAt),'과제 등록 이후 공동 연구자료 필요');
   checkSelectedOrigins(t,clean);
   if(t.contributionRef)checkOrigins(t.meetingId,t.contributionRef.entryId,clean);
   const ancestors=new Set();function visit(r){for(const p of r.parent_ids){if(!ancestors.has(p)){ancestors.add(p);visit(clean.find(x=>x.id===p));}}}visit(e);
   req(t.sourceIds.every(x=>ancestors.has(x))&&e.body.split(/\r?\n/).includes('연구과제 ID: '+t.id),'과제와 원본 계보가 연결된 자료 필요');
   if(t.eventRef)req(e.ticker===t.eventRef.ticker&&e.body.split('\n').includes(eventMarker(t.eventRef)),'이벤트 참조 및 지수가 일치하는 연구자료 필요');
   if(t.scenarioRef)req(e.ticker===t.scenarioRef.ticker&&e.body.split(/\r?\n/).includes(scenarioMarker(t.scenarioRef)),'전망 참조 및 지수가 일치하는 연구자료 필요');
   const relevant=clean.filter(x=>x.id===e.id||ancestors.has(x.id));
   for(const row of relevant)req(!evidenceOrigins.has(row.id)||canonical(evidenceOrigins.get(row.id))===canonical(row),'이전 진행 원본 내용 불일치');
   for(const row of relevant)evidenceOrigins.set(row.id,structuredClone(row));
  }
  t.history.push({version:prior.version+1,status,note:message.trim(),recordedAt,evidenceId});return structuredClone(t);
 }
 function draft(id,{requestId,consent=false}={}){
  const t=tasks.get(id);req(consent===true&&t,'연구과제 선택 필요');
  const ref=t.contributionRef,context=ref?'\n가설 원본 ID: '+ref.entryId+'\n회의 기준 검토 v'+ref.reviewVersion+' · '+ref.reviewAsOf+' · '+REPORT_CONTRIBUTION_LABELS[ref.status]+' · '+researchIndexLabel(ref.ticker)+' · '+ref.horizonDays+'일 · 동일 표본 '+ref.n+'/'+ref.plannedCount+'건':'';
  const eventContext=t.eventRef?'\n'+eventMarker(t.eventRef)+'\n합성 참고 · 실제 이벤트 독립 검증 전':'';
  const scenarioContext=t.scenarioRef?'\n'+scenarioMarker(t.scenarioRef)+'\n합성 보존 전망 · 원문·실제 발행·성과 미검증 · 자동 수정 없음':'';
  return prepareSharedText({request_id:requestId,entry_kind:t.sourceIds.length?'derived':'research',title:t.title,body:'연구과제 ID: '+t.id+context+eventContext+scenarioContext+'\n연구계획: '+t.plan+'\n후속 연구결과를 작성해 주세요.\n미검증 · 모델 반영 금지',topic:ref||t.eventRef||t.scenarioRef?'market':'other',ticker:ref?.ticker??t.eventRef?.ticker??t.scenarioRef?.ticker??null,source_module:'13',published_date:null,parent_ids:t.sourceIds},{consent:true});
 }
 // Read-only period projection from the validated in-memory journal, never from private drafts.
 function briefing({kind,end,asOf,consent=false}={}){
  req(consent===true&&['daily','weekly','monthly'].includes(kind),'합성 회의 브리핑 이용 확인 필요');
  const period=reportPeriod({kind,end,asOf}),cutoff=instant(asOf);
  const visible=at=>instant(at)!==null&&instant(at)<=cutoff&&kstAlertDay(at)<=period.end;
  const inPeriod=at=>visible(at)&&kstAlertDay(at)>=period.start;
  const rows=[];
  for(const m of meetings.values()){
   if(!visible(m.recordedAt))continue;
   const activity=[];
   for(const t of tasks.values()){
    if(t.meetingId!==m.id||!visible(t.recordedAt))continue;
    const history=t.history.filter(x=>visible(x.recordedAt)),latest=history.at(-1);
    if(!latest||!history.some(x=>inPeriod(x.recordedAt)))continue;
    activity.push({id:t.id,title:t.title,recordedAt:t.recordedAt,status:latest.status,version:latest.version,lastRecordedAt:latest.recordedAt,note:latest.note,evidenceId:latest.evidenceId,...(t.scenarioRef?{scenarioRef:structuredClone(t.scenarioRef)}:{}),modelEligible:false});
   }
   if(inPeriod(m.recordedAt)||activity.length)rows.push({id:m.id,reportId:m.reportId,reportVersion:m.reportVersion,reportAsOf:m.reportAsOf,reportPeriod:m.period,summary:m.summary,recordedAt:m.recordedAt,meetingInPeriod:inPeriod(m.recordedAt),tasks:activity});
  }
  return structuredClone({...period,asOf,synthetic:true,modelEligible:false,meetings:rows});
 }
 const list=()=>structuredClone({meetings:[...meetings.values()],tasks:[...tasks.values()]});
 const reportKey=r=>JSON.stringify([r.id,r.version]);
 const validatedRecords=records=>readSharedDemoPacket({format:SHARED_DEMO_FORMAT,records},{consent:true});
 function requireOriginal(by,row){req(by.has(row.id)&&canonical(by.get(row.id))===canonical(row),'현재 공동 원본 또는 계보 불일치');}
 function exportArchive({reports,records,asOf,consent=false}={}){
  req(consent===true&&meetings.size>0&&instant(asOf)!==null&&Array.isArray(reports),'회의 보관 확인 필요');
  const clean=validatedRecords(records),by=new Map(clean.map(x=>[x.id,x])),used=new Set(),refs=new Map();
  function visit(id){if(used.has(id))return;const row=by.get(id);req(row,'연결 공동 원본 미확보');used.add(id);row.parent_ids.forEach(visit);}
  for(const m of meetings.values()){
   const original=meetingReports.get(m.id),r=reports.find(x=>reportKey(x)===reportKey(original));
   req(r&&canonical(r)===canonical(original),'회의 보고서 원본 또는 버전 불일치');refs.set(reportKey(r),structuredClone(r));
   for(const row of r.records){requireOriginal(by,row);visit(row.id);}
   for(const rows of meetingOrigins.get(m.id).values())for(const row of rows){requireOriginal(by,row);visit(row.id);}
  }
  for(const row of evidenceOrigins.values()){requireOriginal(by,row);visit(row.id);}
  for(const t of tasks.values()){t.sourceIds.forEach(visit);for(const h of t.history)if(h.evidenceId)visit(h.evidenceId);}
  const raw={format:MEETING_ARCHIVE_FORMAT,reports:[...refs.values()],researchPacket:{format:SHARED_DEMO_FORMAT,records:clean.filter(x=>used.has(x.id))},...list()};
  req(size(raw)<=MAX_MEETING_ARCHIVE_BYTES,'회의 보관 파일 용량 초과');
  createMeetingFollowup().restoreArchive(raw,{reports,records,asOf,consent:true});
  return structuredClone(raw);
 }
 function restoreArchive(raw,{reports,records,asOf,consent=false}={}){
  req(consent===true&&instant(asOf)!==null&&!meetings.size&&!tasks.size&&Array.isArray(reports)&&exact(raw,['format','reports','researchPacket','meetings','tasks'])&&raw.format===MEETING_ARCHIVE_FORMAT&&Array.isArray(raw.reports)&&raw.reports.length>=1&&raw.reports.length<=100&&Array.isArray(raw.meetings)&&raw.meetings.length>=1&&raw.meetings.length<=100&&Array.isArray(raw.tasks)&&raw.tasks.length<=100,'빈 회의이력 및 합성 보관 파일 확인 필요');
  req(size(raw)<=MAX_MEETING_ARCHIVE_BYTES,'회의 보관 파일 용량 초과');
  const clean=validatedRecords(records),by=new Map(clean.map(x=>[x.id,x])),supplied=readSharedDemoPacket(raw.researchPacket,{consent:true}),suppliedBy=new Map(supplied.map(x=>[x.id,x]));
  for(const row of supplied){requireOriginal(by,row);req(instant(row.created_at)<=instant(asOf),'미래 공동 원본 사용 불가');}
  const refs=new Map(),usedReports=new Set(),usedRows=new Set();
  function visit(id){if(usedRows.has(id))return;const row=suppliedBy.get(id);req(row,'보관 원본 또는 계보 누락');usedRows.add(id);row.parent_ids.forEach(visit);}
  for(const rawReport of raw.reports){const r=readSharedReport(rawReport,{consent:true}),key=reportKey(r),active=reports.find(x=>reportKey(x)===key);req(!refs.has(key)&&active&&canonical(active)===canonical(r)&&instant(r.asOf)<=instant(asOf),'복원 보고서 원본 또는 버전 불일치');refs.set(key,r);}
  // Stage in fresh maps, roll back every map on any invalid entry.
  const prior=[meetings,tasks,meetingOrigins,meetingReports,evidenceOrigins];
  [meetings,tasks,meetingOrigins,meetingReports,evidenceOrigins]=prior.map(()=>new Map());
  try{
   for(const m of raw.meetings){
    const key=JSON.stringify([m.reportId,m.reportVersion]),r=refs.get(key);req(r&&instant(m.recordedAt)!==null&&instant(m.recordedAt)<=instant(asOf),'회의 원본 또는 시점 오류');usedReports.add(key);
    const rebuilt=record(r,{id:m.id,summary:m.summary,recordedAt:m.recordedAt,consent:true});req(canonical(rebuilt)===canonical(m),'회의 내용 불일치');
    for(const row of r.records){requireOriginal(suppliedBy,row);visit(row.id);}
    for(const rows of meetingOrigins.get(m.id).values())for(const row of rows){requireOriginal(suppliedBy,row);visit(row.id);}
   }
   for(const t of raw.tasks){
    req(instant(t.recordedAt)!==null&&instant(t.recordedAt)<=instant(asOf)&&Array.isArray(t.history)&&t.history.length>=1&&t.history.length<=50,'과제 이력 또는 시점 오류');
    addTask(t.meetingId,{id:t.id,title:t.title,plan:t.plan,sourceIds:t.sourceIds,contributionEntryId:t.contributionRef?.entryId??null,eventKey:t.eventRef?.key??null,scenarioKey:t.scenarioRef?.key??null,recordedAt:t.recordedAt,records:supplied,consent:true});
    t.sourceIds.forEach(visit);
    for(const h of t.history.slice(1)){req(instant(h.recordedAt)!==null&&instant(h.recordedAt)<=instant(asOf),'미래 진행이력 사용 불가');progress(t.id,{status:h.status,note:h.note,evidenceId:h.evidenceId,recordedAt:h.recordedAt,records:supplied,consent:true});if(h.evidenceId)visit(h.evidenceId);}
    req(canonical(tasks.get(t.id))===canonical(t),'과제 또는 진행 내용 불일치');
   }
   req(usedReports.size===refs.size&&usedRows.size===supplied.length,'미연결 보고서 또는 공동 원본 포함');
   return {meetingCount:meetings.size,taskCount:tasks.size,modelEligible:false};
  }catch(e){[meetings,tasks,meetingOrigins,meetingReports,evidenceOrigins]=prior;throw e;}
 }
 return {record,meetingText,reviewReport,eventOptions,scenarioOptions,addTask,progress,draft,briefing,list,exportArchive,restoreArchive,reset(){meetings.clear();tasks.clear();meetingOrigins.clear();meetingReports.clear();evidenceOrigins.clear();}};
}
