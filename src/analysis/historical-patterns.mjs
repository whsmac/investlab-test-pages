// Phase 2 research only. Price patterns are not calibrated forecasts.
// All candidate outcome observations must predate the query window.
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const pct=x=>100*(Math.exp(x)-1);
function quantile(values,q){const a=[...values].sort((x,y)=>x-y),i=(a.length-1)*q,k=Math.floor(i);return a[k]+(a[Math.min(k+1,a.length-1)]-a[k])*(i-k);}
export function analyzeHistoricalPatterns(rows,{asOf,priceBasis,window=40,metric="path",features,horizon=20,maxMatches=30,minMatches=20,crashThresholdPct=10,maxDistancePct=8}={}){
 if(!['split_adjusted_close','index_close'].includes(priceBasis))throw Error('분할 조정 종가 기준 확인 필요');
 if(!validDay(asOf)||!Array.isArray(rows)||rows.length>30000||!integer(window,5,120)||!integer(horizon,1,240)||!integer(maxMatches,1,100)||!integer(minMatches,1,maxMatches)||!positive(crashThresholdPct)||crashThresholdPct>=100||!positive(maxDistancePct)||maxDistancePct>100)throw Error('분석 설정 오류');
 // Reject ambiguous history; observations are trading sessions, not calendar days.
 // Do not inspect price values after asOf; even malformed future values cannot influence results.
 const history=[];let prev='';
 for(const r of rows){
  if(!validDay(r?.date)||r.date<=prev)throw Error('시세 날짜 중복 또는 순서 오류');
  prev=r.date;if(r.date>asOf)break;
  if(!positive(r.close))throw Error('과거 종가 오류');
  history.push({date:r.date,close:r.close,breakBefore:r.breakBefore===true});
 }
 const n=history.length,start=n-window;
 if(!['path','trend','risk','wave','factors'].includes(metric))throw Error('비교 방식 확인 필요');
 const base={asOf,observedThrough:history.at(-1)?.date??null,window,horizon,priceBasis,crashThresholdPct,maxDistancePct,minMatches,method:metric==='path'?'log-price-path-rms + daily-return-rms':metric,disclaimer:'유사 사례의 과거 관측 빈도이며 미래 확률이나 매매 신호가 아닙니다.'};
 if(start<window+horizon)return {...base,status:'INSUFFICIENT_HISTORY',candidateCount:0,matchCount:0,matches:[],statistics:null};
 // Reject stale current observations and clearly broken session coverage.
 if(Date.parse(asOf)-Date.parse(history.at(-1).date)>7*86400000)return {...base,status:'STALE_HISTORY',candidateCount:0,matchCount:0,matches:[],statistics:null};
 const log=history.map(r=>Math.log(r.close));
 const broken=[0];
 for(let i=1;i<n;i++)broken.push(broken[i-1]+Number(history[i].breakBefore||Date.parse(history[i].date)-Date.parse(history[i-1].date)>7*86400000));
 const continuous=(a,b)=>broken[a]===broken[b];
 if(!continuous(start,n-1))return {...base,status:'MISSING_QUERY_SESSIONS',candidateCount:0,matchCount:0,matches:[],statistics:null};
 // Each descriptor uses only the matching window, never the outcome.
 function descriptor(a){
  const end=a+window-1;
  if(metric==='factors')return features(history[a].date,history[end].date,log[end]-log[a]);
  if(metric==='wave'){
   // Four completed legs. No future turning point is used.
   const at=i=>log[a+Math.floor((window-1)*i/4)];
   return [1,2,3,4].map(i=>at(i)-at(i-1));
  }
  if(metric==='trend')return [log[end]-log[a],log[end]-log[Math.max(a,end-5)]];
  let peak=log[a],drawdown=0,variance=0;
  const drift=(log[end]-log[a])/(window-1);
  for(let k=a+1;k<=end;k++){
   peak=Math.max(peak,log[k]);
   drawdown=Math.max(drawdown,peak-log[k]);
   variance+=(log[k]-log[k-1]-drift)**2;
  }
  return [Math.sqrt(variance),drawdown];
 }
 const target=metric==='path'?null:descriptor(start);
 const candidates=[];let candidateCount=0;
 for(let a=0;a+window-1+horizon<start;a++){
  const end=a+window-1,out=end+horizon;
  if(!continuous(a,out))continue;
  candidateCount++;
  if(target){
   const values=descriptor(a);
   const distancePct=100*Math.hypot(...values.map((x,i)=>x-target[i]));
   if(distancePct<=maxDistancePct)candidates.push({a,end,out,distancePct});
   continue;
  }
  let p=0,d=0;
  for(let k=1;k<window;k++){
   const u=(log[a+k]-log[a])-(log[start+k]-log[start]);
   const v=(log[a+k]-log[a+k-1])-(log[start+k]-log[start+k-1]);
   p+=u*u;d+=v*v;
  }
  // Quantize below meaningful price precision so floating-point noise cannot
  // reorder mathematically equivalent windows under rescaling.
  const distancePct=Math.round(1e9*100*(.7*Math.sqrt(p/(window-1))+.3*Math.sqrt(d/(window-1))))/1e9;
  if(distancePct<=maxDistancePct)candidates.push({a,end,out,distancePct});
 }
 candidates.sort((x,y)=>x.distancePct-y.distancePct||y.end-x.end);
 const chosen=[];
 for(const c of candidates){
  if(chosen.some(x=>c.a<=x.out&&c.out>=x.a))continue;
  chosen.push(c);if(chosen.length>=maxMatches)break;
 }
 const matches=chosen.map(({a,end,out,distancePct})=>{
  let trough=0,peak=0,drawdown=0;
  const future=[];
  for(let i=end+1;i<=out;i++){
   const r=log[i]-log[end];trough=Math.min(trough,r);peak=Math.max(peak,r);drawdown=Math.min(drawdown,r-peak);future.push(pct(r));
  }
  return {start:history[a].date,end:history[end].date,outcomeEnd:history[out].date,distancePct,forwardReturnPct:pct(log[out]-log[end]),worstFromStartPct:pct(trough),maxDrawdownPct:pct(drawdown),crashObserved:pct(trough)<=-crashThresholdPct,historyPathPct:log.slice(a,end+1).map(v=>pct(v-log[end])),futurePathPct:future};
 });
 const result={...base,queryPathPct:log.slice(start).map(v=>pct(v-log[n-1])),candidateCount,withinDistanceCount:candidates.length,matchCount:matches.length,matches};
 if(matches.length<minMatches)return {...result,status:'INSUFFICIENT_MATCHES',statistics:null};
 const returns=matches.map(m=>m.forwardReturnPct),count=matches.filter(m=>m.crashObserved).length;
 return {...result,status:'RESEARCH_ONLY',statistics:{crashCount:count,observedCrashFrequencyPct:100*count/matches.length,positiveCount:returns.filter(x=>x>0).length,medianReturnPct:quantile(returns,.5),p10ReturnPct:quantile(returns,.1),p90ReturnPct:quantile(returns,.9),medianWorstFromStartPct:quantile(matches.map(m=>m.worstFromStartPct),.5),medianPathPct:Array.from({length:horizon},(_,i)=>quantile(matches.map(m=>m.futurePathPct[i]),.5))}};
}
