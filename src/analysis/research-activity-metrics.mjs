// D9-A2 pure aggregate contract. Inputs are trusted synthetic/authorized server-side rows only.
// Never pass private member-level read records to the browser. No automatic model weighting.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const check=(v,m)=>{if(!v)throw Error(m);};
export function aggregateResearchActivity({entryId,views,reads,entries}={}){
 check(uuid(entryId)&&Array.isArray(views)&&Array.isArray(reads)&&Array.isArray(entries),'invalid activity inputs');
 const viewIds=new Map(),readers=new Set(),feedbackIds=new Set(),participants=new Set(),derivedIds=new Set(),seenEntries=new Set();
 for(const v of views){
  check(v&&uuid(v.entry_id)&&uuid(v.user_id)&&uuid(v.request_id),'invalid view');
  const key=v.user_id+':'+v.request_id;
  if(viewIds.has(key))check(viewIds.get(key)===v.entry_id,'conflicting view retry');
  else viewIds.set(key,v.entry_id);
 }
 for(const r of reads){check(r&&uuid(r.entry_id)&&uuid(r.user_id),'invalid read');if(r.entry_id===entryId)readers.add(r.user_id);}
 for(const e of entries){
  check(e&&uuid(e.id)&&uuid(e.author_id)&&['research','feedback','derived','ai_answer'].includes(e.entry_kind)&&Array.isArray(e.parent_ids)&&e.parent_ids.every(uuid)&&new Set(e.parent_ids).size===e.parent_ids.length&&!seenEntries.has(e.id),'invalid research lineage');
  seenEntries.add(e.id);
  if(!e.parent_ids.includes(entryId))continue;
  if(e.entry_kind==='feedback'){feedbackIds.add(e.id);participants.add(e.author_id);}
  if(e.entry_kind==='derived')derivedIds.add(e.id);
 }
 return Object.freeze({entryId,viewCount:[...viewIds.values()].filter(v=>v===entryId).length,uniqueReaders:readers.size,feedbackCount:feedbackIds.size,discussionParticipants:participants.size,derivedCount:derivedIds.size,researchImportance:null,modelEligible:false});
}
