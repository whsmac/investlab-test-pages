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

// Compare stored case multipliers, not normalized portfolio weights.
// Only match identical windows. A change in the pool would confound the result.
export function declineContrast(a,b){
 if(!a?.compareMoves||!b?.compareMoves||!!a.downside===!!b.downside)return null;
 const [before,after]=a.downside?[b,a]:[a,b];
 if(!Array.isArray(before.cases)||!Array.isArray(after.cases)||!before.cases.length||
    before.cases.length!==after.cases.length)return null;
 const rows=new Map(before.cases.map(c=>[c?.end,c]));
 const changes=[];
 for(const c of after.cases){
  const p=rows.get(c?.end);
  if(!p||!c?.end||!c.start||p.start!==c.start||![c.factor,p.factor].every(Number.isFinite))return null;
  rows.delete(c.end);
  const d=c.leadership?.downside;
  const ratio=d?d.consistency:1;
  if(!Number.isFinite(ratio)||ratio<0||ratio>1||
     Math.abs(c.factor-(.75+(p.factor-.75)*ratio))>1e-10)return null;
  if(Math.abs(c.factor-p.factor)>1e-10)changes.push({end:c.end,before:p.factor,after:c.factor});
 }
 changes.sort((x,y)=>Math.abs(y.after-y.before)-Math.abs(x.after-x.before));
 return {total:after.cases.length,changed:changes.length,largest:changes[0]};
}

export function declineText({total,changed,largest}){
 return '제안 v120 · 동반 하락 시점 반영 전후 같은 사례 '+total+'개 중 '+changed+'개의 배율이 중립 0.75에 가까워졌습니다.'+
  (largest?' 최대 변화 구간의 기준일 '+largest.end+' · '+largest.before.toFixed(4)+' → '+largest.after.toFixed(4)+'배.':'');
}
