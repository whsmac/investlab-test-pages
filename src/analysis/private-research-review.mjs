// Private knowledge-draft review records: declared context only, no automatic fact/model claims.
import {saveDraft,latestDrafts} from './knowledge-drafts.mjs';
const PREFIX='INVESTLAB_PRIVATE_REVIEW_V1:';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const str=(v,max)=>{req(typeof v==='string'&&v.trim().length>0&&v.length<=max,'검토 근거 입력 확인');return v.trim();};
export const reviewStages=Object.freeze({
 unconfirmed:'미확인 · 관찰 및 연구',partial:'일부 확인 · 참고정보',confirmed:'사실 확인 선언 · 위험 근거 검토',
 refuted:'반증 또는 오류 · 기존 해석 재검토'
});
const levels=['unknown','low','medium','high'];
const ref=r=>({id:r.id,version:r.version});
const key=r=>r.id+':'+r.version;
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const goodRef=r=>exact(r,['id','version'])&&typeof r.id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(r.id)&&Number.isInteger(r.version)&&r.version>0;
const marked=r=>r?.kind==='research_note'&&r.evidence?.startsWith(PREFIX);
function source(records,r){req(goodRef(r),'자료 식별 오류');const v=records.find(x=>x.id===r.id&&x.version===r.version&&!marked(x)&&x.visibility==='private_tab'&&x.reviewStatus==='unverified'&&x.modelEligible===false);req(v,'원본 버전 없음');return v;}
function normalize(records,p){
 req(p&&['priority','contrast'].includes(p.kind)&&Array.isArray(p.refs),'검토 종류 오류');
 if(p.kind==='priority'){
  const fields=['kind','refs','quality','impact','reason'];
  const legacy=exact(p,fields);
  req((legacy||exact(p,[...fields,'stage','qualityReason']))&&p.refs.length===1&&levels.includes(p.quality)&&levels.includes(p.impact),'우선 검토 입력 오류');
  const result={kind:p.kind,refs:p.refs.map(r=>ref(source(records,r))),quality:p.quality,impact:p.impact,reason:str(p.reason,450)};
  if(legacy)return result;
  req(typeof p.stage==='string'&&Object.hasOwn(reviewStages,p.stage),'검증 단계 확인');
  return {...result,stage:p.stage,qualityReason:str(p.qualityReason,450)};
 }
 req(exact(p,['kind','refs','subject','difference','conclusion','reason'])&&p.refs.length===2&&p.refs.every(goodRef)&&p.refs[0].id!==p.refs[1].id,'두 개의 독립 등록 자료 선택 필요');
 return {kind:p.kind,refs:p.refs.map(r=>ref(source(records,r))).sort((a,b)=>key(a).localeCompare(key(b))),subject:str(p.subject,150),difference:str(p.difference,350),conclusion:str(p.conclusion,350),reason:str(p.reason,350)};
}
const group=p=>p.kind+'|'+p.refs.map(key).join('|');
const priority=p=>p.kind==='priority'&&p.stage!=='refuted'&&p.impact==='high'&&['low','unknown'].includes(p.quality);
const body=p=>p.kind==='priority'?'검토자 선언 · '+(priority(p)?'미확인 고영향 우선 사실검토':'일반 검토 / 영향 미확인')+'\n출처 신뢰: '+p.quality+' · 조건부 영향: '+p.impact+(p.stage?'\n검증 단계 선언: '+reviewStages[p.stage]+'\n신뢰 판단 근거: '+p.qualityReason+'\n조건부 영향 근거: ':'\n근거: ')+p.reason+'\n사실·출처·가용시점·시장 영향 검증 전 · 실제 모델 및 경보 없음.':'검토자 선언 · 상반 자료 재검토 (실제 상충 자동 판정 아님)\n대상: '+p.subject+'\n차이/반론: '+p.difference+'\n현재 결론: '+p.conclusion+'\n변경/재검토 이유: '+p.reason+'\n독립 검증·결론 승인·모델 반영 없음.';
function read(records,r){
 if(!marked(r))return null;
 try{const p=normalize(records,JSON.parse(r.evidence.slice(PREFIX.length)));if(JSON.stringify(p)!==r.evidence.slice(PREFIX.length)||r.body!==body(p)||r.related?.id!==p.refs[0].id||r.related?.version!==p.refs[0].version||r.visibility!=='private_tab'||r.reviewStatus!=='unverified'||r.modelEligible!==false)return null;return {...p,id:r.id,version:r.version,createdAt:r.createdAt,priority:priority(p),modelEligible:false,alertEligible:false};}catch{return null;}
}
export function privateReviewList(records){
 req(Array.isArray(records)&&records.length<=100,'비공개 자료 한도');
 const latest=new Map(latestDrafts(records).map(x=>[x.id,x.version])),rows=records.map(r=>read(records,r)).filter(Boolean);
 const groups=new Map();for(const r of rows){const k=group(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 return [...groups.values()].map(history=>{history.sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.version-b.version);const current=history.at(-1);return {...current,stale:current.refs.some(r=>latest.get(r.id)!==r.version),reviewModified:latest.get(current.id)!==current.version,history};}).sort((a,b)=>Number(b.priority&&!b.stale&&!b.reviewModified)-Number(a.priority&&!a.stale&&!a.reviewModified)||b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
}
export function savePrivateReview(records,input,{id,now}={}){
 const p=normalize(records,input),prev=privateReviewList(records).find(r=>group(r)===group(p));
 req(!prev?.reviewModified,'기존 검토 기록이 일반 편집에서 변경되었습니다. 원본 버전 확인 필요');
 const sources=p.refs.map(r=>source(records,r)),first=sources[0];
 req(sources.every(r=>r.createdAt<=now),'검토보다 늦은 원본');
 req(!(p.kind==='priority'&&prev?.stage&&!p.stage),'기존 분리 평가의 검증 단계와 근거를 입력하세요');
 const draft={kind:'research_note',topic:first.topic,tickers:[...new Set(sources.flatMap(r=>r.tickers))],title:(p.kind==='priority'?'검토순서: ':'상반 자료: ')+(p.kind==='priority'?first.title.slice(0,145):p.subject.slice(0,145)),body:body(p),sourceUrl:'',author:'',publishedDate:'',observedDate:'',expiresDate:'',evidence:PREFIX+JSON.stringify(p),counterargument:''};
 return saveDraft(records,draft,{id:prev?.id??id,now,revisionOf:prev?.id??null,related:{id:first.id,version:first.version,requestId:id}});
}
export function privateReviewSources(records){return records.filter(r=>!marked(r)).map(r=>({ref:ref(r),title:r.title,body:r.body,version:r.version}));}

// Discover explicitly linked counterarguments only. No NLP, source independence or truth inference.
export function privateCounterargumentCandidates(records){
 req(Array.isArray(records)&&records.length<=100,'비공개 자료 한도');
 const latest=latestDrafts(records),latestById=new Map(latest.map(r=>[r.id,r.version]));
 const reviews=privateReviewList(records).filter(r=>r.kind==='contrast');
 const result=[];
 for(const reply of latest){
  if(reply.kind!=='ai_response'||typeof reply.counterargument!=='string'||!reply.counterargument.trim()||
     reply.visibility!=='private_tab'||reply.reviewStatus!=='unverified'||reply.modelEligible!==false||
     !exact(reply.related,['id','version','requestId'])||reply.related.id===reply.id||
     typeof reply.related.requestId!=='string'||!reply.related.requestId)continue;
  const parentRef={id:reply.related.id,version:reply.related.version};
  let parent;try{parent=source(records,parentRef);}catch{continue;}
  if(parent.createdAt>reply.createdAt)continue;
  const refs=[ref(parent),ref(reply)];
  const k=group({kind:'contrast',refs:[...refs].sort((a,b)=>key(a).localeCompare(key(b)))});
  const review=reviews.find(r=>group(r)===k);
  result.push({refs,parentTitle:parent.title,replyTitle:reply.title,counterargument:reply.counterargument,
    stale:latestById.get(parent.id)!==parent.version,
    reviewRecorded:!!review&&!review.stale&&!review.reviewModified,
    classification:'explicit-linked-counterargument-candidate',independentSourceVerified:false,
    semanticConflictVerified:false,modelEligible:false,alertEligible:false});
 }
 return result;
}

// Only compare adjacent reviews of the same exact source versions and claim.
// A change of hypothesis must not be counted as a reversal of the old one.
export function reviewChanges(row){
 return row.history.slice(1).map((next,i)=>{
  const prev=row.history[i];
  const pair={before:prev.version,after:next.version};
  if(prev.id!==next.id||next.version!==prev.version+1)return {...pair,status:'gap'};
  if(next.kind==='priority'){
   return {...pair,status:'rating',fields:['quality','impact','stage','qualityReason','reason'].filter(k=>prev[k]!==next[k])};
  }
  if(prev.subject!==next.subject)return {...pair,status:'different-subject'};
  return {...pair,status:prev.conclusion===next.conclusion?'retained':'changed',
   from:prev.conclusion,to:next.conclusion,reason:next.reason};
 });
}
