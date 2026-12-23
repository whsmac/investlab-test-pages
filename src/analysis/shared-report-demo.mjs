// Shared synthetic report assembly. No private drafts, forecast issuance, storage or email.
import {briefingPeriod} from './knowledge-briefing.mjs';
import {readSharedDemoPacket,SHARED_DEMO_FORMAT} from './shared-knowledge-lookup.mjs';
import {demoLineage} from './shared-knowledge-demo.mjs';
import {validateResearchReference} from './research-scenario-reference.mjs';
import {readReportOverviewReference} from './shared-report-overview-reference.mjs';
import {readReportMarketContext} from './shared-report-market-context.mjs';
import {kstAlertDay,alertView} from './phase2-alert-policy.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {readContributionReferenceArchive,lookupContributionReference} from './shared-hypothesis-contribution.mjs';
const req=(b,m)=>{if(!b)throw Error(m);},exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
export const REPORT_FORMAT='INVESTLAB_SHARED_REPORT_DEMO_V1',MAX_REPORT_BYTES=2000000;
const sections=['market','risk','institutions','performance','events'];
const kinds=['daily','weekly','monthly','custom'];
const isoDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const labels={daily:'일간 주요 연구정보',weekly:'주간 종합 연구자료',monthly:'월간 토의자료',custom:'지정기간 토의자료'};
export function reportPeriod({kind,end,start,asOf}){
 req(kinds.includes(kind)&&isoDay(end)&&end>='1990-01-01'&&instant(asOf)!==null&&end<=kstAlertDay(asOf),'보고서 기간 오류');
 if(kind==='custom'){req(isoDay(start)&&start>='1990-01-01'&&start<=end&&(Date.parse(end)-Date.parse(start))/86400000<=366,'직접 기간 오류');return {start,end};}
 const p=briefingPeriod(end,kind);return {start:p.start,end:p.end};
}
function eligibleRecords(records,asOf,end){
 const cutoff=instant(asOf),ok=[];
 for(const r of records)if(instant(r.created_at)<=cutoff&&kstAlertDay(r.created_at)<=end&&(!r.published_date||r.published_date<=end)&&r.parent_ids.every(id=>ok.some(x=>x.id===id)))ok.push(r);
 return ok;
}
export function reportCandidates(records,{kind,end,start,asOf}){
 const p=reportPeriod({kind,end,start,asOf}),clean=readSharedDemoPacket({format:SHARED_DEMO_FORMAT,records},{consent:true}),eligible=eligibleRecords(clean,asOf,end);
 const by=new Map(eligible.map(r=>[r.id,r]));
 const inPeriod=eligible.filter(r=>kstAlertDay(r.created_at)>=p.start);
 // Include older originals of in-period discussions. No popularity or risk rank.
 const chosen=new Set();
 function visit(r){if(chosen.has(r.id))return;chosen.add(r.id);for(const id of r.parent_ids)visit(by.get(id));}
 inPeriod.forEach(visit);
 const feedback=new Map();
 for(const r of inPeriod)if(r.entry_kind==='feedback'){
  for(const parent of new Set(r.parent_ids))feedback.set(parent,(feedback.get(parent)??0)+1);
 }
 return eligible.filter(r=>chosen.has(r.id)).sort((a,b)=>instant(b.created_at)-instant(a.created_at)||a.id.localeCompare(b.id)).map(r=>({id:r.id,directFeedback:feedback.get(r.id)??0,title:r.title||r.body.slice(0,70),reason:kstAlertDay(r.created_at)>=p.start?'기간 내 등록':'기간 내 토론의 원본',kind:r.entry_kind,author:r.author_id}));
}

// Match canonical local records and their entire parent chain. Activity never sets rank.
export function alignReportPriorities(candidates,records,transfer){
 const local=readSharedDemoPacket({format:SHARED_DEMO_FORMAT,records},{consent:true});
 const current=new Map(local.map(r=>[r.id,r]));
 const previous=new Map(transfer.records.map(r=>[r.id,r]));
 const allowed=new Set(candidates.map(c=>c.id)),cache=new Map();
 function matches(id){
  if(cache.has(id))return cache.get(id);
  const now=current.get(id),prior=previous.get(id);
  const same=!!now&&!!prior&&allowed.has(id)&&Object.keys(now).every(k=>JSON.stringify(now[k])===JSON.stringify(prior[k]))&&now.parent_ids.every(matches);
  cache.set(id,same);
  return same;
 }
 const linked=transfer.selection.candidates.filter(x=>allowed.has(x.entryId));
 const ranked=linked.filter(x=>matches(x.entryId));
 return {ranked,unmatched:linked.length-ranked.length};
}
export const MAX_REPORT_CONTRIBUTION_BYTES=1500000;
export const REPORT_CONTRIBUTION_LABELS=Object.freeze({'unreviewed':'미검토','conflicting':'결과 상충','insufficient':'표본·기간 부족','scope-changed':'비교 범위 변경','inputs-changed':'입력 변경 확인','follow-up':'추가 검토 후보','deteriorated':'악화 관측','unchanged':'변화 없음','mixed':'지표별 혼재'});
// Preserve original review archives, not supplied computed metrics.
export function readReportContributions(raw,{start,end,asOf,consent=false,workspaceRecords=null,overlapRecords=[]}={}){
 req(consent===true&&isoDay(start)&&isoDay(end)&&start<=end&&instant(asOf)!==null&&end<=kstAlertDay(asOf)&&Array.isArray(raw)&&raw.length<=5,'합성 가설 참고자료 범위 오류');
 req(new TextEncoder().encode(JSON.stringify(raw)).length<=MAX_REPORT_CONTRIBUTION_BYTES,'가설 참고자료 총 용량 초과');
 const seen=new Set(),originals=new Map(overlapRecords.map(x=>[x.id,x])),items=[];
 const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 const active=workspaceRecords===null?null:new Map(workspaceRecords.map(x=>[x.id,x]));
 for(const source of raw){
  const a=readContributionReferenceArchive(source,{consent:true,asOf});
  req(!seen.has(a.entryId),'같은 가설 검토이력 중복');seen.add(a.entryId);
  req(a.runs.every(x=>kstAlertDay(x.asOf)<=end)&&a.runs.some(x=>kstAlertDay(x.asOf)>=start),'보고서 기간 내 검토 필요 · 종료일 이후 이력 사용 불가');
  for(const record of a.records){
   req(instant(record.created_at)<=instant(asOf)&&kstAlertDay(record.created_at)<=end&&(!record.published_date||record.published_date<=end),'보고서 기준 이후 원본 사용 불가');
   req(!originals.has(record.id)||canonical(originals.get(record.id))===canonical(record),'가설 간 동일 원본 충돌');
   req(!active||(active.has(record.id)&&canonical(active.get(record.id))===canonical(record)),'현재 공동 체험 원본과 불일치');
   originals.set(record.id,record);
  }
  const v=lookupContributionReference(a,{asOf});
  req(v.record&&v.review?.latest,'가설 원본·검토 미확보');
  items.push({entryId:a.entryId,title:v.record.title||v.record.body.slice(0,70),review:v.review,inPeriodCount:a.runs.filter(x=>kstAlertDay(x.asOf)>=start).length});
 }
 return {archives:structuredClone(raw),items,modelEligible:false,actualDelivery:false,synthetic:true};
}
export function assembleSharedReport({records,kind,end,start,asOf,id,version=1,selectedIds,stances={},references=[],notices=[],agenda='',overview=null,marketContext=null,contributions=null,includeDiscussion=false,...unexpected},{consent=false}={}){
 req(typeof includeDiscussion==='boolean'&&Reflect.ownKeys(unexpected).length===0,'공동 보고서 허용 필드 이외 자료 연결 금지');
 req(consent===true&&typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)&&Number.isSafeInteger(version)&&version>=1,'합성 보고서 확인 필요');
 const period=reportPeriod({kind,end,start,asOf}),clean=readSharedDemoPacket({format:SHARED_DEMO_FORMAT,records},{consent:true}),eligible=eligibleRecords(clean,asOf,end);
 const candidates=reportCandidates(clean,{kind,end,start,asOf}),allowed=new Set(candidates.map(x=>x.id));
 req(Array.isArray(selectedIds)&&selectedIds.length<=50&&new Set(selectedIds).size===selectedIds.length&&selectedIds.every(x=>allowed.has(x)),'후보 선택 오류');
 req(stances&&typeof stances==='object'&&!Array.isArray(stances)&&Object.keys(stances).every(k=>selectedIds.includes(k)&&['support','counter','uncertain'].includes(stances[k]))&&typeof agenda==='string'&&agenda.length<=2000,'토의 분류 오류');
 req(Array.isArray(references)&&references.length<=12,'전망 참고 범위');
 const refs=references.map(validateResearchReference);req(refs.every(r=>r.sample===true&&r.asOf<=end),'합성 전망 참고만 허용');
 req(Array.isArray(notices)&&notices.length<=50&&notices.every(n=>exact(n,['id','version','priority','status','publishedAt','title','body','module'])&&typeof n.title==='string'&&n.title.length<=160&&typeof n.body==='string'&&n.body.length<=2000&&/^(0[89]|1[0-4])$/.test(n.module)),'합성 알림 규격');
 const eligibleNotices=notices.filter(n=>instant(n.publishedAt)!==null&&instant(n.publishedAt)<=instant(asOf)&&kstAlertDay(n.publishedAt)<=end);
 const alerts=alertView({userId:'report-demo',now:asOf,notices:eligibleNotices}).latest;
 const by=new Map(eligible.map(r=>[r.id,r])),needed=new Set(),roots=new Set();
 function visit(r){if(needed.has(r.id))return;needed.add(r.id);r.parent_ids.forEach(x=>visit(by.get(x)));}
 for(const x of selectedIds){visit(by.get(x));demoLineage(eligible,x).rootIds.forEach(z=>roots.add(z));}
 // Capture only feedback/AI descendants of selected entries within the frozen cutoff.
 // They are context, not additional selected or independent evidence.
 if(includeDiscussion){
  const linked=new Set(selectedIds);
  for(const r of eligible)if(['feedback','ai_answer'].includes(r.entry_kind)&&r.parent_ids.some(id=>linked.has(id))){linked.add(r.id);visit(r);}
 }
 // Selection eligibility must survive exact snapshot restoration in both modes.
 // Even without expanded discussion, preserve a minimal in-period descendant
 // and its ancestry if an older selected original otherwise loses eligibility.
 // Witnesses are context only, never additional selections or independent roots.
 const snapshot=()=>eligible.filter(r=>needed.has(r.id));
 let retainedCandidates=new Set(reportCandidates(snapshot(),{kind,end,start,asOf}).map(x=>x.id));
 for(const id of selectedIds)if(!retainedCandidates.has(id)){
  const descendants=new Set([id]);
  for(const r of eligible)if(r.parent_ids.some(p=>descendants.has(p)))descendants.add(r.id);
  const found=eligible.find(r=>descendants.has(r.id)&&kstAlertDay(r.created_at)>=period.start);
  req(found,'선택 근거 보존 실패');visit(found);
  retainedCandidates=new Set(reportCandidates(snapshot(),{kind,end,start,asOf}).map(x=>x.id));
 }
 const evidence=eligible.filter(r=>needed.has(r.id));
 const overviewRef=overview===null?null:readReportOverviewReference(overview,{asOf,end,consent:true}).packet;
 const marketRef=marketContext===null?null:readReportMarketContext(marketContext,{...period,asOf,consent:true}).context;
 const contributionRef=contributions===null?null:readReportContributions(contributions,{...period,asOf,consent:true,overlapRecords:clean});
 const report={format:REPORT_FORMAT,id,version,kind,label:labels[kind],...period,asOf,selectedIds:[...selectedIds],stances:Object.fromEntries(selectedIds.map(x=>[x,stances[x]??'uncertain'])),records:evidence,references:refs,notices:alerts,agenda:agenda.trim(),rootCount:roots.size,latestMarketReview:'insufficient',missingSections:sections,actualDelivery:false,modelEligible:false,synthetic:true,...(includeDiscussion?{includeDiscussion:true}:{}),...(overviewRef?{overview:overviewRef}:{}),...(marketRef?{marketContext:marketRef}:{}),...(contributionRef?.archives.length?{contributions:contributionRef.archives}:{})};
 req(new TextEncoder().encode(JSON.stringify(report)).length<=MAX_REPORT_BYTES,'보고서 파일 크기 한도');
 return report;
}
// Rebuild exact snapshot rather than trusting derived fields on import.
export function readSharedReport(raw,{consent=false}={}){
 req(raw?.format===REPORT_FORMAT,'보고서 형식');
 const r=assembleSharedReport({records:raw.records,kind:raw.kind,end:raw.end,start:raw.start,asOf:raw.asOf,id:raw.id,version:raw.version,selectedIds:raw.selectedIds,stances:raw.stances,references:raw.references,notices:raw.notices,agenda:raw.agenda,overview:raw.overview??null,marketContext:raw.marketContext??null,contributions:raw.contributions??null,includeDiscussion:raw.includeDiscussion??false},{consent});
 req(JSON.stringify(r)===JSON.stringify(raw),'보고서 내용 또는 버전 불일치');return r;
}
export function appendReportVersion(archive,raw){
 const r=readSharedReport(raw,{consent:true});req(Array.isArray(archive)&&archive.length<100,'보관 한도');
 const same=archive.filter(x=>x.id===r.id),prior=same.at(-1);
 req(prior?r.version===prior.version+1&&r.kind===prior.kind&&r.start===prior.start&&r.end===prior.end&&instant(r.asOf)>=instant(prior.asOf):r.version===1,'보고서 버전 또는 기간 충돌');
 return [...archive,structuredClone(r)];
}
export function searchSharedReports(archive,{kind='',from='',to='',query=''}={}){
 req((!kind||kinds.includes(kind))&&(!from||isoDay(from))&&(!to||isoDay(to))&&(!from||!to||from<=to)&&typeof query==='string'&&query.length<=200,'조회 조건 오류');
 const q=query.trim().toLowerCase();
 return archive.filter(r=>(!kind||r.kind===kind)&&(!from||r.end>=from)&&(!to||r.start<=to)&&(!q||[r.label,r.agenda,...r.records.map(x=>x.title+' '+x.body)].join(' ').toLowerCase().includes(q))).sort((a,b)=>instant(b.asOf)-instant(a.asOf)||b.version-a.version);
}

// Build a screen-only index from the same verified snapshot. No separate storage or ranking.
export function readDailyHeadlines(raw,{consent=false}={}){
 const report=readSharedReport(raw,{consent});
 req(report.kind==='daily','일간 보고서 필요');
 const by=new Map(report.records.map(x=>[x.id,x]));
 const items=report.selectedIds.map((id,index)=>{
  const row=by.get(id),day=kstAlertDay(row.created_at);
  const type=day<report.end?'earlier':row.parent_ids.length?'followup':'original';
  return {id,index,type,day,published:row.published_date,title:row.title||row.body.slice(0,70)};
 });
 return {report,items,latest:latestReportReferences(report)};
}

// Expects a validated report snapshot. Retain conflicts until a later observation.
export function latestReportReferences(report){
 const groups=new Map();
 for(const ref of report.references){
  const key=JSON.stringify([ref.ticker,ref.horizon,ref.model]);
  const prev=groups.get(key);
  if(!prev||prev.asOf<ref.asOf)groups.set(key,{...ref,conflict:false});
  else if(prev.asOf===ref.asOf&&(prev.historicalMedianPct!==ref.historicalMedianPct||prev.matchCount!==ref.matchCount))prev.conflict=true;
 }
 return [...groups.values()].map(x=>x.conflict?{...x,historicalMedianPct:null,matchCount:null}:x);
}
