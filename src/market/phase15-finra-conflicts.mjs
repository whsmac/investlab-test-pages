// Review-only editions, not final account observations or replacement rows.
export const FINRA_MAX_PRIOR_REPORTS=8;
export const finraReport=p=>({retrievedAt:p.retrievedAt,additions:p.additions,revisions:p.revisions});
export const finraEditionKey=p=>JSON.stringify([p.additions,p.revisions.map(r=>[r.month,r.previous,r.reported])]);
export const finraCoordinates=p=>new Map([...p.additions,...p.revisions.map(r=>[r.month,r.reported])]);
