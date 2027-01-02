import {maturitySummary,maturityDay,lateIssue} from './records.mjs';

// Always compare with the first receipt, including after multiple corrections.
export function revisionImpact(receipt,revision){
 const r=receipt.record;
 const base=r.values[0],estimate=r.values.at(-1);
 const metrics=close=>({
  hit:Math.sign(estimate-base)===Math.sign(close-base),
  versusHold:Math.sign(Math.abs(estimate-close)-Math.abs(base-close)),
  error:100*Math.abs(estimate/close-1)
 });
 const before=metrics(receipt.close),after=metrics(revision.close);
 const hit=v=>v.hit?'적중':'불일치';
 const order=v=>['작음','같음','큼'][v.versusHold+1];
 return {directionChanged:before.hit!==after.hit,orderChanged:before.versusHold!==after.versusHold,
  changed:before.hit!==after.hit||before.versusHold!==after.versusHold,
  text:'방향 '+hit(before)+' → '+hit(after)+' · 종가 유지 대비 오차 '+order(before)+' → '+order(after)+
   ' · 절대 오차율 '+before.error.toFixed(3)+'% → '+after.error.toFixed(3)+'%'};
}

export function changedVerdicts(list,now){
 const changes=[];
 for(const v of list){
  if(v.status!=='게시값 변경'||!v.revisions?.length||lateIssue(v.record)||maturityDay(v.record)!==v.date)continue;
  const revision=v.revisions.at(-1);
  if(revision.checked>now.toISOString()||revision.close===v.close)continue;
  const impact=revisionImpact(v,revision);
  if(impact.changed)changes.push({receipt:v,revision,impact});
 }
 return changes.sort((a,b)=>b.revision.checked.localeCompare(a.revision.checked)||b.receipt.date.localeCompare(a.receipt.date));
}

// Re-score the same actual issues only. A missing current close is not a correction.
export function pairedVerdicts(list,now){
 const first=[],current=[],cutoff=now.toISOString();
 for(const v of list){
  if(v.checked>cutoff||v.date>cutoff.slice(0,10))continue;
  const last=v.revisions?.at(-1);
  if(last&&last.checked>cutoff)continue;
  if(v.status==='일치')current.push(v);
  else if(v.status==='게시값 변경'&&last&&last.close!==v.close)
   current.push({...v,close:last.close});
  else continue;
  first.push(v);
 }
 const after=maturitySummary(current);
 return maturitySummary(first).map((before,i)=>({before,after:after[i]})).filter(v=>v.before.changes);
}
