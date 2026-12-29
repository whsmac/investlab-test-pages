// All observed alternatives for one date. Existing two-report handoffs remain readable.
// Values are private review candidates, never a recurring-write input.
export const FNG_MAX_PRIOR_REPORTS=16;
const key=r=>JSON.stringify(r.rows);
export function fngReports(p){
 const prior=p.previousRows?[{rows:p.previousRows,source:p.previousSource??null,retrievedAt:p.previousRetrievedAt??null}]:[];
 return [...prior,...(p.additionalReports??[]),{rows:p.rows,source:p.source,retrievedAt:p.retrievedAt}];
}
export function fngDistinctReports(reports){
 const seen=new Set();
 return reports.filter(r=>{const k=key(r);if(seen.has(k))return false;seen.add(k);return true;});
}
export function fngConflictFields(current,reports){
 const previous=fngDistinctReports(reports).filter(r=>key(r)!==key(current));
 if(!previous.length||previous.length>FNG_MAX_PRIOR_REPORTS)throw Error('fng-conflict-capacity');
 return {previousRows:previous[0].rows,previousSource:previous[0].source,previousRetrievedAt:previous[0].retrievedAt,
  additionalReports:previous.slice(1).map(({rows,source,retrievedAt})=>({rows,source,retrievedAt})),
  status:'same-date-conflict',writeInput:null};
}
