// Each unresolved ID has equal weight within its group. Encode the number
// of positive votes in integer units so tied combinations merge exactly.
export function voteMass(unresolved){
 if(!Array.isArray(unresolved)||unresolved.length>47)return null;
 const ids=new Set(),sizes=new Map();
 const gcd=(a,b)=>b?gcd(b,a%b):a;
 let unit=1;
 for(const {id,group,size} of unresolved){
  if(!id||ids.has(id)||!group||!Number.isInteger(size)||size<1||size>47)return null;
  ids.add(id);
  const bucket=sizes.get(group)??{size,count:0};
  if(bucket.size!==size||++bucket.count>size)return null;
  sizes.set(group,bucket);
  unit=unit/gcd(unit,size)*size;
 }
 let mass=new Map([[0,1]]),total=0;
 for(const {size} of unresolved){
  const weight=unit/size,next=new Map(mass);
  total+=weight;
  for(const [n,count] of mass)next.set(n+weight,(next.get(n+weight)??0)+count);
  mass=next;
 }
 return [...mass].map(([n,count])=>({fraction:total?n/total:0,count}));
}

// In jointStudy, changing a sign from down to up shifts the projected
// level upward by its width regardless of the original move's direction.
// Both indices must use the same group denominators and the same signs.
export function sharedAssumptions(results){
 if(results?.length!==2)return null;
 const a=results.find(r=>r.symbol==='NDX'),b=results.find(r=>r.symbol==='SPX');
 if(!a||!b||a.date!==b.date||a.version!==b.version||a.groups!==b.groups||
    ![a,b].every(r=>Number.isFinite(r.base)&&r.base>0&&r.unresolved?.length===r.unset))return null;
 const mass=voteMass(a.unresolved);
 if(!mass||a.unset!==b.unset||a.unresolved.some(r=>!b.unresolved.some(t=>t.id===r.id&&t.group===r.group&&t.size===r.size)))return null;
 const variants=[
  ['기본',r=>r.ranges],['출처 제약 신호 제외',r=>r.withoutGaps?.ranges],
  ['자금 흐름 지속성',r=>r.confirmed?.ranges],['두 조정 동시 적용',r=>r.combined],
  ['SOX 저평가 가정',r=>r.split?.[0]],['SOX 부담 가정',r=>r.split?.[1]]
 ];
 const studies=[];
 for(const [name,get] of variants){
  const x=get(a),y=get(b);
  if(!x||!y)continue;
  if([x,y].some(path=>path.length!==10||path.some((v,i)=>v.session!==i+1||
    ![v.low,v.value,v.high].every(n=>Number.isFinite(n)&&n>0)||v.low>v.value||v.value>v.high)))return null;
  const horizons=[0,4,9].map(i=>{
   const spread=key=>100*(x[i][key]/a.base-y[i][key]/b.base);
   const from=spread('low'),to=spread('high');
   let ndx=0,spx=0,tie=0;
   for(const {fraction,count} of mass){
    const delta=from+(to-from)*fraction;
    if(delta>1e-9)ndx+=count;
    else if(delta< -1e-9)spx+=count;
    else tie+=count;
   }
   return {session:i+1,neutral:spread('value'),low:Math.min(from,to),high:Math.max(from,to),ndx,spx,tie};
  });
  studies.push({name,horizons});
 }
 return studies.length?{date:a.date,unset:a.unset,combinations:2**a.unset,studies}:null;
}
