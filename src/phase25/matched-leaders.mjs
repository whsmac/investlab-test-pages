import {directionBalance} from './direction-balance.mjs';
// Subset the nine-way comparison itself. The older five-way table has
// different maturities, so its errors cannot be subtracted here.
const original=new Set(['risk','path','trend','wave','consensus']);
export function matchedLeaders(c){
 if(!c?.n||c.scores?.length!==9||new Set(c.scores.map(v=>v.id)).size!==9)return;
 const base=c.scores.filter(v=>original.has(v.id));
 if(base.length!==original.size)return;
 const first=rows=>rows.filter(v=>v.error===rows[0].error&&v.hits===rows[0].hits);
 const best=first(c.scores),prior=first(base);
 return {best,prior,errorGain:+(prior[0].error-best[0].error).toFixed(4),
  hitChange:best[0].hits-prior[0].hits,
  superior:c.scores.filter(v=>v.error<c.hold&&v.hits>c.up)};
}

// Only binary realised samples allow recovering upward hits from total hits.
// Rank on integer numerators to keep ties independent of display rounding.
export function balancedRanks(c){
 if(!c?.up||!c.falls||c.up+c.falls!==c.n)return;
 const rows=c.scores.map(({id,hits,fallHits})=>{
  const riseHits=hits-fallHits;
  const score=riseHits*c.falls+fallHits*c.up;
  return {id,riseHits,score,percent:directionBalance({up:c.up,down:c.falls,upHits:riseHits,downHits:fallHits}).toFixed(1)};
 });
 return new Map(rows.map(v=>[v.id,{...v,place:1+rows.filter(x=>x.score>v.score).length}]));
}
