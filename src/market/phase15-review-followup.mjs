// A review instruction is not a completed fetch or a market observation.
// Keep legacy drafts interpretable; the new format uses current-day
// public-check occurrences (not the age of the aggregate file).
export function currentPublicReferenceIds(history,day){
 return new Set((history?.references??[]).filter(r=>r.publicDays.includes(day)).map(r=>r.id));
}
export function reviewFollowup(id,checks,otherPath,{directIds=new Set(),todayIds=new Set(),historyIds=new Set()}={}){
 return checks.length?'review-existing-audit':
  directIds.has(id)||todayIds.has(id)?'review-public-reference':
  otherPath?'review-existing-route':
  historyIds.has(id)?'review-prior-public-reference':'review-public-source';
}
