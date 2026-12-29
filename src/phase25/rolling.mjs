// Proposed distance weighting. Distances contain only the two comparison
// windows, never the subsequent returns used to construct the forecast.
export function proximityWeights(matches,weights){
 if(!matches.length||matches.length!==weights.length||
   matches.some(r=>!Number.isFinite(r.distancePct)||r.distancePct<0)||
   weights.some(w=>!Number.isFinite(w)||w<=0))throw Error('유사 구간 거리 확인 필요');
 const distances=matches.map(r=>r.distancePct).sort((a,b)=>a-b);
 const mid=Math.floor(distances.length/2);
 const scale=(distances[mid]+distances[Math.floor((distances.length-1)/2)])/2;
 return weights.map((w,i)=>{
  const d=matches[i].distancePct;
  return w*(d===0?1:.5+.5*scale/(scale+d));
 });
}
