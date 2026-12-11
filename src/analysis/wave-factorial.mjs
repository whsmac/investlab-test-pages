// Offline factorial comparison on one common candidate pool. No calibrated predictions.
import {analyzeWaves} from './wave-research.mjs';
import {attachShortEnvironment,ENV_POLICY,distances} from './short-environment-matching.mjs';
import {REQUESTED_MA_PERIODS} from './technical-patterns.mjs';
const req=(x,m)=>{if(!x)throw Error(m)};
const finite=Number.isFinite,mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const q=(a,p)=>{const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*p,k=Math.floor(i);return s[k]+(s[Math.min(k+1,s.length-1)]-s[k])*(i-k)};
export const FACTORIAL_POLICY=Object.freeze({version:'wave-factorial-v1',thresholdPct:5,waveLogRatioScale:2,models:Object.freeze({A:Object.freeze([1,0,0]),B:Object.freeze([.75,.25,0]),C:Object.freeze([.75,0,.25]),D:Object.freeze([.5,.25,.25])}),minMatches:ENV_POLICY.minMatches,maxMatches:ENV_POLICY.maxMatches,maxDistance:ENV_POLICY.maxDistance});
export function attachCausalWaveVectors(input){
 const w=analyzeWaves({...input,thresholdPct:5}),out=new Map(),byDate=new Map(input.rows.map((r,i)=>[r.date,i]));
 const vector=legs=>{
  const up=legs.UP,down=legs.DOWN;
  if(up.length<2||down.length<2)return null;
  const ratio=(a,b,k)=>Math.abs(b[k]/a[k]);
  const ratios=[ratio(...up,'returnPct'),ratio(...up,'speedPctPerSession'),ratio(...down,'returnPct'),ratio(...down,'speedPctPerSession')];
  if(!ratios.every(x=>finite(x)&&x>0))return null;
  return ratios.map(x=>FACTORIAL_POLICY.waveLogRatioScale*Math.max(-3,Math.min(3,Math.log(x))));
 };
 for(const s of w.segments){
  const legs={UP:[],DOWN:[]};let n=0;
  for(let i=byDate.get(s.startDate);i<=byDate.get(s.endDate);i++){
   const date=input.rows[i].date;
   while(n<s.legs.length&&s.legs[n].confirmedDate<=date){const l=s.legs[n++];legs[l.direction].push(l);if(legs[l.direction].length>2)legs[l.direction].shift();}
   const v=vector(legs);if(v)out.set(date,{vector:v,availableDate:[...legs.UP,...legs.DOWN].map(x=>x.confirmedDate).sort().at(-1)});
  }
 }
 return out;
}
export function prepareFactorialFeatures(input,daily,m2){
 const waves=attachCausalWaveVectors(input);
 const prices=input.rows.filter(r=>r.close!==null),f=attachShortEnvironment(prices,input.calendarSessions,daily,m2);
 return f.map(r=>({...r,wave:waves.get(r.date)??null}));
}
const technical=r=>REQUESTED_MA_PERIODS.every(n=>finite(r.gap[n])&&finite(r.slope[n]));
export function matchFactorial(features,{ticker,asOf,window=20,horizon=20,thresholdPct=10}={}){
 const short=[5,20].includes(window)&&[5,10,20].includes(horizon)&&[3,5,10,15,20].includes(thresholdPct);
 const long=[60,120,252].includes(window)&&[63,126,252].includes(horizon)&&[10,15,20,30,40].includes(thresholdPct);
 req(['NDX','SPX'].includes(ticker)&&(short||long),'factorial scope');
 const end=features.findIndex(r=>r.date===asOf),start=end-window+1,base={ticker,asOf,window,horizon,thresholdPct,policy:FACTORIAL_POLICY,calendarVerified:false,firstAvailableVerified:false,modelEligible:false,actualAlertsEnabled:false};
 const empty=status=>({...base,status,candidateCount:0,maxNonoverlapCandidates:0,models:null});
 if(start<0)return empty('MISSING_QUERY');
 const query=features.slice(start,end+1),last=query.at(-1);
 if(query[0].segment!==last.segment||!query.every(technical))return empty('MISSING_QUERY_TECHNICAL');
 if(!last.environment)return empty('MISSING_QUERY_ENVIRONMENT');
 if(!last.wave)return empty('MISSING_QUERY_WAVE');
 const pool=[];
 for(let a=0;a+window-1+horizon<start;a++){
  const b=a+window-1,out=b+horizon,h=features.slice(a,b+1),r=h.at(-1);
  if(features[a].segment!==features[out].segment||!h.every(technical)||!r.environment||!r.wave)continue;
  pool.push({a,b,out});
 }
 // Equal-length intervals are sorted by end; earliest-finish greedy gives exact maximum.
 let capacity=0,lastOut=-1;
 for(const c of pool){if(c.a>lastOut){capacity++;lastOut=c.out;}}
 if(capacity<FACTORIAL_POLICY.minMatches)return {...base,status:'INSUFFICIENT_NONOVERLAP_CAPACITY',candidateCount:pool.length,maxNonoverlapCandidates:capacity,models:null};
 for(const c of pool){
  const h=features.slice(c.a,c.b+1),r=h.at(-1),d=distances(h,query);
  const wave=Math.sqrt(mean(r.wave.vector.map((v,i)=>(v-last.wave.vector[i])**2)));
  c.components=[d.technical,d.environment,wave];
 }
 const models={};
 for(const [id,weights] of Object.entries(FACTORIAL_POLICY.models)){
  const ranked=pool.map(c=>({...c,score:c.components.reduce((s,v,i)=>s+v*weights[i],0)})).filter(c=>c.score<=FACTORIAL_POLICY.maxDistance).sort((a,b)=>a.score-b.score||b.b-a.b),picked=[];
  for(const c of ranked){if(picked.some(x=>c.a<=x.out&&c.out>=x.a))continue;picked.push(c);if(picked.length===FACTORIAL_POLICY.maxMatches)break;}
  const matches=picked.map(c=>({start:features[c.a].date,end:features[c.b].date,outcomeEnd:features[c.out].date,score:c.score,components:c.components,futurePathPct:features.slice(c.b+1,c.out+1).map(r=>100*(r.close/features[c.b].close-1))}));
  const enough=matches.length>=FACTORIAL_POLICY.minMatches;
  const path=p=>enough?Array.from({length:horizon},(_,j)=>q(matches.map(m=>m.futurePathPct[j]),p)):null;
  models[id]={matchCount:matches.length,matches,medianPath:path(.5),p10Path:path(.1),p90Path:path(.9),observedEventFrequency:enough?mean(matches.map(m=>Number(m.futurePathPct.some(v=>v<=-thresholdPct)))):null};
 }
 return {...base,status:Object.values(models).every(m=>m.medianPath)?'RESEARCH_ONLY':'UNPAIRED_INSUFFICIENT_MATCHES',candidateCount:pool.length,maxNonoverlapCandidates:capacity,models};
}
