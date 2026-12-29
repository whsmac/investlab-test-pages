// Reference overlays only, without changing the B228 or B192 decision.
export function evidenceMap(base,facts,definitions){
 const rows=[...base.failures,...base.blockedValueSource];
 const result=rows.map(r=>({key:r.key,formalDecision:r.formalDecision,workGroup:r.workGroup,
  originalCause:r.cause??r.priorCause,next:r.next,refs:[]}));
 const map=new Map(result.map(r=>[r.key,r]));
 const link=(key,ref)=>{const target=map.get(key);if(!target)throw Error('unknown validation coordinate: '+key);target.refs.push(ref);};
 const coord=id=>id+'@value_source';
 facts.facts.forEach((f,i)=>{
  link(coord(f.id),{batch:'B229',pointer:'facts/'+i,role:'separate-public-reference'});
  if(f.id==='contracts_table')link(coord('contracts_band'),{batch:'B229',pointer:'facts/'+i,role:'forecast-not-existing-band-observation'});
 });
 facts.missing.forEach((f,i)=>link(coord(f.id),{batch:'B229',pointer:'missing/'+i,role:'unresolved-definition-or-access'}));
 definitions.notes.forEach((n,i)=>link(n.key,{batch:'B230',pointer:'notes/'+i,role:'definition-discrepancy-not-resolution'}));
 for(const [key,pointer] of [['inventory@value_source','inventoryReferences / pcCorroboration / inventoryOpen'],
 ['inventory@interpretation','inventoryReferences / inventoryOpen'],['nasdaq100_growth_margin@value_source','ndxReferences / ndxMarginStatus'],
 ['cdx_hy@value_source','cdxSettlement']])link(key,{batch:'B225',pointer,role:'Muse-handoff-reference'});
 return result.map(r=>({...r,disposition:r.refs.length?'reference-linked-formal-decision-unchanged':'prior-reason-retained-formal-decision-unchanged'}));
}
