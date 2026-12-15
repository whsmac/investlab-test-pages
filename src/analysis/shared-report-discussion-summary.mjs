// Derived solely from an already validated frozen report; no inferred stance or independent evidence.
export function reportDiscussionSummary(r){
 const by=new Map(r.records.map(x=>[x.id,x])),selected=new Set(r.selectedIds);
 const groups=['support','counter','uncertain'].map(stance=>({stance,rows:r.selectedIds.filter(id=>r.stances[id]===stance).map(id=>{const x=by.get(id);return {id,title:x.title||x.body.slice(0,70)};})}));
 const linked=new Set(selected),unclassified=[];
 if(r.includeDiscussion)for(const x of r.records)if(['feedback','ai_answer'].includes(x.entry_kind)&&x.parent_ids.some(id=>linked.has(id))){linked.add(x.id);if(!selected.has(x.id))unclassified.push({id:x.id,title:x.title||x.body.slice(0,70),kind:x.entry_kind});}
 return {groups,unclassified,manualAgenda:r.agenda,independentEvidenceCount:null,modelEligible:false};
}
