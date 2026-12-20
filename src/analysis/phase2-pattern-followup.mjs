// D10-2B / 23-231. Same selected historical cohort; no new selection or forecasts.
export const FOLLOWUP_SESSIONS=Object.freeze([1,3,5,10,20,60]);
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const valid=v=>Number.isFinite(v)&&v>-100;
const median=values=>{const s=[...values].sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length%2?s[i]:s[i-1]/2+s[i]/2;};
const EPS=1e-9;
const first=(p,condition)=>{const i=p.findIndex(condition);return i<0?null:i+1;};
function timing(values,n){
 const hit=values.filter(v=>v!==null);
 return {hitCount:hit.length,notReachedCount:n-hit.length,medianSession:hit.length?median(hit):null,minSession:hit.length?Math.min(...hit):null,maxSession:hit.length?Math.max(...hit):null};
}
function boundaries(cases,sessions,band){
 if(!cases.every(m=>Array.isArray(m.historyPathPct)&&m.historyPathPct.length>=2&&m.historyPathPct.every(valid)&&Math.abs(m.historyPathPct.at(-1))<=EPS))return null;
 const lows=[],highs=[],exits=[],details=[];
 for(const m of cases){
  const lo=Math.min(...m.historyPathPct),hi=Math.max(...m.historyPathPct),path=m.futurePathPct.slice(0,sessions);
  const lowAt=first(path,v=>v<lo-EPS),highAt=first(path,v=>v>hi+EPS),exitAt=first(path,v=>Math.abs(v)>band+EPS);
  lows.push(lowAt);highs.push(highAt);exits.push(exitAt);
  details.push({start:m.start,end:m.end,lowPct:lo,highPct:hi,lowAt,highAt,exitAt});
 }
 const n=cases.length;
 return {lowBreak:timing(lows,n),highBreak:timing(highs,n),bandExit:timing(exits,n),sidewaysCount:exits.filter(x=>x===null).length,details,conditionalFrequencyPct:null,validatedSample:false};
}
export function summarizePatternFollowup(result,{sidewaysBandPct=2}={}){
 req(Number.isFinite(sidewaysBandPct)&&sidewaysBandPct>0&&sidewaysBandPct<=20,'횡보 연구범위 오류');
 req(Number.isInteger(result?.horizon)&&result.horizon>=1&&result.horizon<=240&&Array.isArray(result.matches)&&result.matches.length<=20,'후속 연구 자료 범위 오류');
 const cases=result.matches,n=cases.length,seen=new Set();
 for(const m of cases){
  req(typeof m.start==='string'&&typeof m.end==='string'&&typeof m.outcomeEnd==='string'&&m.start<=m.end&&m.end<m.outcomeEnd&&typeof result.queryStart==='string'&&m.outcomeEnd<result.queryStart&&Array.isArray(m.futurePathPct)&&m.futurePathPct.length===result.horizon&&m.futurePathPct.every(valid),'후속 연구 사례 오류');
  if(m.historyPathPct!==undefined)req(Array.isArray(m.historyPathPct)&&m.historyPathPct.length>=2&&m.historyPathPct.length<=240&&m.historyPathPct.every(valid)&&Math.abs(m.historyPathPct.at(-1))<=EPS&&(result.window===undefined||m.historyPathPct.length===result.window),'형성경로 오류');
  const key=m.start+'|'+m.end;req(!seen.has(key),'사례 중복');seen.add(key);
 }
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)req(cases[i].outcomeEnd<cases[j].start||cases[j].outcomeEnd<cases[i].start,'사례 중복 구간');
 return FOLLOWUP_SESSIONS.map(sessions=>{
  const base={sessions,selectedCount:n,count:sessions<=result.horizon?n:0,medianReturnPct:null,minReturnPct:null,maxReturnPct:null,medianMddPct:null,worstMddPct:null,upCount:null,flatCount:null,downCount:null,sidewaysBandPct,boundaryEvents:null,modelEligible:false};
  if(sessions>result.horizon)return {...base,status:'outside-selected-horizon'};
  if(n<3)return {...base,status:'insufficient-cases'};
  const returns=[],drawdowns=[];
  for(const m of cases){
   const path=m.futurePathPct.slice(0,sessions);let peak=1,dd=0;
   for(const v of path){const level=1+v/100;peak=Math.max(peak,level);dd=Math.min(dd,100*(level/peak-1));}
   returns.push(path.at(-1));drawdowns.push(dd);
  }
  return {...base,status:'descriptive-only',medianReturnPct:median(returns),minReturnPct:Math.min(...returns),maxReturnPct:Math.max(...returns),medianMddPct:median(drawdowns),worstMddPct:Math.min(...drawdowns),upCount:returns.filter(x=>x>0).length,flatCount:returns.filter(x=>x===0).length,downCount:returns.filter(x=>x<0).length,boundaryEvents:boundaries(cases,sessions,sidewaysBandPct)};
 });
}
