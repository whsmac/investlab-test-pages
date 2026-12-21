// Local retrospective event context. No data availability, causality or forecast claim.
import {validateArchive,fingerprint} from './briefing-review-archive.mjs';
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.slice().sort().join('|');
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const DAY=86400000,RESEARCH_START='2000-01-01',fmt=n=>new Date(n).toISOString().slice(0,10),day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&fmt(Date.parse(x))===x;
const kst=t=>fmt(Date.parse(t)+9*3600000),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const kinds={decline:['decline'],surge:['surge'],weekly:['weekly_below','weekly_above']},prefix={decline:'DD-',surge:'UP-',weekly:'MA-'};
const flags=['calendar_verified','first_available_verified','backtest_eligible','actual_alerts_enabled'];
export const MAX_EVENT_FILE=2_000_000,MAX_MACRO_FILE=16_000_000;
export function validateAnchors(p){
 req(exact(p,['format','ticker','mode','source','calendar','data_as_of','first_observation','last_observation','observation_count','events',...flags])&&p.format==='INVESTLAB_EVENT_ANCHORS_V1','변곡점 파일 형식 오류');
 req(['NDX','SPX'].includes(p.ticker)&&Object.hasOwn(kinds,p.mode)&&p.source==='Yahoo Finance unofficial chart endpoint'&&p.calendar==='XNYS exchange_calendars 4.11.1 (US session proxy)'&&flags.every(k=>p[k]===false),'변곡점 범위 또는 검증상태 오류');
 req([p.first_observation,p.last_observation,p.data_as_of].every(day)&&p.first_observation>='1990-01-01'&&p.first_observation<=p.last_observation&&p.last_observation<=p.data_as_of,'관측 범위 오류');
 req(Number.isInteger(p.observation_count)&&p.observation_count>=100&&p.observation_count<=12000&&p.observation_count<=(Date.parse(p.last_observation)-Date.parse(p.first_observation))/DAY+1&&Array.isArray(p.events)&&p.events.length<=p.observation_count,'관측 수 오류');
 let prev='';for(const e of p.events){req(exact(e,['id','observation_date','context_cutoff_date','kind'])&&kinds[p.mode].includes(e.kind)&&day(e.observation_date)&&day(e.context_cutoff_date)&&p.first_observation<=e.observation_date&&e.observation_date<=e.context_cutoff_date&&e.context_cutoff_date<=p.last_observation&&e.observation_date>prev&&e.id===prefix[p.mode]+e.observation_date&&(p.mode==='weekly'?e.context_cutoff_date>e.observation_date:e.context_cutoff_date===e.observation_date),'변곡점 날짜/순서 오류');prev=e.observation_date;}
 return p;
}
// Keep source packets intact for archive/hash checks; only expose approved research candidates.
export function researchEventChoices(packet){
 return validateAnchors(packet).events.filter(e=>e.observation_date>=RESEARCH_START).map(e=>({...e}));
}
const key=e=>e.id+'|'+e.version;
export async function eventClaims(packet,eventId,archive,records,{days=30,basis='published'}={}){
 const p=validateAnchors(packet),event=p.events.find(e=>e.id===eventId);
 req(event&&[7,30,90].includes(days)&&['published','registered'].includes(basis),'사례 선택 오류');
 req(event.observation_date>=RESEARCH_START,'2000년 이전 사건은 연구 대상 제외');
 const cutoff=event.context_cutoff_date,requestedStart=fmt(Date.parse(cutoff)-days*DAY),start=requestedStart<RESEARCH_START?RESEARCH_START:requestedStart;
 const batches=await validateArchive(archive,records),groups=new Map(),undated=new Set(),outside=new Set(),sameDay=new Set();
 for(const b of batches)for(const {entry:e,annotation:a} of b.rows){
  // Untagged broad claims are allowed but identified separately. Explicit other tickers excluded.
  if(e.tickers.length&&!e.tickers.includes(p.ticker))continue;
  const k=key(e),date=basis==='published'?e.publishedDate:e.registeredDate;
  if([e.publishedDate,e.observedDate,e.registeredDate].some(d=>d&&d<RESEARCH_START)){outside.add(k);continue;}
  if(!date){undated.add(k);continue;}
  if(date===cutoff){sameDay.add(k);continue;}
  if(date<start||date>=cutoff){outside.add(k);continue;}
  let row=groups.get(k);if(!row){row={key:k,title:e.title,topic:e.topic,tickers:e.tickers,date,publishedDate:e.publishedDate,registeredDate:e.registeredDate,daysBefore:Math.round((Date.parse(cutoff)-Date.parse(date))/DAY),labels:new Map(),broadScope:!e.tickers.length};groups.set(k,row);}
  const reviewDate=kst(b.batch.reviewedAt);
  // Strict day-level comparison, not trusted first availability. Later scope/registration/review
  // is retrospective even if the claimed publication was before the event.
  const before=d=>!!e.publishedDate&&e.publishedDate<d&&e.registeredDate<d&&reviewDate<d&&b.report.end<d&&(!e.observedDate||e.observedDate<d);
  const timing=before(cutoff)?'prior_dates_candidate':'retrospective_or_unknown';
  const observationTiming=before(event.observation_date)?'before_observation_candidate':timing==='prior_dates_candidate'?'observation_to_confirmation_context':'retrospective_or_unknown';
  const label={signal:a.signal,claim:a.claim,direction:a.direction,reviewDate,reviewScopeEnd:b.report.end,timing,observationTiming};
  row.labels.set(JSON.stringify(label),label);
 }
 const rows=[...groups.values()].map(r=>({...r,labels:[...r.labels.values()]})).sort((a,b)=>a.date.localeCompare(b.date)||a.key.localeCompare(b.key));
 return {format:'INVESTLAB_EVENT_CLAIMS_V1',ticker:p.ticker,event,start,cutoff,days,basis,rows,observationDateCandidateVersions:rows.filter(r=>r.labels.some(l=>l.observationTiming==='before_observation_candidate')).length,observationToConfirmationVersions:rows.filter(r=>r.labels.some(l=>l.observationTiming==='observation_to_confirmation_context')).length,priorDateCandidateVersions:rows.filter(r=>r.labels.some(l=>l.timing==='prior_dates_candidate')).length,retrospectiveOrUnknownVersions:rows.filter(r=>r.labels.some(l=>l.timing==='retrospective_or_unknown')).length,undatedVersions:undated.size,outsideVersions:outside.size,sameDayExcludedVersions:sameDay.size,firstAvailableVerified:false,independentSourcesVerified:false,backtestEligible:false,actualAlertsEnabled:false,riskScore:null};
}
const contextFlags=['first_available_verified','backtest_eligible','actual_alerts_enabled'];
const zeroFlags=['actual_evaluated_windows','database_writes','requests'];
const obsFields=['series','period_end','document_date','value','unit','edition_date','source','date_basis','evidence_hash','first_available_verified','publication_time_verified','backtest_eligible'];
function validateObservation(o,series,cutoff){
 req(exact(o,obsFields)&&o.series===series&&[o.period_end,o.document_date,o.edition_date].every(day)&&o.period_end<o.document_date&&o.document_date<cutoff&&o.edition_date<=o.document_date&&['first_available_verified','publication_time_verified','backtest_eligible'].every(k=>o[k]===false)&&hex(o.evidence_hash),'거시자료 날짜 또는 출처 검증상태 오류');
 req(typeof o.value==='string'&&o.value.length<=80&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(o.value)&&Number.isFinite(Number(o.value))&&['percent','net_percent','USD_billions_SAAR','USD_billions'].includes(o.unit),'거시자료 값/단위 오류');
 req(typeof o.source==='string'&&o.source.length<=2048&&o.source.startsWith('https://')&&typeof o.date_basis==='string'&&o.date_basis.length<=160,'거시자료 출처 오류');
}
export async function validateMacroBatch(m,packet){
 const p=validateAnchors(packet);
 req(exact(m,['format','ticker','mode','packet_hash','event_count','events','risk_score',...contextFlags,...zeroFlags])&&m.format==='INVESTLAB_EVENT_CONTEXT_BATCH_V1'&&m.ticker===p.ticker&&m.mode===p.mode&&m.packet_hash===await fingerprint(p)&&m.event_count===p.events.length&&Array.isArray(m.events)&&m.events.length===p.events.length&&contextFlags.every(k=>m[k]===false)&&zeroFlags.every(k=>m[k]===0)&&m.risk_score===null,'거시자료와 변곡점 파일 불일치');
 for(let i=0;i<m.events.length;i++){
  const row=m.events[i],e=p.events[i],c=row?.context;
  req(exact(row,['event','context'])&&exact(row.event,['id','observation_date','context_cutoff_date','kind'])&&Object.keys(e).every(k=>e[k]===row.event[k]),'거시자료 사례 불일치');
  req(exact(c,['format','event_date','same_day_excluded','mode','risk_score','series',...contextFlags,...zeroFlags])&&c.format==='INVESTLAB_EVENT_MACRO_CONTEXT_V1'&&c.event_date===e.context_cutoff_date&&c.same_day_excluded===true&&c.mode==='dated_document_descriptive_not_point_in_time'&&c.risk_score===null&&contextFlags.every(k=>c[k]===false)&&zeroFlags.every(k=>c[k]===0)&&c.series&&typeof c.series==='object'&&!Array.isArray(c.series)&&Object.keys(c.series).length<=32,'거시자료 기준일/검증상태 오류');
  for(const [s,v] of Object.entries(c.series)){
   req(/^[A-Z][A-Z0-9_]{1,100}$/.test(s)&&v?.model_input===null,'거시자료 모델 입력 금지');
   if(v.status==='no_prior_document'){req(exact(v,['status','observation','model_input'])&&v.observation===null,'누락 상태 오류');continue;}
   if(v.status==='conflicting_documents'){req(exact(v,['status','observation','model_input','evidence'])&&v.observation===null&&Array.isArray(v.evidence)&&v.evidence.length>=2&&v.evidence.length<=100,'충돌 상태 오류');for(const o of v.evidence)validateObservation(o,s,c.event_date);continue;}
   req(v.status==='dated_document_context_only'&&exact(v,['status','observation','model_input','document_age_days','observation_age_days']),'거시자료 상태 오류');validateObservation(v.observation,s,c.event_date);
   req(v.document_age_days===(Date.parse(c.event_date)-Date.parse(v.observation.document_date))/DAY&&v.observation_age_days===(Date.parse(c.event_date)-Date.parse(v.observation.period_end))/DAY,'거시자료 경과일 오류');
  }
 }
 return m;
}

// Project a validated context for display only; do not change the original packet/hash.
export function researchMacroSeries(context){
 const before=o=>[o.period_end,o.document_date,o.edition_date].some(d=>d<RESEARCH_START);
 return Object.fromEntries(Object.entries(context.series).map(([s,v])=>{
  const excluded=v.observation?before(v.observation):v.status==='conflicting_documents'&&v.evidence.every(before);
  return [s,excluded?{status:'outside_research_period',observation:null,model_input:null}:structuredClone(v)];
 }));
}

// Confirmation-cutoff input can omit earlier editions. Never infer an observation-date
// snapshot or replace a later document with a fabricated prior one.
export function researchMacroObservationTiming(context,event){
 req(event&&day(event.observation_date)&&event.observation_date>=RESEARCH_START&&event.observation_date<=context.event_date&&event.context_cutoff_date===context.event_date,'거시자료 관측일/확인일 불일치');
 return Object.fromEntries(Object.entries(researchMacroSeries(context)).map(([s,v])=>[s,{...v,observationTiming:!v.observation?'unavailable_or_ambiguous':v.observation.document_date<event.observation_date?'before_observation_candidate':'observation_to_confirmation_context',firstAvailableVerified:false}]));
}
