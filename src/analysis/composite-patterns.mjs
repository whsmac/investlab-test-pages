// Frozen V2 hypothesis; fixed scales/weights, no fitting on evaluation outcomes.
// Research only. Each feature is available at the corresponding closing session.
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const valid=d=>typeof d==='string'&&DAY.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const rms=a=>Math.sqrt(mean(a.map(x=>x*x)));
const sd=a=>{const m=mean(a);return rms(a.map(x=>x-m));};
const pct=x=>100*Math.expm1(x);
const gap=(a,b)=>Date.parse(b)-Date.parse(a)>7*86400000;
export const COMPOSITE_V2=Object.freeze({lookback:60,window:40,horizon:20,minMatches:20,maxMatches:30,maxDistance:2.5,crashThresholdPct:10,alertThresholdPct:30,market:'NDX'});
export function checkedPrefix(rows,asOf){
 if(!Array.isArray(rows)||rows.length>30000||!valid(asOf))throw Error('invalid history');
 const a=[];let prev='';
 for(const r of rows){if(!valid(r?.date)||r.date<=prev)throw Error('invalid date order');if(r.date>asOf)break;if(typeof r.close!=='number'||!Number.isFinite(r.close)||r.close<=0)throw Error('invalid close');a.push(r);prev=r.date;}
 return a;
}
export function makeFeatures(target,market){
 const n=target.length,log=target.map(x=>Math.log(x.close)),marketMap=new Map(market.map(r=>[r.date,Math.log(r.close)]));
 const m=target.map(r=>marketMap.get(r.date)??null),features=Array(n).fill(null),breaks=[0];
 for(let i=1;i<n;i++)breaks.push(breaks[i-1]+Number(gap(target[i-1].date,target[i].date)));
 for(let i=59;i<n;i++){
  const a=i-59;if(breaks[i]!==breaks[a]||m.slice(a,i+1).some(x=>x===null))continue;
  const recent=log.slice(i-39,i+1),marketRecent=m.slice(i-39,i+1);
  const ret=recent.slice(1).map((v,j)=>v-recent[j]),mr=marketRecent.slice(1).map((v,j)=>v-marketRecent[j]);
  const vol=Math.max(sd(ret),.001),marketVol=Math.max(sd(mr),.001);
  const short=sd(ret.slice(-19)),draw=log[i]-Math.max(...recent);
  // Shape is normalized by realized volatility and duration. Actual risk is retained separately.
  const shape=recent.map(v=>(v-recent[0])/(vol*Math.sqrt(39)));
  const values=[
   Math.log(vol/.01),Math.log(Math.max(short,.001)/vol),
   (log[i]-mean(log.slice(i-19,i+1)))/(.05),
   (log[i]-mean(log.slice(i-59,i+1)))/(.12),
   ((log[i]-log[i-19])-(m[i]-m[i-19]))/.08,
   (m[i]-m[i-39])/.08,Math.log(marketVol/.01),draw/.10
  ];
  features[i]={shape,values,vol};
 }
 return {target,features,log,breaks};
}
function dist(a,b){
 const shape=rms(a.shape.map((v,i)=>v-b.shape[i]));
 const regime=rms(a.values.map((v,i)=>v-b.values[i]));
 return Math.round((.45*shape+.55*regime)*1e9)/1e9;
}
export function outcome(p,end,horizon,threshold){
 let low=0,lead=null;
 for(let i=1;i<=horizon;i++){const r=pct(p.log[end+i]-p.log[end]);low=Math.min(low,r);if(lead===null&&r<=-threshold)lead=i;}
 return {crashObserved:lead!==null,lead,worstFromStartPct:low,forwardReturnPct:pct(p.log[end+horizon]-p.log[end])};
}
function at(p,i){
 const c=COMPOSITE_V2,q=p.features[i],start=i-c.lookback+1;
 const base={observedThrough:p.target[i]?.date??null,method:'composite-v2-frozen',matchCount:0,matches:[],statistics:null};
 if(!q||start<c.lookback+c.horizon)return {...base,status:'INSUFFICIENT_HISTORY_OR_ALIGNMENT'};
 const candidates=[];
 // Candidate's entire 60-session feature window and 20-session outcome
 // must end strictly before the current 60-session feature window.
 for(let end=c.lookback-1;end+c.horizon<start;end++){
  if(!p.features[end]||p.breaks[end-c.lookback+1]!==p.breaks[end+c.horizon])continue;
  const distance=dist(q,p.features[end]);if(distance<=c.maxDistance)candidates.push({end,distance});
 }
 candidates.sort((a,b)=>a.distance-b.distance||b.end-a.end);
 const chosen=[];
 for(const x of candidates){
  if(chosen.some(y=>x.end-c.lookback+1<=y.end+c.horizon&&x.end+c.horizon>=y.end-c.lookback+1))continue;
  chosen.push(x);if(chosen.length>=c.maxMatches)break;
 }
 const matches=chosen.map(x=>({start:p.target[x.end-c.lookback+1].date,end:p.target[x.end].date,outcomeEnd:p.target[x.end+c.horizon].date,distance:x.distance,...outcome(p,x.end,c.horizon,c.crashThresholdPct)}));
 const result={...base,matchCount:matches.length,matches,withinDistanceCount:candidates.length,features:{realizedVolPct:q.vol*100,marketRelative20:q.values[4]*8,trend20:q.values[2]*5,trend60:q.values[3]*12}};
 if(matches.length<c.minMatches)return {...result,status:'INSUFFICIENT_MATCHES'};
 return {...result,status:'RESEARCH_ONLY',statistics:{observedCrashFrequencyPct:100*matches.filter(x=>x.crashObserved).length/matches.length}};
}
export function analyzeComposite(target,market,{asOf}={}){
 const a=checkedPrefix(target,asOf),b=checkedPrefix(market,asOf);
 if(!a.length||!b.length||Date.parse(asOf)-Date.parse(a.at(-1).date)>7*86400000||a.at(-1).date!==b.at(-1).date)return {status:'STALE_OR_UNALIGNED',statistics:null,matchCount:0,matches:[]};
 return at(makeFeatures(a,b),a.length-1);
}
export function compositeWalkForward(target,market,{asOf,startDate='2020-01-01'}={}){
 if(!valid(startDate))throw Error('invalid evaluation date');
 const c=COMPOSITE_V2,p=makeFeatures(checkedPrefix(target,asOf),checkedPrefix(market,asOf)),outcomes=[];let total=0;
 // Match V1 evaluation grid: first eligible 40-session observation, then every 20.
 for(let i=c.window-1;i+c.horizon<p.target.length;i++){
  if(p.target[i].date<startDate)continue;
  total++;
  const r=at(p,i);
  if(r.statistics&&p.breaks[i]===p.breaks[i+c.horizon]){
   const actual=outcome(p,i,c.horizon,c.crashThresholdPct),frequency=r.statistics.observedCrashFrequencyPct;
   // Additional baseline: past outcomes in comparable volatility regimes.
   // Nonoverlapping 20-session outcomes; baseline training ends before query window.
   let n=0,hits=0,all=0,allHits=0;
   for(let e=i-c.lookback-c.horizon;e>=c.lookback-1;e-=c.horizon){
    if(!p.features[e]||p.breaks[e-c.lookback+1]!==p.breaks[e+c.horizon])continue;
    const hit=Number(outcome(p,e,c.horizon,c.crashThresholdPct).crashObserved);all++;allHits+=hit;
    if(Math.abs(Math.log(p.features[e].vol/p.features[i].vol))<=Math.log(1.5)){n++;hits+=hit;}
   }
   if(all>=c.minMatches&&n>=c.minMatches)outcomes.push({date:p.target[i].date,through:p.target[i+c.horizon].date,frequency,baselineFrequency:100*allHits/all,volatilityFrequency:100*hits/n,actual:Number(actual.crashObserved),lead:actual.lead,alert:frequency>=c.alertThresholdPct,baselineAlert:100*allHits/all>=c.alertThresholdPct,volatilityAlert:100*hits/n>=c.alertThresholdPct,matchCount:r.matchCount,baselineCount:all,volatilityCount:n});
  }
  i+=c.horizon-1;
 }
 return {total,eligible:outcomes.length,coverage:total?outcomes.length/total:null,outcomes,researchOnly:true};
}
export function scoreResearch(rows,field){
 let tp=0,fp=0,tn=0,fn=0,brier=0,lead=0;
 for(const r of rows){
  const p=r[field];if(!Number.isFinite(p)||p<0||p>100||![0,1].includes(r.actual))throw Error('invalid evaluation row');
  const alert=p>=COMPOSITE_V2.alertThresholdPct;
  if(alert&&r.actual){tp++;lead+=r.lead;}else if(alert)fp++;else if(r.actual)fn++;else tn++;
  brier+=(p/100-r.actual)**2;
 }
 const rate=(n,d)=>d?Math.round(n/d*1e6)/1e6:null;
 return {tp,fp,tn,fn,precision:rate(tp,tp+fp),recall:rate(tp,tp+fn),falsePositiveRate:rate(fp,fp+tn),brier:rate(brier,rows.length),meanLeadSessions:rate(lead,tp)};
}
export function pairedComparison(v1,v2){
 const old=new Map(v1.outcomes.map(x=>[x.date,x])),rows=[];
 for(const x of v2.outcomes){const y=old.get(x.date);if(!y)continue;if(x.through!==y.through||x.actual!==y.actual||x.lead!==y.lead)throw Error('paired outcome mismatch');rows.push({...x,v1Frequency:y.frequency});}
 return {eligible:rows.length,coverage:v2.total?rows.length/v2.total:null,v1:scoreResearch(rows,'v1Frequency'),v2:scoreResearch(rows,'frequency'),unconditional:scoreResearch(rows,'baselineFrequency'),volatility:scoreResearch(rows,'volatilityFrequency')};
}

// V3: expanding-window regularized logistic regression. No parameter tuning
// on the already inspected evaluation period. Standardization is train-only.
export const LOGISTIC_V3=Object.freeze({minTraining:60,minClass:5,lambda:.02,iterations:200,learningRate:.15,clip:5});
const logistic=z=>1/(1+Math.exp(-Math.max(-35,Math.min(35,z))));
const clip=x=>Math.max(-LOGISTIC_V3.clip,Math.min(LOGISTIC_V3.clip,x));
export function trainLogistic(samples,query){
 const c=LOGISTIC_V3,n=samples.length,pos=samples.reduce((s,x)=>s+x.y,0);
 if(n<c.minTraining||pos<c.minClass||n-pos<c.minClass)return null;
 const k=query.length,mu=Array.from({length:k},(_,j)=>mean(samples.map(s=>s.x[j]))),sigma=Array.from({length:k},(_,j)=>Math.max(sd(samples.map(s=>s.x[j])),1e-6));
 const norm=a=>a.map((v,j)=>clip((v-mu[j])/sigma[j]));
 const a=samples.map(s=>({x:norm(s.x),y:s.y}));
 let bias=Math.log((pos+.5)/(n-pos+.5)),w=Array(k).fill(0);
 for(let iter=0;iter<c.iterations;iter++){
  let db=0;const dw=Array(k).fill(0);
  for(const s of a){const error=logistic(bias+s.x.reduce((sum,v,j)=>sum+v*w[j],0))-s.y;db+=error;for(let j=0;j<k;j++)dw[j]+=error*s.x[j];}
  bias-=c.learningRate*db/n;for(let j=0;j<k;j++)w[j]-=c.learningRate*(dw[j]/n+c.lambda*w[j]);
 }
 const q=norm(query),frequency=100*logistic(bias+q.reduce((s,x,j)=>s+x*w[j],0));
 return {frequency,trainingCount:n,trainingEvents:pos};
}
function logisticAt(p,i){
 const c=COMPOSITE_V2,q=p.features[i],base={status:'INSUFFICIENT_TRAINING',observedThrough:p.target[i]?.date??null,statistics:null,trainingCount:0};
 if(!q)return base;
 const training=[];let latestTrainingOutcome=null;
 // Disjoint training outcome windows, all completed before current feature window.
 for(let e=i-c.lookback-c.horizon;e>=c.lookback-1;e-=c.horizon){
  if(!p.features[e]||p.breaks[e-c.lookback+1]!==p.breaks[e+c.horizon])continue;
  if(latestTrainingOutcome===null)latestTrainingOutcome=p.target[e+c.horizon].date;
  training.push({x:p.features[e].values,y:Number(outcome(p,e,c.horizon,c.crashThresholdPct).crashObserved)});
 }
 const result=trainLogistic(training,q.values);
 return result?{...base,...result,status:'RESEARCH_ONLY',statistics:{experimentalScorePct:result.frequency},latestTrainingOutcome}: {...base,trainingCount:training.length,latestTrainingOutcome};
}
export function analyzeLogistic(target,market,{asOf}={}){
 const a=checkedPrefix(target,asOf),b=checkedPrefix(market,asOf);
 if(!a.length||!b.length||Date.parse(asOf)-Date.parse(a.at(-1).date)>7*86400000||a.at(-1).date!==b.at(-1).date)return {status:'STALE_OR_UNALIGNED',statistics:null};
 return logisticAt(makeFeatures(a,b),a.length-1);
}
export function logisticWalkForward(target,market,{asOf,startDate='2020-01-01'}={}){
 if(!valid(startDate))throw Error('invalid evaluation date');
 const c=COMPOSITE_V2,p=makeFeatures(checkedPrefix(target,asOf),checkedPrefix(market,asOf)),outcomes=[];let total=0;
 for(let i=c.window-1;i+c.horizon<p.target.length;i++){
  if(p.target[i].date<startDate)continue;
  total++;
  const r=logisticAt(p,i);
  if(r.statistics&&p.breaks[i]===p.breaks[i+c.horizon]){
   const actual=outcome(p,i,c.horizon,c.crashThresholdPct);
   outcomes.push({date:p.target[i].date,through:p.target[i+c.horizon].date,frequency:r.frequency,actual:Number(actual.crashObserved),lead:actual.lead,trainingCount:r.trainingCount,trainingEvents:r.trainingEvents,latestTrainingOutcome:r.latestTrainingOutcome});
  }
  i+=c.horizon-1;
 }
 return {total,eligible:outcomes.length,coverage:total?outcomes.length/total:null,outcomes,researchOnly:true};
}
export function compareLogistic(v2,v3){
 const prior=new Map(v2.outcomes.map(x=>[x.date,x])),rows=[];
 for(const x of v3.outcomes){const y=prior.get(x.date);if(!y)continue;if(x.actual!==y.actual||x.through!==y.through||x.lead!==y.lead)throw Error('paired outcome mismatch');rows.push({...y,v3Frequency:x.frequency});}
 return {eligible:rows.length,coverage:v3.total?rows.length/v3.total:null,v2:scoreResearch(rows,'frequency'),v3:scoreResearch(rows,'v3Frequency'),unconditional:scoreResearch(rows,'baselineFrequency'),volatility:scoreResearch(rows,'volatilityFrequency')};
}
