// Use the existing reserved cohort. A model ID does not attest to the input data or weights.
export function derivativePairs(review,{atIssueOnly=false}={}){
 const selected=new Set(review.metrics.map(m=>m.modelId));
 const periods=review.paired.filter(p=>!atIssueOnly||p.timing==='at-issue');
 return [['A','E'],['D','F']].filter(([,candidate])=>selected.has(candidate)).map(([reference,candidate])=>{
  const base={reference,candidate,n:0,rows:[],meanGain:null,attributionVerified:false,modelEligible:false};
  if(!selected.has(reference))return {...base,status:'missing-reference'};
  if(!periods.length)return {...base,status:'empty'};
  const groups=[new Set(),new Set()];
  const rows=[];
  let improved=0,worse=0,referenceOnly=0,candidateOnly=0,total=0;
  for(const p of periods){
   const [a,b]=[reference,candidate].map((id,i)=>{
    const e=p.errors.find(x=>x.modelId===id);
    groups[i].add(JSON.stringify([e.modelVersion,e.parametersHash]));
    return e;
   });
   const before=Math.abs(a.errorPctPoints),after=Math.abs(b.errorPctPoints),gain=before-after;
   total+=gain;
   if(![before,after,total].every(Number.isFinite))return {...base,status:'invalid'};
   if(gain>1e-9)improved++;
   if(gain< -1e-9)worse++;
   if(a.directionMatch&&!b.directionMatch)referenceOnly++;
   if(!a.directionMatch&&b.directionMatch)candidateOnly++;
   rows.push({baseDate:p.baseDate,targetDate:p.targetDate,timing:p.timing,before,after,gain,
    referenceVersion:a.modelVersion,candidateVersion:b.modelVersion,referenceHit:a.directionMatch,candidateHit:b.directionMatch});
  }
  const n=rows.length;
  if(groups.some(g=>g.size>1))return {...base,status:'mixed',rows,n};
  return {...base,rows,n,status:'local',meanGain:total/n,improved,worse,equal:n-improved-worse,referenceOnly,candidateOnly};
 });
}
