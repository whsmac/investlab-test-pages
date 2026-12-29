// Metadata-only cumulative index of separately performed source reviews.
// Repeated archive reviews and public checks are not market observations or
// scheduler runs. A later day can review the same evidence without duplicating it.
import {parsePublicResearchNotes,preparePublicResearchNotes,publicResearchReportDate,RESEARCH_OUTCOMES,RESEARCH_REASONS} from './phase15-public-research-notes.mjs';
import {dailyReviewWorklist} from './phase15-daily-review.mjs';
import {isoDay} from './phase15-account-daily.mjs';
const check=x=>{if(!x)throw Error('invalid-public-research-history');};
const stable=r=>JSON.stringify([r.id,r.sourceUrl,r.asOf,r.kind,r.outcome,r.reason]);
export function publicResearchHistory(files,{knownAt=new Date().toISOString()}={}){
 check(Array.isArray(files)&&files.length<=400&&typeof knownAt==='string'&&Number.isFinite(Date.parse(knownAt))&&new Date(knownAt).toISOString()===knownAt);
 const snapshots=new Map(),byDay=new Map(),index=new Map();
 for(const raw of files){
  const p=parsePublicResearchNotes(raw,Date.parse(knownAt)),identity=JSON.stringify(p.items.map(r=>[stable(r),r.checkedAt,r.origin]).sort());
  if(snapshots.has(p.completedAt)){check(snapshots.get(p.completedAt)===identity);continue;}
  snapshots.set(p.completedAt,identity);
  const day=byDay.get(p.checkedOn)??new Map();byDay.set(p.checkedOn,day);
  for(const r of p.items){
   const key=stable(r),dkey=JSON.stringify([key,r.origin]),group=index.get(key)??{id:r.id,sourceUrl:r.sourceUrl,asOf:r.asOf,kind:r.kind,outcome:r.outcome,reason:r.reason,archiveDays:new Set(),publicDays:new Set(),lastArchiveAt:null,lastPublicAt:null};
   const previous=day.get(dkey);
   if(!previous||previous.checkedAt<r.checkedAt)day.set(dkey,r);
   if(r.origin==='archive-review'){
    group.archiveDays.add(p.checkedOn);if(!group.lastArchiveAt||r.checkedAt>group.lastArchiveAt)group.lastArchiveAt=r.checkedAt;
   }else{
    group.publicDays.add(p.checkedOn);if(!group.lastPublicAt||r.checkedAt>group.lastPublicAt)group.lastPublicAt=r.checkedAt;
   }
   index.set(key,group);
  }
 }
 const references=[...index.values()].map(({archiveDays,publicDays,...g})=>({...g,archiveDays:[...archiveDays].sort(),publicDays:[...publicDays].sort()}));
 const days=[...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([day,records])=>({
  day,archiveReferences:[...records.values()].filter(r=>r.origin==='archive-review').length,publicReferences:[...records.values()].filter(r=>r.origin==='public-check').length,
  indicatorsWithNotes:new Set([...records.values()].filter(r=>r.id!=='inventory').map(r=>r.id)).size
 }));
 const items=dailyReviewWorklist().map(w=>{
  const refs=references.filter(r=>r.id===w.id);
  const archiveDays=[...new Set(refs.flatMap(r=>r.archiveDays))].sort(),publicDays=[...new Set(refs.flatMap(r=>r.publicDays))].sort();
  return {id:w.id,uniqueReferences:refs.length,lastArchiveDay:archiveDays.at(-1)??null,lastPublicDay:publicDays.at(-1)??null};
 });
 return {format:'P15_PUBLIC_REVIEW_HISTORY_1',knownAt,tracked:items.length,uniqueReferences:references.length,days,items,references,stored:false,formalOutcome:null,collectionExecuted:false};
}


// Aggregated file is untrusted metadata, not evidence of an actual fetch.
// Recompute counts and date summaries from allowed, dated reference rows.
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const kst=x=>new Date(Date.parse(x)+9*3600000).toISOString().slice(0,10);
const exact=(o,keys)=>o&&typeof o==='object'&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
// Compare validated aggregates by exact reference coordinates and review
// events, not JSON property/insertion order or checkpoint generation time.
export function samePublicResearchContent(a,b){
 if(!a||!b||a.references.length!==b.references.length||!equal(a.days,b.days))return false;
 const byKey=new Map(a.references.map(r=>[stable(r),r]));
 return b.references.every(r=>byKey.has(stable(r))&&equal(byKey.get(stable(r)),r));
}

export function parsePublicResearchHistory(raw,now=Date.now()){
 check(exact(raw,['format','knownAt','tracked','uniqueReferences','days','items','references','stored','formalOutcome','collectionExecuted'])&&raw.format==='P15_PUBLIC_REVIEW_HISTORY_1'&&utc(raw.knownAt)&&Date.parse(raw.knownAt)<=now&&raw.stored===false&&raw.formalOutcome===null&&raw.collectionExecuted===false&&
  Array.isArray(raw.references)&&raw.references.length<=40000&&raw.uniqueReferences===raw.references.length&&Array.isArray(raw.days)&&raw.days.length<=400&&Array.isArray(raw.items)&&raw.items.length===47&&raw.tracked===47);
 const dayMap=new Map(),seen=new Set(),refs=raw.references;
 let prevDay='',events=0;
 for(const d of raw.days){check(exact(d,['day','archiveReferences','publicReferences','indicatorsWithNotes'])&&isoDay(d.day)&&d.day>prevDay&&d.day<=kst(raw.knownAt));dayMap.set(d.day,{day:d.day,archiveReferences:0,publicReferences:0,ids:new Set()});prevDay=d.day;}
 for(const r of refs){
  check(exact(r,['id','sourceUrl','asOf','kind','outcome','reason','archiveDays','publicDays','lastArchiveAt','lastPublicAt'])&&!seen.has(stable(r)));
  seen.add(stable(r));
  for(const [days,at,origin,counter] of [[r.archiveDays,r.lastArchiveAt,'archive-review','archiveReferences'],[r.publicDays,r.lastPublicAt,'public-check','publicReferences']]){
   check(Array.isArray(days)&&days.length<=400);
   if(!days.length){check(at===null);continue;}
   check(utc(at)&&at<=raw.knownAt&&kst(at)===days.at(-1));
   // Only validate the existing last timestamp; don't invent timestamps for
   // earlier days represented by the aggregate.
   preparePublicResearchNotes({completedAt:at,items:[{id:r.id,sourceUrl:r.sourceUrl,asOf:r.asOf,kind:r.kind,outcome:r.outcome,reason:r.reason,checkedAt:at,origin}]});
   let prior='';
   for(const d of days){
    check(dayMap.has(d)&&d>prior&&(r.asOf===null||r.asOf<=d.slice(0,r.asOf.length))&&++events<=40000);
    const day=dayMap.get(d);day[counter]++;if(r.id!=='inventory')day.ids.add(r.id);prior=d;
   }
  }
  check(r.archiveDays.length+r.publicDays.length>0);
 }
 const days=[...dayMap.values()].map(({ids,...d})=>({...d,indicatorsWithNotes:ids.size}));
 const items=dailyReviewWorklist().map(w=>{
  const matching=refs.filter(r=>r.id===w.id),archive=matching.flatMap(r=>r.archiveDays).sort(),pub=matching.flatMap(r=>r.publicDays).sort();
  return {id:w.id,uniqueReferences:matching.length,lastArchiveDay:archive.at(-1)??null,lastPublicDay:pub.at(-1)??null};
 });
 check(equal(days,raw.days)&&equal(items,raw.items));
 return {...raw,days,items,references:refs.map(r=>({...r,archiveDays:r.archiveDays.slice(),publicDays:r.publicDays.slice()}))};
}
export function publicResearchHistoryDayStatus(history,id,day){
 const refs=history.references.filter(r=>r.id===id);
 const archive=refs.flatMap(r=>r.archiveDays).sort(),pub=refs.flatMap(r=>r.publicDays).sort();
 return {uniqueReferences:refs.length,lastArchiveDay:archive.at(-1)??null,lastPublicDay:pub.at(-1)??null,
  archiveToday:refs.filter(r=>r.archiveDays.includes(day)).length,publicToday:refs.filter(r=>r.publicDays.includes(day)).length};
}
// Compare reference identities, not prices. A prior recorded review date is
// not necessarily yesterday. No timestamp is inferred for historic entries.
export function comparePublicResearchDays(history,day){
 check(isoDay(day));
 const priorDay=history.days.filter(d=>d.day<day).at(-1)?.day??null;
 const recorded=history.days.some(d=>d.day===day);
 const ids=[...dailyReviewWorklist().map(w=>w.id),'inventory'];
 const rows=ids.map(id=>{
  const refs=history.references.filter(r=>r.id===id);
  const seen=(r,d)=>d!==null&&(r.archiveDays.includes(d)||r.publicDays.includes(d));
  const prior=r=>[...r.archiveDays,...r.publicDays].some(d=>d<day);
  const today=refs.filter(r=>seen(r,day)),previous=refs.filter(r=>seen(r,priorDay));
  return {id,currentReferences:today.length,archiveToday:today.filter(r=>r.archiveDays.includes(day)).length,
   publicToday:today.filter(r=>r.publicDays.includes(day)).length,previousReferences:previous.length,
   repeatedFromPrevious:today.filter(r=>seen(r,priorDay)).length,
   previouslyKnown:today.filter(prior).length,firstRecordedToday:today.filter(r=>!prior(r)).length,
   previousNotReviewedToday:previous.filter(r=>!seen(r,day)).length};
 });
 const totals=Object.fromEntries(Object.keys(rows[0]).filter(k=>k!=='id').map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));
 return {format:'P15_PUBLIC_REVIEW_DAY_COMPARE_1',day,priorDay,recorded,historyKnownAt:history.knownAt,tracked:47,rows,totals,marketValueComparison:false,collectionExecuted:false,formalOutcome:null};
}
export function publicResearchDayComparisonSummary(comparison,id){
 const r=comparison?.rows.find(x=>x.id===id);
 if(!r||(!r.currentReferences&&!r.previousReferences))return null;
 return '출처 기록 대조 '+comparison.day+' · 당일 기존 기록 '+r.archiveToday+'건 / 공개 원문 점검 '+r.publicToday+'건 · '+(comparison.priorDay?'직전 기록 '+comparison.priorDay+' '+r.previousReferences+'건 · 동일 근거 '+r.repeatedFromPrevious+'건 · 직전 기록 중 당일 미점검 '+r.previousNotReviewedToday+'건':'직전 기록 없음')+' · 이날 최초 기록 '+r.firstRecordedToday+'건 (신규 시장값 아님)';
}
export function publicResearchHistorySummary(history,id){
 const r=history.references.filter(x=>x.id===id);
 if(!r.length)return null;
 const latest=x=>[x.lastPublicAt??'',x.lastArchiveAt??''].sort().at(-1);
 const details=r.slice().sort((a,b)=>latest(b).localeCompare(latest(a))).slice(0,5).map(x=>
  [x.kind,x.asOf?'기준 '+x.asOf:'원천 기준일 미확인',RESEARCH_OUTCOMES[x.outcome],RESEARCH_REASONS[x.reason],
   ...(publicResearchReportDate(x)?['보도/발표 '+publicResearchReportDate(x)]:[]),'출처 '+x.sourceUrl,'기존 기록 대조 '+x.archiveDays.length+'일'+(x.lastArchiveAt?' · 마지막 '+x.lastArchiveAt:''),
   '공개 원문 점검 기록 '+x.publicDays.length+'일'+(x.lastPublicAt?' · 마지막 '+x.lastPublicAt:'')].join(' · '));
 return '누적 공개자료 '+r.length+'개 근거 · '+details.join(' / ')+(r.length>5?' · 추가 '+(r.length-5)+'개 원본 파일 참조':'')+' · 실제 저장/정식 판정 아님';
}

// Incremental accumulation from already validated aggregates and/or new raw
// note files. Union exact reference/day/origin coordinates; no synthetic
// observations, dates or provider requests. Original note snapshot identity
// cannot be reconstructed from an aggregate, so distinct references coexist.
export function mergePublicResearchHistory(files,{knownAt=new Date().toISOString()}={}){
 check(Array.isArray(files)&&files.length<=400&&utc(knownAt));
 const histories=[],notes=[];
 for(const raw of files){
  if(raw?.format==='P15_PUBLIC_REVIEW_HISTORY_1')histories.push(parsePublicResearchHistory(raw,Date.parse(knownAt)));
  else if(raw?.format==='P15_PUBLIC_REVIEW_NOTES_1')notes.push(raw);
  else check(false);
 }
 if(!histories.length)return publicResearchHistory(notes,{knownAt});
 if(notes.length)histories.push(publicResearchHistory(notes,{knownAt}));
 const index=new Map(),dayMap=new Map();
 for(const h of histories){
  for(const d of h.days)if(!dayMap.has(d.day))dayMap.set(d.day,{day:d.day,archiveReferences:0,publicReferences:0,ids:new Set()});
  for(const r of h.references){
   const key=stable(r);
   const g=index.get(key)??{id:r.id,sourceUrl:r.sourceUrl,asOf:r.asOf,kind:r.kind,outcome:r.outcome,reason:r.reason,archiveDays:new Set(),publicDays:new Set(),lastArchiveAt:null,lastPublicAt:null};
   for(const [days,at] of [['archiveDays','lastArchiveAt'],['publicDays','lastPublicAt']]){
    for(const d of r[days])g[days].add(d);
    if(r[at]&&(!g[at]||g[at]<r[at]))g[at]=r[at];
   }
   index.set(key,g);
  }
  check(index.size<=40000&&dayMap.size<=400);
 }
 let events=0;
 const references=[...index.values()].map(({archiveDays,publicDays,...r})=>({...r,archiveDays:[...archiveDays].sort(),publicDays:[...publicDays].sort()}));
 for(const r of references)for(const [key,counter] of [['archiveDays','archiveReferences'],['publicDays','publicReferences']])for(const d of r[key]){
  check(++events<=40000&&dayMap.has(d));
  const day=dayMap.get(d);day[counter]++;if(r.id!=='inventory')day.ids.add(r.id);
 }
 const days=[...dayMap.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(({ids,...d})=>({...d,indicatorsWithNotes:ids.size}));
 const items=dailyReviewWorklist().map(w=>{
  const refs=references.filter(r=>r.id===w.id),archive=refs.flatMap(r=>r.archiveDays).sort(),pub=refs.flatMap(r=>r.publicDays).sort();
  return {id:w.id,uniqueReferences:refs.length,lastArchiveDay:archive.at(-1)??null,lastPublicDay:pub.at(-1)??null};
 });
 return parsePublicResearchHistory({format:'P15_PUBLIC_REVIEW_HISTORY_1',knownAt,tracked:items.length,uniqueReferences:references.length,days,items,references,stored:false,formalOutcome:null,collectionExecuted:false},Date.parse(knownAt));
}
