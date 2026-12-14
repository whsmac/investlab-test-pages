// D10-2B / 23-231. Same selected historical cohort; no new selection or forecasts.
export const FOLLOWUP_SESSIONS=Object.freeze([1,3,5,10,20,60]);
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const valid=v=>Number.isFinite(v)&&v>-100;
const median=values=>{const s=[...values].sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length%2?s[i]:s[i-1]/2+s[i]/2;};
export function summarizePatternFollowup(result){
 req(Number.isInteger(result?.horizon)&&result.horizon>=1&&result.horizon<=240&&Array.isArray(result.matches)&&result.matches.length<=20,'후속 연구 자료 범위 오류');
 const cases=result.matches,n=cases.length,seen=new Set();
 for(const m of cases){
  req(typeof m.start==='string'&&typeof m.end==='string'&&typeof m.outcomeEnd==='string'&&m.start<=m.end&&m.end<m.outcomeEnd&&typeof result.queryStart==='string'&&m.outcomeEnd<result.queryStart&&Array.isArray(m.futurePathPct)&&m.futurePathPct.length===result.horizon&&m.futurePathPct.every(valid),'후속 연구 사례 오류');
  const key=m.start+'|'+m.end;req(!seen.has(key),'사례 중복');seen.add(key);
 }
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)req(cases[i].outcomeEnd<cases[j].start||cases[j].outcomeEnd<cases[i].start,'사례 중복 구간');
 return FOLLOWUP_SESSIONS.map(sessions=>{
  const base={sessions,selectedCount:n,count:sessions<=result.horizon?n:0,medianReturnPct:null,minReturnPct:null,maxReturnPct:null,medianMddPct:null,worstMddPct:null,upCount:null,flatCount:null,downCount:null,modelEligible:false};
  if(sessions>result.horizon)return {...base,status:'outside-selected-horizon'};
  if(n<3)return {...base,status:'insufficient-cases'};
  const returns=[],drawdowns=[];
  for(const m of cases){
   const path=m.futurePathPct.slice(0,sessions);let peak=1,dd=0;
   for(const v of path){const level=1+v/100;peak=Math.max(peak,level);dd=Math.min(dd,100*(level/peak-1));}
   returns.push(path.at(-1));drawdowns.push(dd);
  }
  return {...base,status:'descriptive-only',medianReturnPct:median(returns),minReturnPct:Math.min(...returns),maxReturnPct:Math.max(...returns),medianMddPct:median(drawdowns),worstMddPct:Math.min(...drawdowns),upCount:returns.filter(x=>x>0).length,flatCount:returns.filter(x=>x===0).length,downCount:returns.filter(x=>x<0).length};
 });
}
