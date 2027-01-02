import {periodScore} from './phase25-period-score.mjs';
import {commonSample} from './phase25-common-sample.mjs';

// All forecasts at an origin must share the same base and maturity close.
// Rank each block before looking at the next block. No signal is issued.
export function scoreBlock(series,h,from,through,usage,reference){
 const ids=series.map(v=>v.id);
 if(ids.length!==9||new Set(ids).size!==9)throw Error('후보 중복');
 const group=series.map(v=>({...v,samples:v.samples.filter(r=>r.asOf>=from&&r.date<=through)}));
 const common=commonSample(group,ids,h);
 const down=commonSample(group.map(v=>({...v,samples:v.samples.filter(r=>r.actual<r.base)})),ids,h);
 const up=commonSample(group.map(v=>({...v,samples:v.samples.filter(r=>r.actual>r.base)})),ids,h).n;
 const scores=(common.scores??[]).map(s=>{
  const row=down.scores?.find(r=>r.id===s.id);
  const points=periodScore({samples:{length:common.n},hits:s.hits,mape:s.error,holdMape:common.hold,ready:true},h);
  return {...s,points:+points.toFixed(3),fallHits:row?.hits??0,fallError:row?.error??null};
 }).sort((a,b)=>b.points-a.points||a.id.localeCompare(b.id));
 for(const s of scores)s.rank=1+scores.filter(v=>v.points>s.points).length;
 return {from,through,n:common.n,up,hold:common.hold,falls:down.n,fallHold:down.hold,scores,usage,reference};
}
