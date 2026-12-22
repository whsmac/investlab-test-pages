// Local declared forecast references: snapshots preserve original content, not authenticated timestamps.
import {reviewNotebook,NOTEBOOK_FORMAT} from './phase2-event-notebook.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {LONG_HORIZONS,SCENARIOS} from './phase2-long-scenarios.mjs';
export const FORECAST_REF_FORMAT='INVESTLAB_FORECAST_REFERENCES_LOCAL_V1';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&instant(s+'T00:00:00Z')!==null;
const token=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,160}$/.test(s);
const note=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=1000;
const clone=x=>JSON.parse(JSON.stringify(x));
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const dispositions=['used','not-used'],impacts=['upward','downward','mixed','uncertainty','none'];
function validateContext(c,asOf){
 req(exact(c,['id','ticker','baseDate','months','cutoff','indexAssumptions'])&&token(c.id)&&['NDX','SPX'].includes(c.ticker)&&day(c.baseDate)&&LONG_HORIZONS.includes(c.months)&&instant(c.cutoff)!==null&&instant(c.cutoff)<=instant(asOf)&&new Date(instant(c.cutoff)).toISOString().slice(0,10)===c.baseDate,'전망 식별/기준일/UTC 기준시각 오류');
 req(exact(c.indexAssumptions,SCENARIOS)&&Object.values(c.indexAssumptions).every(n=>Number.isFinite(n)&&n>=-100&&n<=10000)&&c.indexAssumptions.optimistic>=c.indexAssumptions.base&&c.indexAssumptions.base>=c.indexAssumptions.pessimistic,'지수 전망 가정 오류');
}
function choiceOK(c){return exact(c,['researchId','version','disposition','impact','reason'])&&token(c.researchId)&&Number.isInteger(c.version)&&c.version>=1&&dispositions.includes(c.disposition)&&impacts.includes(c.impact)&&note(c.reason)&&(c.disposition==='used'||c.impact==='none');}
function evidenceSummary(evidence,cutoff){
 const known=evidence.filter(e=>instant(e.availableAt)!==null&&instant(e.availableAt)<=instant(cutoff));
 return {total:evidence.length,unknown:evidence.length-known.length,
  supports:known.filter(x=>x.stance==='supports').length,
  contradicts:known.filter(x=>x.stance==='contradicts').length,
  context:known.filter(x=>x.stance==='context').length,
  domains:[...new Set(known.map(x=>x.domainId))].sort(),canUse:known.length>0&&known.length===evidence.length};
}

// Same temporal boundary as capture. Never return future titles, note text or attachment payloads.
export function forecastResearchCandidates(scenario,cutoff,notebook,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null,'이용조건 확인');
 validateContext({...scenario,id:'preview',cutoff},asOf);
 const snapshot={format:notebook.format,entries:notebook.entries.filter(e=>instant(e.recordedAt)!==null&&instant(e.recordedAt)<=instant(cutoff))};
 const {records}=reviewNotebook(snapshot,{consent,asOf:cutoff});
 return records.filter(r=>r.event.ticker===scenario.ticker).map(r=>{
  const evidence=[];
  const versions=r.versions.map(v=>{
   evidence.push(...v.evidence);
   return {version:v.version,recordedAt:v.recordedAt,summary:evidenceSummary(evidence,cutoff)};
  });
  return {id:r.id,title:r.title,date:r.event.date,versions};
 });
}
export function captureForecastReferences(context,choices,notebook,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null,'이용조건 확인');validateContext(context,asOf);reviewNotebook(notebook,{consent,asOf});
 req(Array.isArray(choices)&&choices.length>=1&&choices.length<=20&&choices.every(choiceOK)&&new Set(choices.map(c=>c.researchId)).size===choices.length,'고유 연구 선택 및 판단근거 1~20개 필요');
 // Keep the complete prefix through cutoff: dependencies of reciprocal links remain reproducible.
 const prefix=notebook.entries.filter(e=>instant(e.recordedAt)<=instant(context.cutoff));
 const snapshot={format:NOTEBOOK_FORMAT,entries:clone(prefix)};
 const v=reviewNotebook(snapshot,{consent,asOf:context.cutoff});
 for(const c of choices){const r=v.records.find(x=>x.id===c.researchId);req(r&&r.event.ticker===context.ticker&&r.versions.length>=c.version,'기준시각 당시 동일 지수 연구 버전 미확보');const evidence=r.versions.slice(0,c.version).flatMap(x=>x.evidence);if(c.disposition==='used')req(evidenceSummary(evidence,context.cutoff).canUse,'활용 근거 가용시각 미확인 또는 근거 없음');}
 return {format:FORECAST_REF_FORMAT,context:clone(context),choices:clone(choices),snapshot};
}
// Exact repeated declared source claim across used records. This is a review signal only;
// no semantic risk-factor identity, numerical weight, model, or source validation.
const claimKey=e=>JSON.stringify([e.sourceUrl,e.sourceVersion,e.claim]);
function reusedForecastClaims(choices,records){
 const groups=new Map();
 for(const c of choices.filter(x=>x.disposition==='used')){
  const record=records.find(r=>r.id===c.researchId);
  for(const v of record.versions.slice(0,c.version))for(const e of v.evidence){
   const key=claimKey(e);
   const g=groups.get(key)??{sourceUrl:e.sourceUrl,sourceVersion:e.sourceVersion,claim:e.claim,occurrences:[]};
   g.occurrences.push({researchId:c.researchId,version:v.version,evidenceId:e.id,domainId:e.domainId,stance:e.stance,impact:c.impact});
   groups.set(key,g);
  }
 }
 return [...groups.values()].filter(g=>new Set(g.occurrences.map(o=>o.researchId)).size>1).map(g=>({...g,conflictingStance:new Set(g.occurrences.map(o=>o.stance)).size>1,conflictingImpact:new Set(g.occurrences.map(o=>o.impact)).size>1}));
}
// Detect newly registered research outside the original selection, not a change to an actual forecast.
// A declared exact link or shared domain is a review candidate, not semantic or causal verification.
function newResearchReview(p,before,after,rows,usedClaims){
 const empty={candidates:[],unassessedCount:0,prefixConflictCount:0};
 if(!after)return empty;
 const cutoff=instant(p.context.cutoff),selected=new Set(p.choices.map(x=>x.researchId)),old=new Map(before.records.map(r=>[r.id,r])),domains=new Set();
 const domainIds=v=>[...v.evidence.map(e=>e.domainId),...(v.noteRef?.domainId?[v.noteRef.domainId]:[]),...(v.processRef?.packet?.evidence??[]).map(e=>e.domainId)];
 for(const c of p.choices)for(const v of old.get(c.researchId).versions.slice(0,c.version))for(const d of domainIds(v))domains.add(d);
 const comparable=new Set(rows.filter(x=>x.comparisonAvailable).map(x=>x.researchId));
 const linkedBySelection=new Set(after.records.filter(r=>comparable.has(r.id)).flatMap(r=>r.versions.filter(v=>instant(v.recordedAt)>cutoff&&v.relatedId!==null).map(v=>v.relatedId)));
 const candidates=[];let unassessedCount=0,prefixConflictCount=0;
 for(const r of after.records){
  if(selected.has(r.id)||r.event.ticker!==p.context.ticker)continue;
  const late=r.versions.filter(v=>instant(v.recordedAt)>cutoff),prior=r.versions.filter(v=>instant(v.recordedAt)<=cutoff),original=old.get(r.id);
  const explicitNewLink=linkedBySelection.has(r.id)||late.some(v=>v.relatedId!==null&&comparable.has(v.relatedId));
  if(!late.length&&!explicitNewLink)continue;
  if(canonical(prior)!==canonical(original?.versions??[])){prefixConflictCount++;continue;}
  const shared=[...new Set(late.flatMap(domainIds).filter(d=>domains.has(d)))].sort();
  const linked=explicitNewLink||r.relatedIds.some(id=>comparable.has(id));
  if(!linked&&!shared.length){unassessedCount++;continue;}
  candidates.push({researchId:r.id,version:r.versions.length,eventDate:r.event.date,newRecord:!original,addedVersions:late.map(v=>v.version),linked,sharedDomains:shared,reusedEvidence:late.flatMap(v=>v.evidence).filter(e=>usedClaims.has(claimKey(e))).length,addedEvidence:late.flatMap(v=>v.evidence).length,newCounterEvidence:late.flatMap(v=>v.evidence).filter(e=>e.stance==='contradicts').length,unknownAvailability:late.flatMap(v=>v.evidence).filter(e=>e.availableAt===null).length});
 }
 return {candidates,unassessedCount,prefixConflictCount};
}
export function reviewForecastReferences(p,notebook,{consent=false,asOf}={}){
 req(consent===true&&exact(p,['format','context','choices','snapshot'])&&p.format===FORECAST_REF_FORMAT,'전망 참조 형식 오류');
 const captured=captureForecastReferences(p.context,p.choices,p.snapshot,{consent,asOf});
 req(canonical(captured)===canonical(p),'기준시각 이후 연구 또는 스냅샷 형식 불일치');
 const before=reviewNotebook(p.snapshot,{consent,asOf:p.context.cutoff}),after=notebook?reviewNotebook(notebook,{consent,asOf}):null;
 const usedClaims=new Set();
 for(const c of p.choices.filter(c=>c.disposition==='used')){
  const selected=before.records.find(r=>r.id===c.researchId).versions.slice(0,c.version);
  for(const v of selected)for(const e of v.evidence)usedClaims.add(claimKey(e));
 }
 const rows=p.choices.map(c=>{const b=before.records.find(x=>x.id===c.researchId),a=after?.records.find(x=>x.id===c.researchId),versions=b.versions.slice(0,c.version),evidence=versions.flatMap(x=>x.evidence);
 let status='not-compared',firstMismatchVersion=null,firstMissingVersion=null;
 const unselected=b.versions.slice(c.version).flatMap(v=>v.evidence);
 let addedEvidence=null,newCounterEvidence=null,reusedEvidence=null;
 // Compare the entire saved prefix, including available but unselected revisions.
 if(after){
  const current=a?.versions??[];
  const gap=b.versions.findIndex((v,i)=>!current[i]||canonical(current[i])!==canonical(v));
  if(gap>=0){
   if(current[gap]){status='changed-prefix';firstMismatchVersion=gap+1;}
   else{status='missing';firstMissingVersion=gap+1;}
  }else if(current.slice(b.versions.length).some(v=>instant(v.recordedAt)<=instant(p.context.cutoff))){
   status='changed-prefix';firstMismatchVersion=b.versions.length+1;
  }else{
   status=current.length>b.versions.length?'review-needed':'same';
   const add=current.slice(b.versions.length).flatMap(x=>x.evidence);
   reusedEvidence=add.filter(e=>usedClaims.has(claimKey(e))).length;
   addedEvidence=add.length;
   newCounterEvidence=add.filter(x=>x.stance==='contradicts').length;
  }
 }
 return {...c,title:b.title,event:clone(b.event),recordedAt:versions.at(-1).recordedAt,evidenceCount:evidence.length,atCapture:evidenceSummary(evidence,p.context.cutoff),savedVersion:b.versions.length,unselectedAtCutoff:evidenceSummary(unselected,p.context.cutoff),reusedEvidence,latestVersion:a?.versions.length??null,status,firstMismatchVersion,firstMissingVersion,comparisonAvailable:addedEvidence!==null,addedEvidence,newCounterEvidence};});
 const repeatedClaims=reusedForecastClaims(p.choices,before.records),newResearch=newResearchReview(p,before,after,rows,usedClaims);
 return {context:clone(p.context),rows,repeatedClaims,newResearch,reviewNeeded:repeatedClaims.length>0||newResearch.candidates.length>0||newResearch.prefixConflictCount>0||rows.some(r=>['review-needed','changed-prefix','missing'].includes(r.status)),sourceVerified:false,immutableArchive:false,actualForecast:false,modelEligible:false,sharedPublished:false};
}
// Metadata-free prompts intentionally accept no notebook or portfolio values.
export function discussionChecklist(){return ['어떤 시장 사건과 연구가설을 검토했는가?','지지 근거와 반대 근거의 출처 및 가용시각은 확인했는가?','과거 대조 사례와 현재 시장의 차이는 무엇인가?','기존 전망의 유지·수정·보류를 판단할 근거는?','다음 월간·분기 토의에서 재검토할 사항은?'];}

// Case-specific local discussion preparation; no automatic publication or transmission.
export function prepareDiscussion(p,notebook,{consent=false,asOf,period}={}){
 req(['monthly','quarterly'].includes(period),'토의 기간 선택 필요');
 const r=reviewForecastReferences(p,notebook,{consent,asOf});
 return {period,ticker:r.context.ticker,baseDate:r.context.baseDate,items:r.rows.map(x=>({researchId:x.researchId,version:x.version,eventDate:x.event.date,disposition:x.disposition,impact:x.impact,status:x.status,question:x.status==='review-needed'?'새 근거와 반대 근거가 기존 판단을 변경하는가?':x.status==='changed-prefix'||x.status==='missing'?'원래 버전 및 근거의 정합성을 먼저 확인했는가?':x.status==='not-compared'?'최신 연구기록을 확보했는가?':'현재 시장과 비교한 기존 판단의 유지 근거는 무엇인가?'})),newResearch:r.newResearch.candidates.map(x=>({researchId:x.researchId,version:x.version,eventDate:x.eventDate,linked:x.linked,sharedDomains:x.sharedDomains,question:'새 연구 근거의 가용성과 기존 전망 관련성을 검토했는가?'})),questions:discussionChecklist(),localOnly:true,sharedPublished:false};
}
