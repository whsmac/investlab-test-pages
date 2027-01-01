import {weightedMedian} from './tracker-model.mjs';
import {agreement,proposal} from '../analysis/phase25-market-forecast.mjs';

// Keep the original match set and weights fixed. Never reapply the later
// market or calendar adjustments to a potentially reversed direction.
export function caseReview(cases,weights){
 if(!cases||cases.length<3||cases.length!==weights?.length||
    !weights.every(w=>Number.isFinite(w)&&w>0)||
    cases.some(c=>c.futurePathPct?.length!==proposal.horizon||!c.futurePathPct.every(Number.isFinite)))return null;
 const sum=weights.reduce((a,b)=>a+b,0);
 const shares=weights.map(w=>w/sum);
 const horizons=[1,5,10].map(session=>{
  const values=cases.map(c=>c.futurePathPct[session-1]);
  const score=(v,w)=>weightedMedian(v,w)*agreement(v,w);
  const original=score(values,weights);
  const drops=values.map((_,i)=>{
   const keep=(_,j)=>j!==i;
   return score(values.filter(keep),weights.filter(keep));
  });
  return {session,original,low:Math.min(...drops),high:Math.max(...drops),
   reversals:drops.filter(r=>r*original<0).length};
 });
 return {count:cases.length,topThree:shares.sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0),horizons};
}

// Weights are parallel to the model's original case order, not the date picker.
export function caseShares(cases,weights){
 if(!cases?.length||!Array.isArray(weights)||weights.length!==cases.length||
    !weights.every(w=>Number.isFinite(w)&&w>0))return;
 const total=weights.reduce((sum,w)=>sum+w,0);
 if(!Number.isFinite(total))return;
 const shares=new Map();
 for(const [i,c] of cases.entries()){
  if(!c.end||shares.has(c.end))return;
  shares.set(c.end,{weight:weights[i],percent:100*weights[i]/total});
 }
 return shares;
}
