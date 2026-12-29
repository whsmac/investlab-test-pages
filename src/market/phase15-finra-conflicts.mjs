// Review-only editions, not final account observations or replacement rows.
export const FINRA_MAX_PRIOR_REPORTS=8;
export const finraReport=p=>({retrievedAt:p.retrievedAt,additions:p.additions,revisions:p.revisions});
export const finraEditionKey=p=>JSON.stringify([p.additions,p.revisions.map(r=>[r.month,r.previous,r.reported])]);
export const finraCoordinates=p=>new Map([...p.additions,...p.revisions.map(r=>[r.month,r.reported])]);

// Older published tables are retained independently of the latest staged months.
export const FINRA_MAX_OLDER_REPORTS=8;
export const finraLatestMonth=p=>p.additions[0]?.[0]??null;
export function validFinraOlderTimes(p,at){
 const rows=p?.olderReports??[],valid=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
 return Array.isArray(rows)&&rows.length<=FINRA_MAX_OLDER_REPORTS&&rows.every((r,i)=>valid(r?.retrievedAt)&&r.retrievedAt<=at&&(!i||rows[i-1].retrievedAt<=r.retrievedAt)&&Array.isArray(r.additions)&&Array.isArray(r.revisions));
}
