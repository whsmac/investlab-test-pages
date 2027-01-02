import {jointCoverage} from '../src/phase25/joint-coverage.mjs';

// Repeated training cases are not additional observations. Count exact
// intervals only, separately for each symbol and forecast horizon.
export function caseReuse(rows,h,replay){
 const counts=new Map(),positions=new Map(rows.map((r,i)=>[r.date,i]));
 let n=0,total=0,all=0,repeatOrigins=0;
 for(let i=(rows.length-1)%h;i+h<rows.length;i+=h){
  const r=replay(rows.slice(0,i+1),h);
  if(r.predicted==null)continue;
  const joint=jointCoverage(r.inputs.map(x=>x.id),r.inputs.map(x=>x.comparable),r.caseMasks,r.cases);
  if(!joint||r.windows.length!==r.cases)throw Error('비교 지표 확인');
  n++;
  all+=joint.all;
  let limit=i-19,repeated=false;
  for(const [start,end,outcome] of [...r.windows].sort().reverse()){
   const a=positions.get(start),b=positions.get(end),c=positions.get(outcome);
   if(b-a!==19||c-b!==h||c>=limit)throw Error('사례 기간 확인 '+end);
   limit=a;
   if(counts.has(end))repeated=true;
   counts.set(end,(counts.get(end)??0)+1);
   total++;
  }
  if(repeated)repeatOrigins++;
 }
 return {h,asOf:rows.at(-1).date,n,total,all,distinct:counts.size,repeatOrigins,max:Math.max(0,...counts.values())};
}
