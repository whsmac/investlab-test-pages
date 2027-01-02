import {jointLoss,overshoot} from '../src/phase25/hold-loss.mjs';
// Compare only identical forecast origins, maturity dates and reported prices.
// The comparison is diagnostic. It must not feed back into model selection.
export function commonSample(series,ids,h,compareThree=false){
 const sets=ids.map(id=>{
  const row=series.find(r=>r.id===id&&r.horizon===h);
  const map=new Map(row.samples.map(s=>[s.asOf,s]));
  if(map.size!==row.samples.length)throw Error('중복 모의 기준일');
  return map;
 });
 const samples=[];
 for(const [origin,first] of sets[0]){
  const points=sets.map(m=>m.get(origin));
  if(points.some(v=>!v))continue;
  if(points.some(p=>p.date!==first.date||p.base!==first.base||p.actual!==first.actual||
    ![p.base,p.actual,p.predicted].every(x=>Number.isFinite(x)&&x>0)))throw Error('공통 종가 불일치');
  samples.push(points);
 }
 const n=samples.length;
 if(!n)return {h,n};
 const mean=fn=>Number((samples.reduce((s,row)=>s+fn(row),0)/n).toFixed(4));
 const diagnostic=compareThree?{jointLosses:samples.filter(row=>
  jointLoss(row[0].base,row[0].actual,row.map(p=>p.predicted)).lost).length}:{};
 return {h,n,...diagnostic,hold:mean(([p])=>100*Math.abs(p.base/p.actual-1)),
  scores:ids.map((id,i)=>({id,
   ...(compareThree?{overshoots:samples.filter(row=>{
    const {base,predicted,actual}=row[i];
    return overshoot(base,predicted,actual).lost;
   }).length}:{}),
   hits:samples.filter(row=>{const p=row[i];return Math.sign(p.predicted-p.base)===Math.sign(p.actual-p.base)}).length,
   error:mean(row=>100*Math.abs(row[i].predicted/row[i].actual-1))}))};
}
