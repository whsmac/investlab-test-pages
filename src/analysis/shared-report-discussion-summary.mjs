// A frozen report may contain later records solely to prove period eligibility.
// Only selected entries, their ancestors and requested discussions are shareable.
export function linkedDiscussion(report,ids=report.selectedIds){
 if(!report.includeDiscussion)return [];
 const linked=new Set(ids),discussion=[];
 for(const row of report.records){
  if(!['feedback','ai_answer'].includes(row.entry_kind)||!row.parent_ids.some(id=>linked.has(id)))continue;
  linked.add(row.id);
  discussion.push(row);
 }
 return discussion;
}

export function reportCopyContext(report){
 const selected=new Set(report.selectedIds);
 const needed=new Set([...selected,...linkedDiscussion(report).map(row=>row.id)]);
 // Validated records are in parent-before-child order.
 for(let i=report.records.length-1;i>=0;i--){
  const row=report.records[i];
  if(needed.has(row.id))for(const parent of row.parent_ids)needed.add(parent);
 }
 return report.records.filter(row=>needed.has(row.id)&&!selected.has(row.id));
}

// Derived solely from an already validated frozen report; no inferred stance or independent evidence.
export function reportDiscussionSummary(r){
 const by=new Map(r.records.map(x=>[x.id,x])),selected=new Set(r.selectedIds);
 const groups=['support','counter','uncertain'].map(stance=>({stance,rows:r.selectedIds.filter(id=>r.stances[id]===stance).map(id=>{const x=by.get(id);return {id,title:x.title||x.body.slice(0,70)};})}));
 const unclassified=linkedDiscussion(r).filter(x=>!selected.has(x.id))
  .map(x=>({id:x.id,title:x.title||x.body.slice(0,70),kind:x.entry_kind}));
 return {groups,unclassified,manualAgenda:r.agenda,independentEvidenceCount:null,modelEligible:false};
}

// Only use the selected report revision. Parent rows retained for eligibility
// are not votes, and descendant opinions do not inherit a parent's stance.
export function meetingEvidence(report){
 const summary=reportDiscussionSummary(report);
 const records=new Map(report.records.map(x=>[x.id,x]));
 const origins=new Map();
 function roots(id){
  if(origins.has(id))return origins.get(id);
  const parents=records.get(id).parent_ids;
  const ids=parents.length?new Set(parents.flatMap(p=>[...roots(p)])):new Set([id]);
  origins.set(id,ids);
  return ids;
 }
 const groups=summary.groups.map(g=>{
  const sources=new Set();
  const rows=g.rows.map(item=>{
   for(const id of roots(item.id))sources.add(id);
   const {body,entry_kind:kind}=records.get(item.id);
   return {...item,body,kind};
  });
  return {stance:g.stance,rows,sources};
 });
 const [support,counter]=groups;
 const sharedRoots=[...support.sources].filter(id=>counter.sources.has(id));
 return {...summary,groups,sharedRoots,missing:groups.filter(g=>!g.rows.length).map(g=>g.stance)};
}
