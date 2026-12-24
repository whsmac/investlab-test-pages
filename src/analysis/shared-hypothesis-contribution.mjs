// Declared paired forecast comparison. Synthetic/local only; not proof of incremental causality.
import {readForecastCase,makeForecastCase} from './forecast-knowledge-case.mjs';
import {readForecastReview} from './phase2-forecast-review.mjs';
import {readSharedDemoPacket,eligibleSharedDemoRecords} from './shared-knowledge-lookup.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const id=v=>typeof v==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const span=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const eqTime=(a,b)=>instant(a)===instant(b);
export const HYPOTHESIS_CONTRIBUTION_FORMAT='INVESTLAB_HYPOTHESIS_CONTRIBUTION_LOCAL_V1';
export function reviewHypothesisContribution(packet,{consent=false,asOf,entryId}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&exact(packet,['format','researchPacket','hypothesisId','plan','baseline','augmented','windows'])&&packet.format===HYPOTHESIS_CONTRIBUTION_FORMAT,'합성 기여도 자료 및 동의 필요');
 req(new TextEncoder().encode(JSON.stringify(packet)).length<=2000000,'자료 용량 초과');
 const records=readSharedDemoPacket(packet.researchPacket,{consent:true}),entry=records.find(x=>x.id===packet.hypothesisId);
 req(entry?.entry_kind==='derived'&&(!entryId||entryId===entry.id),'선택 파생 연구와 자료 일치 필요');
 const p=packet.plan;
 req(exact(p,['ticker','mode','recordedAt','from','to','horizonDays','minCases'])&&['NDX','SPX'].includes(p.ticker)&&(entry.ticker===null||entry.ticker===p.ticker)&&['declared-issued','historical-simulation'].includes(p.mode)&&instant(p.recordedAt)!==null&&instant(p.recordedAt)<=now&&day(p.from)&&day(p.to)&&p.from<=p.to&&Number.isInteger(p.horizonDays)&&p.horizonDays>=1&&p.horizonDays<=3660&&Number.isInteger(p.minCases)&&p.minCases>=2&&p.minCases<=100,'비교 계획 오류');
 req(eligibleSharedDemoRecords(records,{asOf:p.recordedAt}).some(r=>r.id===entry.id),'계획 시점 연구 원본 미확보');
 const model=m=>exact(m,['id','version','parametersHash','recipeHash','trainingDataHash','trainingAvailableThrough','features'])&&id(m.id)&&id(m.version)&&[m.parametersHash,m.recipeHash,m.trainingDataHash].every(hash)&&instant(m.trainingAvailableThrough)!==null&&instant(m.trainingAvailableThrough)<=now&&Array.isArray(m.features)&&m.features.length<=100&&m.features.every(id)&&new Set(m.features).size===m.features.length;
 const a=packet.baseline,b=packet.augmented,feature='hypothesis-'+entry.id;
 req(model(a)&&model(b)&&a.id!==b.id&&a.recipeHash===b.recipeHash&&a.trainingDataHash===b.trainingDataHash&&eqTime(a.trainingAvailableThrough,b.trainingAvailableThrough)&&!a.features.includes(feature)&&b.features.includes(feature)&&b.features.length===a.features.length+1&&a.features.every(x=>b.features.includes(x)),'동일 학습·방법 및 단일 가설 추가 선언 필요');
 req(Array.isArray(packet.windows)&&packet.windows.length>=1&&packet.windows.length<=100,'계획 표본 범위 오류');
 const targets=new Set(),identities=new Set(),audit=[],paired=[];
 let lastEnd=null;
 for(const w of packet.windows){
  req(exact(w,['baseDate','targetDate','inputAvailableThrough','issuedAt','evidence','baselineCase','augmentedCase'])&&day(w.baseDate)&&day(w.targetDate)&&w.targetDate>=p.from&&w.targetDate<=p.to&&span(w.baseDate,w.targetDate)===p.horizonDays&&instant(w.inputAvailableThrough)!==null&&instant(w.issuedAt)!==null&&instant(w.inputAvailableThrough)<=instant(w.issuedAt)&&instant(w.issuedAt)<=now&&w.issuedAt.slice(0,10)>=w.baseDate&&new Date(instant(w.issuedAt)).toISOString().slice(0,10)<w.targetDate&&!targets.has(w.targetDate)&&(lastEnd===null||w.baseDate>=lastEnd),'계획 표본 중복·중첩·시점 오류');
  targets.add(w.targetDate);lastEnd=w.targetDate;
  const ev=w.evidence;
  req(ev===null||(exact(ev,['entryId','availableAt','evidenceHash','commonInputHash','baselineInputHash','augmentedInputHash'])&&ev.entryId===entry.id&&instant(ev.availableAt)!==null&&instant(ev.availableAt)<=now&&[ev.evidenceHash,ev.commonInputHash,ev.baselineInputHash,ev.augmentedInputHash].every(hash)),'가설 근거 연결 오류');
  const read=(raw,m)=>{if(raw===null)return null;const r=readForecastCase(raw,{asOf}),c=r.packet.case,key=JSON.stringify([c.ticker,c.mode,c.seriesId,c.version]);req(!identities.has(key)&&c.ticker===p.ticker&&c.mode===p.mode&&c.modelId===m.id&&c.modelVersion===m.version&&c.parametersHash===m.parametersHash&&c.baseDate===w.baseDate&&c.targetDate===w.targetDate,'예측 사례 중복 또는 계획/모델 불일치');identities.add(key);return r;};
  const ra=read(w.baselineCase,a),rb=read(w.augmentedCase,b),ca=ra?.packet.case,cb=rb?.packet.case;
  const item={baseDate:w.baseDate,targetDate:w.targetDate,status:null};
  if(!ra||!rb)item.status='missing-model';
  else if(![ca,cb].every(c=>eqTime(c.issuedAt,w.issuedAt)&&eqTime(c.inputAvailableThrough,w.inputAvailableThrough)))item.status='different-cutoff';
  else if(ca.baseClose!==cb.baseClose||ca.observedClose!==cb.observedClose||ca.baseSourceRef!==cb.baseSourceRef||ca.targetSourceRef!==cb.targetSourceRef||!eqTime(ca.baseAvailableAt,cb.baseAvailableAt)||!eqTime(ca.targetAvailableAt,cb.targetAvailableAt))item.status='different-observation';
  else if(instant(a.trainingAvailableThrough)>instant(w.inputAvailableThrough))item.status='training-after-cutoff';
  else if(instant(p.recordedAt)>instant(w.inputAvailableThrough)||!eligibleSharedDemoRecords(records,{asOf:w.inputAvailableThrough}).some(r=>r.id===entry.id))item.status='research-after-cutoff';
  else if(!ev)item.status='evidence-missing';
  else if(instant(ev.availableAt)>instant(w.inputAvailableThrough)||instant(ev.availableAt)<instant(entry.created_at))item.status='evidence-time-mismatch';
  else if(ev.baselineInputHash!==ca.inputHash||ev.augmentedInputHash!==cb.inputHash||ev.baselineInputHash===ev.augmentedInputHash)item.status='input-link-mismatch';
  else{
   item.status='paired';
   const ae=Math.abs(ra.errorPctPoints),be=Math.abs(rb.errorPctPoints),change=ae-be;
   paired.push({...item,baselineErrorPctPoints:ra.errorPctPoints,augmentedErrorPctPoints:rb.errorPctPoints,baselineDirectionMatch:ra.directionMatch,augmentedDirectionMatch:rb.directionMatch,absoluteErrorImprovement:change,classification:Math.abs(change)<1e-9?'unchanged':change>0?'improved':'worsened'});
  }
  audit.push(item);
 }
 const n=paired.length,baselineMae=mean(paired.map(x=>Math.abs(x.baselineErrorPctPoints))),augmentedMae=mean(paired.map(x=>Math.abs(x.augmentedErrorPctPoints))),baselineDirectionRate=mean(paired.map(x=>Number(x.baselineDirectionMatch))),augmentedDirectionRate=mean(paired.map(x=>Number(x.augmentedDirectionMatch)));
 const completeWindow=p.to<new Date(now).toISOString().slice(0,10),minimumSampleMet=completeWindow&&n>=p.minCases&&n===packet.windows.length;
 return {hypothesisId:entry.id,ticker:p.ticker,mode:p.mode,plannedCount:packet.windows.length,n,audit,paired,baselineMae,augmentedMae,maeImprovement:n?baselineMae-augmentedMae:null,baselineDirectionRate,augmentedDirectionRate,directionChangePctPoints:n?100*(augmentedDirectionRate-baselineDirectionRate):null,improved:paired.filter(x=>x.classification==='improved').length,worsened:paired.filter(x=>x.classification==='worsened').length,unchanged:paired.filter(x=>x.classification==='unchanged').length,completeWindow,minimumSampleMet,cohortCompleteness:'unknown',trainingEquivalenceVerified:false,firstAvailableVerified:false,independentlyVerified:false,causalConclusion:null,modelEligible:false,alertEligible:false,synthetic:true};
}

// Local review history binds the imported hypothesis and all supplied original rows
// to the current synthetic workspace. No imported result or model approval is trusted.
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function createHypothesisContributionHistory(){
 const runs=new Map();let bytes=0,count=0;
 return {
  append(records,packet,{entryId,asOf,consent=false}={}){
   req(consent===true&&typeof entryId==='string','선택 연구자료 및 합성 이용 확인 필요');
   const result=reviewHypothesisContribution(packet,{entryId,asOf,consent:true});
   const active=readSharedDemoPacket({format:'INVESTLAB_SHARED_DEMO_LOOKUP_V1',records},{consent:true}),by=new Map(active.map(x=>[x.id,x]));
   const supplied=readSharedDemoPacket(packet.researchPacket,{consent:true});
   req(supplied.every(r=>by.has(r.id)&&canonical(by.get(r.id))===canonical(r)),'현재 작업공간 원본과 자료 내용 불일치');
   const list=runs.get(entryId)||[],serialized=canonical(packet),size=new TextEncoder().encode(serialized).length;
   const prior=list.find(x=>canonical(x.packet)===serialized&&x.asOf===asOf);
   if(prior)return {snapshot:structuredClone(prior),duplicate:true};
   req(list.length<10&&count<30&&bytes+size<=8000000&&(!list.length||instant(asOf)>instant(list.at(-1).asOf)),'검토 이력 한도 또는 시점 오류');
   const snapshot={version:list.length+1,asOf,packet:structuredClone(packet),result:structuredClone(result)};
   list.push(snapshot);runs.set(entryId,list);count++;bytes+=size;
   return {snapshot:structuredClone(snapshot),duplicate:false};
  },
  export(entryId,{consent=false,asOf}={}){
   const list=runs.get(entryId)||[];
   req(consent===true&&instant(asOf)!==null&&list.length>0&&list.every(r=>instant(r.asOf)<=instant(asOf)),'내보내기 확인 및 검토 이력 필요');
   const packet={format:CONTRIBUTION_HISTORY_FORMAT,entryId,runs:list.map(r=>({asOf:r.asOf,packet:r.packet}))};
   const raw=JSON.stringify(packet);req(new TextEncoder().encode(raw).length<=8100000,'보존 파일 용량 초과');return raw;
  },
  restore(records,packet,{entryId,asOf,consent=false}={}){
   req(consent===true&&instant(asOf)!==null&&typeof entryId==='string'&&exact(packet,['format','entryId','runs'])&&packet.format===CONTRIBUTION_HISTORY_FORMAT&&packet.entryId===entryId&&Array.isArray(packet.runs)&&packet.runs.length>=1&&packet.runs.length<=10&&!(runs.get(entryId)||[]).length,'선택 연구의 빈 검토 이력 및 복원 확인 필요');
   req(new TextEncoder().encode(JSON.stringify(packet)).length<=8100000,'보존 파일 용량 초과');
   const staged=createHypothesisContributionHistory();let addedBytes=0,last=null;
   for(const r of packet.runs){
    req(exact(r,['asOf','packet'])&&instant(r.asOf)!==null&&instant(r.asOf)<=instant(asOf)&&(last===null||instant(r.asOf)>last),'복원 검토 시점 또는 형식 오류');
    last=instant(r.asOf);staged.append(records,r.packet,{entryId,asOf:r.asOf,consent:true});addedBytes+=new TextEncoder().encode(canonical(r.packet)).length;
   }
   const list=staged.list(entryId);
   req(count+list.length<=30&&bytes+addedBytes<=8000000,'전체 검토 이력 한도 초과');
   runs.set(entryId,list);count+=list.length;bytes+=addedBytes;
   return {restoredCount:list.length,modelEligible:false};
  },
  list(entryId){return structuredClone(runs.get(entryId)||[]);},
  reset(){runs.clear();bytes=0;count=0;}
 };
}

export const CONTRIBUTION_HISTORY_FORMAT='INVESTLAB_HYPOTHESIS_CONTRIBUTION_HISTORY_LOCAL_V1';
// Descriptive review-to-review consistency only. Never pool repeated or changed cohorts.
export function summarizeContributionHistory(runs){
 req(Array.isArray(runs)&&runs.length<=10,'검토 이력 범위 오류');
 const sign=n=>n===null?null:Math.abs(n)<1e-9?0:Math.sign(n);
 const rows=runs.map(r=>({version:r.version,n:r.result.n,plannedCount:r.result.plannedCount,minimumSampleMet:r.result.minimumSampleMet,maeSign:sign(r.result.maeImprovement),directionSign:sign(r.result.directionChangePctPoints)}));
 const eligible=rows.filter(r=>r.minimumSampleMet),maeSigns=new Set(eligible.map(r=>r.maeSign)),directionSigns=new Set(eligible.map(r=>r.directionSign));
 const scope=r=>canonical({plan:r.packet.plan,baseline:r.packet.baseline,augmented:r.packet.augmented,windows:r.packet.windows.map(w=>({baseDate:w.baseDate,targetDate:w.targetDate,issuedAt:w.issuedAt,inputAvailableThrough:w.inputAvailableThrough})),paired:r.result.paired.map(w=>w.targetDate)});
 const sameScope=runs.length>1&&runs.every(r=>scope(r)===scope(runs[0]));
 const changedInputs=sameScope&&runs.some(r=>canonical(r.packet)!==canonical(runs[0].packet));
 return {reviewCount:rows.length,eligibleCount:eligible.length,insufficientCount:rows.length-eligible.length,rows,sameDeclaredScope:sameScope,changedInputs,maeConflict:maeSigns.has(1)&&maeSigns.has(-1),directionConflict:directionSigns.has(1)&&directionSigns.has(-1),independentReplicationVerified:false,modelEligible:false};
}

export const CONTRIBUTION_PLAN_FORMAT='INVESTLAB_HYPOTHESIS_CONTRIBUTION_PLAN_LOCAL_V1';
// The plan contains explicit source references, never user-entered prices or computed scores.
// Validate the full forecast packet once, then extract each requested case from its validated series.
export function buildHypothesisContributionPacket(forecastPacket,template,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(template,['format','researchPacket','hypothesisId','plan','baseline','augmented','windows'])&&template.format===CONTRIBUTION_PLAN_FORMAT&&Array.isArray(template.windows)&&template.windows.length>=1&&template.windows.length<=100,'합성 비교계획 및 명시적 이용 확인 필요');
 req(new TextEncoder().encode(JSON.stringify(template)).length<=2000000,'계획 용량 초과');
 const data=readForecastReview(forecastPacket,{consent:true,asOf}),series=new Map(data.series.map(a=>[a[0].seriesId,a])),obs=new Map(data.observations.map(o=>[o.ticker+'|'+o.date,o]));
 const read=ref=>{
  if(ref===null)return null;
  req(exact(ref,['seriesId','version'])&&id(ref.seriesId)&&Number.isInteger(ref.version)&&ref.version>=1&&ref.version<=1000,'원본 사례 참조 오류');
  const a=series.get(ref.seriesId),f=a?.find(x=>x.version===ref.version);
  req(f,'지정 원본 사례 또는 버전 미확보: '+ref.seriesId);
  const observations=[obs.get(f.ticker+'|'+f.baseDate),obs.get(f.ticker+'|'+f.targetDate)].filter(Boolean);
  return makeForecastCase({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:a,observations},{consent:true,asOf,seriesId:ref.seriesId,version:ref.version}).packet;
 };
 const windows=template.windows.map(w=>{
  req(exact(w,['baseDate','targetDate','inputAvailableThrough','issuedAt','evidence','baselineRef','augmentedRef']),'비교계획 표본 필드 오류');
  const {baselineRef,augmentedRef,...rest}=w;
  return {...structuredClone(rest),baselineCase:read(baselineRef),augmentedCase:read(augmentedRef)};
 });
 const {format,...original}=template;
 const packet={...structuredClone(original),format:HYPOTHESIS_CONTRIBUTION_FORMAT,windows};
 const result=reviewHypothesisContribution(packet,{consent:true,asOf});
 return {packet,result};
}

/* Reference authoring: predeclared dates and evidence are immutable during selection.
   No observed prices, errors or outcome ranking are returned. */
export function listContributionPlanCandidates(forecastPacket,template,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(template,['format','researchPacket','hypothesisId','plan','baseline','augmented','windows'])&&template.format===CONTRIBUTION_PLAN_FORMAT&&Array.isArray(template.windows)&&template.windows.length>=1&&template.windows.length<=100,'합성 비교계획 및 명시적 이용 확인 필요');
 req(new TextEncoder().encode(JSON.stringify(template)).length<=2000000,'계획 용량 초과');
 for(const w of template.windows)req(exact(w,['baseDate','targetDate','inputAvailableThrough','issuedAt','evidence','baselineRef','augmentedRef']),'비교계획 표본 필드 오류');
 const draft=structuredClone(template);
 const empty={...draft,windows:draft.windows.map(w=>({...w,baselineRef:null,augmentedRef:null}))};
 // Validate declared scope even if no source cases are selected.
 buildHypothesisContributionPacket(forecastPacket,empty,{consent:true,asOf});
 const d=readForecastReview(forecastPacket,{consent:true,asOf}),obs=new Map(d.observations.map(o=>[o.ticker+'|'+o.date,o]));
 const options=d.series.flatMap(series=>series.filter(f=>f.ticker===draft.plan.ticker&&f.mode===draft.plan.mode).map(f=>({series,f})));
 const rows=draft.windows.map(w=>{
  const candidates=m=>options.filter(({f})=>f.modelId===m.id&&f.modelVersion===m.version&&f.parametersHash===m.parametersHash&&f.baseDate===w.baseDate&&f.targetDate===w.targetDate&&eqTime(f.issuedAt,w.issuedAt)&&eqTime(f.inputAvailableThrough,w.inputAvailableThrough)).flatMap(({f,series})=>{
   try{
    const observations=[obs.get(f.ticker+'|'+f.baseDate),obs.get(f.ticker+'|'+f.targetDate)].filter(Boolean);
    makeForecastCase({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:series,observations},{consent:true,asOf,seriesId:f.seriesId,version:f.version});
    return [{seriesId:f.seriesId,version:f.version}];
   }catch{return [];}
  }).sort((a,b)=>a.seriesId.localeCompare(b.seriesId)||a.version-b.version);
  const baseline=candidates(draft.baseline),augmented=candidates(draft.augmented);
  for(const [ref,list] of [[w.baselineRef,baseline],[w.augmentedRef,augmented]])req(ref===null||(exact(ref,['seriesId','version'])&&list.some(x=>x.seriesId===ref.seriesId&&x.version===ref.version)),'초안에 선택 가능한 원본과 불일치하는 참조 있음');
  return {baseDate:w.baseDate,targetDate:w.targetDate,baseline,augmented};
 });
 return {template:draft,rows,modelEligible:false,synthetic:true};
}

 // Descriptive triage only: never a recommendation to activate a model.
 // The workspace uses only snapshots recomputed by append/restore.
export function classifyContributionHistory(runs){
 const s=summarizeContributionHistory(runs),latest=runs.at(-1);
 const base={reviewCount:s.reviewCount,eligibleCount:s.eligibleCount,latest:null,modelEligible:false,alertEligible:false,synthetic:true,independentReplicationVerified:false};
 if(!latest)return {...base,status:'unreviewed'};
 const r=latest.result,last=s.rows.at(-1);
 let status;
 if(s.maeConflict||s.directionConflict)status='conflicting';
 else if(!r.minimumSampleMet)status='insufficient';
 else if(s.reviewCount>1&&!s.sameDeclaredScope)status='scope-changed';
 else if(s.changedInputs)status='inputs-changed';
 else if(last.maeSign===1&&last.directionSign>=0)status='follow-up';
 else if(last.maeSign===-1&&last.directionSign<=0)status='deteriorated';
 else if(last.maeSign===0&&last.directionSign===0)status='unchanged';
 else status='mixed';
 return {...base,status,latest:{version:latest.version,asOf:latest.asOf,ticker:r.ticker,mode:r.mode,horizonDays:latest.packet.plan.horizonDays,n:r.n,plannedCount:r.plannedCount,minimumSampleMet:r.minimumSampleMet,maeImprovement:r.maeImprovement,directionChangePctPoints:r.directionChangePctPoints}};
}

 // Market screens may read the existing single-hypothesis history file.
 // Rebuild every review at its original timestamp; never accept calculated results.
export function readContributionReferenceArchive(raw,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(raw,['format','entryId','runs'])&&raw.format===CONTRIBUTION_HISTORY_FORMAT&&Array.isArray(raw.runs)&&raw.runs.length>=1&&raw.runs.length<=10,'합성 검토이력 규격 오류');
 req(new TextEncoder().encode(JSON.stringify(raw)).length<=8100000,'검토이력 용량 초과');
 const originals=new Map();
 for(const run of raw.runs){
  req(exact(run,['asOf','packet'])&&instant(run.asOf)!==null&&instant(run.asOf)<=instant(asOf),'검토이력 시점 오류');
  const records=readSharedDemoPacket(run.packet?.researchPacket,{consent:true});
  for(const record of records){
   if(originals.has(record.id))req(canonical(originals.get(record.id))===canonical(record),'동일 원본 내용 불일치');
   else originals.set(record.id,record);
  }
 }
 const records=readSharedDemoPacket({format:'INVESTLAB_SHARED_DEMO_LOOKUP_V1',records:[...originals.values()]},{consent:true});
 const h=createHypothesisContributionHistory();
 h.restore(records,raw,{entryId:raw.entryId,asOf,consent:true});
 return {entryId:raw.entryId,records,runs:h.list(raw.entryId),validatedAt:asOf,synthetic:true,modelEligible:false};
}
// Accept only the locally validated archive above. A cutoff hides later reviews and originals.
export function lookupContributionReference(archive,{asOf,ticker='',topic='',query=''}={}){
 req(instant(asOf)!==null&&instant(asOf)<=instant(archive.validatedAt)&&['','NDX','SPX'].includes(ticker)&&typeof topic==='string'&&typeof query==='string'&&query.length<=200,'가설 조회조건 오류');
 const eligible=eligibleSharedDemoRecords(archive.records,{asOf}),entry=eligible.find(r=>r.id===archive.entryId);
 const past=archive.runs.filter(r=>instant(r.asOf)<=instant(asOf)),scoped=past.filter(r=>!ticker||r.result.ticker===ticker);
 const matches=!!entry&&(!topic||entry.topic===topic)&&(!ticker||!entry.ticker||entry.ticker===ticker)&&(!query.trim()||(entry.title+' '+entry.body).toLowerCase().includes(query.trim().toLowerCase()));
 const base={matched:matches?1:0,futureReviewsExcluded:archive.runs.length-past.length,otherIndexExcluded:past.length-scoped.length,synthetic:true,modelEligible:false,alertEligible:false};
 if(!matches)return {...base,record:null,parents:[],review:null};
 return {...base,record:structuredClone(entry),parents:structuredClone(eligible.filter(r=>entry.parent_ids.includes(r.id))),review:classifyContributionHistory(scoped)};
}

// Descriptive audit of two consecutive, recomputed local snapshots.
// Match by target date only for navigation, never to pool performance.
export function compareContributionRuns(before,after){
 req(before?.packet?.hypothesisId&&before.packet.hypothesisId===after?.packet?.hypothesisId&&
  after.version===before.version+1,'같은 가설의 연속 기여도 검토 필요');
 const changed=(x,y,keys)=>keys.filter(k=>canonical(x[k])!==canonical(y[k]));
 const scope=changed(before.packet,after.packet,['plan','baseline','augmented','researchPacket']);
 function byDate(run){
  const windows=new Map(run.packet.windows.map(w=>[w.targetDate,w]));
  return new Map(run.result.audit.map(a=>[a.targetDate,{window:windows.get(a.targetDate),status:a.status}]));
 }
 const old=byDate(before),next=byDate(after);
 const counts={added:0,removed:0,included:0,excluded:0,changed:0,same:0};
 const rows=[];
 for(const targetDate of [...new Set([...old.keys(),...next.keys()])].sort()){
  const a=old.get(targetDate),b=next.get(targetDate);
  const fields=a&&b?changed(a.window,b.window,['baseDate','issuedAt','inputAvailableThrough','evidence','baselineCase','augmentedCase']):[];
  const prior=a?.status??null,current=b?.status??null;
  let kind;
  if(!a)kind='added';
  else if(!b)kind='removed';
  else if(prior==='paired'&&current!=='paired')kind='excluded';
  else if(prior!=='paired'&&current==='paired')kind='included';
  else kind=fields.length||prior!==current?'changed':'same';
  counts[kind]++;
  rows.push({targetDate,kind,prior,current,fields});
 }
 return {scope,counts,rows,modelEligible:false,alertEligible:false};
}
