// Metadata-only cumulative index of separately performed source reviews.
// Repeated archive reviews and public checks are not market observations or
// scheduler runs. A later day can review the same evidence without duplicating it.
import {parsePublicResearchNotes} from './phase15-public-research-notes.mjs';
import {dailyReviewWorklist} from './phase15-daily-review.mjs';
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
